const express = require('express');
const router = express.Router();
const pool = require('../db/pool');
const { auth, requireRole } = require('../middleware/auth');

// GET all concursos
router.get('/', auth, async (req, res) => {
  try {
    const { rows } = await pool.query('SELECT * FROM concursos ORDER BY created_at DESC');
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: 'Error interno' });
  }
});

// Mis inscripciones (pescador) — debe ir ANTES de /:id para que "mis" no sea capturado como parámetro
router.get('/mis/inscripciones', auth, requireRole('pescador'), async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT i.id, i.estado, i.created_at, c.id as concurso_id, c.nombre, c.descripcion, c.fecha_inicio, c.fecha_fin
       FROM inscripciones i JOIN concursos c ON c.id = i.concurso_id
       WHERE i.pescador_id = $1 ORDER BY i.created_at DESC`,
      [req.user.id]
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: 'Error interno' });
  }
});

// GET concurso detail
router.get('/:id', auth, async (req, res) => {
  try {
    const { rows } = await pool.query('SELECT * FROM concursos WHERE id=$1', [req.params.id]);
    if (!rows[0]) return res.status(404).json({ error: 'Concurso no encontrado' });
    res.json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Error interno' });
  }
});

// CREATE concurso (admin)
router.post('/', auth, requireRole('admin'), async (req, res) => {
  const { nombre, descripcion, fecha_inicio, fecha_fin } = req.body;
  if (!nombre) return res.status(400).json({ error: 'Nombre requerido' });
  try {
    const { rows } = await pool.query(
      `INSERT INTO concursos (nombre, descripcion, fecha_inicio, fecha_fin)
       VALUES ($1,$2,$3,$4) RETURNING *`,
      [nombre, descripcion || null, fecha_inicio || null, fecha_fin || null]
    );
    res.status(201).json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Error interno' });
  }
});

// UPDATE concurso (admin)
router.put('/:id', auth, requireRole('admin'), async (req, res) => {
  const { nombre, descripcion, fecha_inicio, fecha_fin, activo } = req.body;
  try {
    const cur = await pool.query('SELECT * FROM concursos WHERE id=$1', [req.params.id]);
    if (!cur.rows[0]) return res.status(404).json({ error: 'No encontrado' });
    const c = cur.rows[0];
    const { rows } = await pool.query(
      `UPDATE concursos SET nombre=$1, descripcion=$2, fecha_inicio=$3, fecha_fin=$4, activo=$5
       WHERE id=$6 RETURNING *`,
      [
        nombre || c.nombre,
        descripcion !== undefined ? descripcion : c.descripcion,
        fecha_inicio || c.fecha_inicio,
        fecha_fin || c.fecha_fin,
        activo !== undefined ? activo : c.activo,
        req.params.id
      ]
    );
    res.json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Error interno' });
  }
});

// DELETE concurso (admin)
router.delete('/:id', auth, requireRole('admin'), async (req, res) => {
  try {
    const { rows } = await pool.query('DELETE FROM concursos WHERE id=$1 RETURNING id', [req.params.id]);
    if (!rows[0]) return res.status(404).json({ error: 'No encontrado' });
    res.json({ message: 'Concurso eliminado' });
  } catch (err) {
    res.status(500).json({ error: 'Error interno' });
  }
});

// --- FISCALIZADORES DE CONCURSO ---
router.get('/:id/fiscalizadores', auth, async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT u.id, u.nombre, u.apellido, u.email, u.celular
       FROM concurso_fiscalizadores cf
       JOIN users u ON u.id = cf.fiscalizador_id
       WHERE cf.concurso_id = $1`,
      [req.params.id]
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: 'Error interno' });
  }
});

router.post('/:id/fiscalizadores', auth, requireRole('admin'), async (req, res) => {
  const { fiscalizador_id } = req.body;
  try {
    await pool.query(
      'INSERT INTO concurso_fiscalizadores (concurso_id, fiscalizador_id) VALUES ($1,$2) ON CONFLICT DO NOTHING',
      [req.params.id, fiscalizador_id]
    );
    res.status(201).json({ message: 'Fiscalizador asignado' });
  } catch (err) {
    res.status(500).json({ error: 'Error interno' });
  }
});

router.delete('/:id/fiscalizadores/:fid', auth, requireRole('admin'), async (req, res) => {
  try {
    await pool.query(
      'DELETE FROM concurso_fiscalizadores WHERE concurso_id=$1 AND fiscalizador_id=$2',
      [req.params.id, req.params.fid]
    );
    res.json({ message: 'Fiscalizador removido' });
  } catch (err) {
    res.status(500).json({ error: 'Error interno' });
  }
});

// --- INSCRIPCIONES ---
router.get('/:id/inscripciones', auth, async (req, res) => {
  try {
    const { estado } = req.query;
    let q = `SELECT i.id, i.estado, i.created_at,
             u.id as pescador_id, u.nombre, u.apellido, u.email, u.celular, u.embarcacion, u.tripulantes
             FROM inscripciones i
             JOIN users u ON u.id = i.pescador_id
             WHERE i.concurso_id = $1`;
    const params = [req.params.id];
    if (estado) { q += ' AND i.estado = $2'; params.push(estado); }
    q += ' ORDER BY i.created_at DESC';
    const { rows } = await pool.query(q, params);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: 'Error interno' });
  }
});

// Pescador se inscribe
router.post('/:id/inscripciones', auth, requireRole('pescador'), async (req, res) => {
  try {
    const exists = await pool.query(
      'SELECT id, estado FROM inscripciones WHERE concurso_id=$1 AND pescador_id=$2',
      [req.params.id, req.user.id]
    );
    if (exists.rows.length) {
      return res.status(409).json({ error: 'Ya estás inscripto en este concurso', estado: exists.rows[0].estado });
    }
    const { rows } = await pool.query(
      'INSERT INTO inscripciones (concurso_id, pescador_id) VALUES ($1,$2) RETURNING *',
      [req.params.id, req.user.id]
    );
    res.status(201).json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Error interno' });
  }
});

// Admin actualiza estado de inscripción
router.patch('/:id/inscripciones/:iid', auth, requireRole('admin'), async (req, res) => {
  const { estado } = req.body;
  if (!['admitido', 'rechazado', 'pendiente'].includes(estado)) {
    return res.status(400).json({ error: 'Estado inválido' });
  }
  try {
    const { rows } = await pool.query(
      'UPDATE inscripciones SET estado=$1 WHERE id=$2 AND concurso_id=$3 RETURNING *',
      [estado, req.params.iid, req.params.id]
    );
    if (!rows[0]) return res.status(404).json({ error: 'Inscripción no encontrada' });
    res.json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Error interno' });
  }
});

// Admin elimina pescador de concurso
router.delete('/:id/inscripciones/:iid', auth, requireRole('admin'), async (req, res) => {
  try {
    await pool.query('DELETE FROM inscripciones WHERE id=$1 AND concurso_id=$2', [req.params.iid, req.params.id]);
    res.json({ message: 'Inscripción eliminada' });
  } catch (err) {
    res.status(500).json({ error: 'Error interno' });
  }
});

// --- POSICIONES (ranking) ---
router.get('/:id/posiciones', auth, async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT
         u.id as pescador_id,
         u.nombre,
         u.apellido,
         u.embarcacion,
         COUNT(p.id) FILTER (WHERE p.tamanio >= 40) as piezas_validas,
         COALESCE(SUM(p.tamanio) FILTER (WHERE p.tamanio >= 40), 0) as total_cm,
         COALESCE(MAX(p.tamanio) FILTER (WHERE p.tamanio >= 40), 0) as pieza_max
       FROM inscripciones i
       JOIN users u ON u.id = i.pescador_id
       LEFT JOIN piezas p ON p.pescador_id = u.id AND p.concurso_id = $1
       WHERE i.concurso_id = $1 AND i.estado = 'admitido'
       GROUP BY u.id, u.nombre, u.apellido, u.embarcacion
       ORDER BY piezas_validas DESC, total_cm DESC, pieza_max DESC`,
      [req.params.id]
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: 'Error interno' });
  }
});

module.exports = router;
