const express = require('express');
const router = express.Router();
const pool = require('../db/pool');
const { auth, requireRole } = require('../middleware/auth');

// Inyectamos io desde server.js
let io;
router.setIo = (socketIo) => { io = socketIo; };

// GET llamadas pendientes (fiscalizador)
router.get('/', auth, requireRole('fiscalizador', 'admin'), async (req, res) => {
  const { concurso_id } = req.query;
  if (!concurso_id) return res.status(400).json({ error: 'concurso_id requerido' });
  try {
    const { rows } = await pool.query(
      `SELECT ll.*, u.nombre as pescador_nombre, u.apellido as pescador_apellido,
              u.embarcacion, u.celular
       FROM llamadas ll
       JOIN users u ON u.id = ll.pescador_id
       WHERE ll.concurso_id = $1 AND ll.estado = 'pendiente'
       ORDER BY ll.created_at ASC`,
      [concurso_id]
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: 'Error interno' });
  }
});

// GET llamada activa tomada por el fiscalizador (para mostrar en UI)
router.get('/mi-activa', auth, requireRole('fiscalizador', 'admin'), async (req, res) => {
  const { concurso_id } = req.query;
  if (!concurso_id) return res.status(400).json({ error: 'concurso_id requerido' });
  try {
    const { rows } = await pool.query(
      `SELECT ll.*, u.nombre as pescador_nombre, u.apellido as pescador_apellido,
              u.embarcacion, u.celular
       FROM llamadas ll
       JOIN users u ON u.id = ll.pescador_id
       WHERE ll.concurso_id = $1 AND ll.fiscalizador_id = $2 AND ll.estado = 'tomada'
       ORDER BY ll.tomada_at DESC LIMIT 1`,
      [concurso_id, req.user.id]
    );
    res.json(rows[0] || null);
  } catch (err) {
    res.status(500).json({ error: 'Error interno' });
  }
});

// GET historial de llamadas tomadas por el fiscalizador actual
router.get('/historial', auth, requireRole('fiscalizador', 'admin'), async (req, res) => {
  const { concurso_id } = req.query;
  try {
    let q = `SELECT ll.*, u.nombre as pescador_nombre, u.apellido as pescador_apellido, u.embarcacion
             FROM llamadas ll JOIN users u ON u.id = ll.pescador_id
             WHERE ll.fiscalizador_id = $1`;
    const params = [req.user.id];
    if (concurso_id) { q += ' AND ll.concurso_id = $2'; params.push(concurso_id); }
    q += ' ORDER BY ll.created_at DESC';
    const { rows } = await pool.query(q, params);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: 'Error interno' });
  }
});

// Pescador LLAMA a fiscalizador
router.post('/', auth, requireRole('pescador'), async (req, res) => {
  const { concurso_id } = req.body;
  if (!concurso_id) return res.status(400).json({ error: 'concurso_id requerido' });
  try {
    // Verificar que está admitido
    const insc = await pool.query(
      'SELECT id FROM inscripciones WHERE concurso_id=$1 AND pescador_id=$2 AND estado=$3',
      [concurso_id, req.user.id, 'admitido']
    );
    if (!insc.rows.length) return res.status(403).json({ error: 'No estás admitido en este concurso' });

    // Verificar que no tenga llamada pendiente activa
    const pending = await pool.query(
      'SELECT id FROM llamadas WHERE concurso_id=$1 AND pescador_id=$2 AND estado=$3',
      [concurso_id, req.user.id, 'pendiente']
    );
    if (pending.rows.length) return res.status(409).json({ error: 'Ya tenés una llamada pendiente' });

    const { lat, lon } = req.body;
    const { rows } = await pool.query(
      `INSERT INTO llamadas (concurso_id, pescador_id, lat, lon) VALUES ($1,$2,$3,$4) RETURNING *`,
      [concurso_id, req.user.id, lat || null, lon || null]
    );

    const llamada = rows[0];

    // Obtener datos del pescador para emitir
    const user = await pool.query(
      'SELECT nombre, apellido, embarcacion, celular FROM users WHERE id=$1',
      [req.user.id]
    );
    const llamadaConDatos = { ...llamada, ...user.rows[0], lat: llamada.lat, lon: llamada.lon };

    // Emitir alerta a todos los fiscalizadores del concurso
    if (io) {
      io.to(`concurso_${concurso_id}`).emit('nueva_llamada', llamadaConDatos);
    }

    res.status(201).json(llamada);
  } catch (err) {
    res.status(500).json({ error: 'Error interno' });
  }
});

// Fiscalizador TOMA una llamada
router.patch('/:id/tomar', auth, requireRole('fiscalizador', 'admin'), async (req, res) => {
  try {
    const { rows } = await pool.query(
      `UPDATE llamadas SET estado='tomada', fiscalizador_id=$1, tomada_at=NOW()
       WHERE id=$2 AND estado='pendiente' RETURNING *`,
      [req.user.id, req.params.id]
    );
    if (!rows[0]) return res.status(404).json({ error: 'Llamada no encontrada o ya tomada' });

    const llamada = rows[0];

    // Notificar a todos que la llamada fue tomada (para removerla de pendientes)
    if (io) {
      io.to(`concurso_${llamada.concurso_id}`).emit('llamada_tomada', {
        llamada_id: llamada.id,
        fiscalizador: { id: req.user.id, nombre: req.user.nombre, apellido: req.user.apellido }
      });
    }

    res.json(llamada);
  } catch (err) {
    res.status(500).json({ error: 'Error interno' });
  }
});

// Fiscalizador FINALIZA la fiscalización
router.patch('/:id/finalizar', auth, requireRole('fiscalizador', 'admin'), async (req, res) => {
  try {
    const { rows } = await pool.query(
      `UPDATE llamadas SET estado='finalizada'
       WHERE id=$1 AND fiscalizador_id=$2 AND estado='tomada' RETURNING *`,
      [req.params.id, req.user.id]
    );
    if (!rows[0]) return res.status(404).json({ error: 'Llamada no encontrada o no está tomada por vos' });

    if (io) {
      io.to(`concurso_${rows[0].concurso_id}`).emit('llamada_finalizada', {
        llamada_id: rows[0].id,
        pescador_id: rows[0].pescador_id
      });
    }

    res.json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Error interno' });
  }
});

// Pescador cancela su llamada
router.patch('/:id/cancelar', auth, requireRole('pescador'), async (req, res) => {
  try {
    const { rows } = await pool.query(
      `UPDATE llamadas SET estado='cancelada' WHERE id=$1 AND pescador_id=$2 AND estado='pendiente' RETURNING *`,
      [req.params.id, req.user.id]
    );
    if (!rows[0]) return res.status(404).json({ error: 'Llamada no encontrada' });

    if (io) {
      io.to(`concurso_${rows[0].concurso_id}`).emit('llamada_cancelada', { llamada_id: rows[0].id });
    }

    res.json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Error interno' });
  }
});

// Estado de mi llamada activa (pescador)
router.get('/mi-llamada', auth, requireRole('pescador'), async (req, res) => {
  const { concurso_id } = req.query;
  if (!concurso_id) return res.status(400).json({ error: 'concurso_id requerido' });
  try {
    const { rows } = await pool.query(
      `SELECT ll.*, f.nombre as fiscalizador_nombre, f.apellido as fiscalizador_apellido
       FROM llamadas ll LEFT JOIN users f ON f.id = ll.fiscalizador_id
       WHERE ll.concurso_id=$1 AND ll.pescador_id=$2
       ORDER BY ll.created_at DESC LIMIT 1`,
      [concurso_id, req.user.id]
    );
    res.json(rows[0] || null);
  } catch (err) {
    res.status(500).json({ error: 'Error interno' });
  }
});

module.exports = router;
