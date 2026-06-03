const express = require('express');
const router = express.Router();
const pool = require('../db/pool');
const { auth, requireRole } = require('../middleware/auth');

// GET piezas de un pescador en un concurso (fiscalizador o admin)
router.get('/', auth, requireRole('fiscalizador', 'admin'), async (req, res) => {
  const { concurso_id, pescador_id } = req.query;
  if (!concurso_id) return res.status(400).json({ error: 'concurso_id requerido' });
  try {
    let q = `SELECT p.*, u.nombre as pescador_nombre, u.apellido as pescador_apellido, u.embarcacion,
             f.nombre as fiscalizador_nombre
             FROM piezas p
             JOIN users u ON u.id = p.pescador_id
             LEFT JOIN users f ON f.id = p.fiscalizador_id
             WHERE p.concurso_id = $1`;
    const params = [concurso_id];
    if (pescador_id) { q += ' AND p.pescador_id = $2'; params.push(pescador_id); }
    q += ' ORDER BY p.created_at DESC';
    const { rows } = await pool.query(q, params);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: 'Error interno' });
  }
});

// GET mis piezas (pescador)
router.get('/mis', auth, requireRole('pescador'), async (req, res) => {
  const { concurso_id } = req.query;
  if (!concurso_id) return res.status(400).json({ error: 'concurso_id requerido' });
  try {
    const { rows } = await pool.query(
      `SELECT p.*, f.nombre as fiscalizador_nombre, f.apellido as fiscalizador_apellido
       FROM piezas p
       LEFT JOIN users f ON f.id = p.fiscalizador_id
       WHERE p.concurso_id=$1 AND p.pescador_id=$2
       ORDER BY p.created_at DESC`,
      [concurso_id, req.user.id]
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: 'Error interno' });
  }
});

// CREATE pieza (fiscalizador)
router.post('/', auth, requireRole('fiscalizador', 'admin'), async (req, res) => {
  const { concurso_id, pescador_id, especie, tamanio, observaciones } = req.body;
  if (!concurso_id || !pescador_id || !tamanio) {
    return res.status(400).json({ error: 'concurso_id, pescador_id y tamanio son requeridos' });
  }
  try {
    const { rows } = await pool.query(
      `INSERT INTO piezas (concurso_id, pescador_id, fiscalizador_id, especie, tamanio, observaciones)
       VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
      [concurso_id, pescador_id, req.user.id, especie || 'boga', tamanio, observaciones || null]
    );
    res.status(201).json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Error interno' });
  }
});

// UPDATE pieza (fiscalizador)
router.put('/:id', auth, requireRole('fiscalizador', 'admin'), async (req, res) => {
  const { especie, tamanio, observaciones } = req.body;
  try {
    const cur = await pool.query('SELECT * FROM piezas WHERE id=$1', [req.params.id]);
    if (!cur.rows[0]) return res.status(404).json({ error: 'Pieza no encontrada' });
    const p = cur.rows[0];
    const { rows } = await pool.query(
      `UPDATE piezas SET especie=$1, tamanio=$2, observaciones=$3 WHERE id=$4 RETURNING *`,
      [especie || p.especie, tamanio || p.tamanio, observaciones !== undefined ? observaciones : p.observaciones, req.params.id]
    );
    res.json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Error interno' });
  }
});

// DELETE pieza (fiscalizador)
router.delete('/:id', auth, requireRole('fiscalizador', 'admin'), async (req, res) => {
  try {
    const { rows } = await pool.query('DELETE FROM piezas WHERE id=$1 RETURNING id', [req.params.id]);
    if (!rows[0]) return res.status(404).json({ error: 'Pieza no encontrada' });
    res.json({ message: 'Pieza eliminada' });
  } catch (err) {
    res.status(500).json({ error: 'Error interno' });
  }
});

module.exports = router;
