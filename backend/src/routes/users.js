const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const pool = require('../db/pool');
const { auth, requireRole } = require('../middleware/auth');

// GET all users (admin)
router.get('/', auth, requireRole('admin'), async (req, res) => {
  try {
    const { rol } = req.query;
    let query = 'SELECT id, nombre, apellido, celular, email, rol, embarcacion, tripulantes, activo, created_at FROM users';
    const params = [];
    if (rol) {
      query += ' WHERE rol = $1';
      params.push(rol);
    }
    query += ' ORDER BY created_at DESC';
    const { rows } = await pool.query(query, params);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: 'Error interno' });
  }
});

// GET user by id (admin)
router.get('/:id', auth, requireRole('admin'), async (req, res) => {
  try {
    const { rows } = await pool.query(
      'SELECT id, nombre, apellido, celular, email, rol, embarcacion, tripulantes, activo, created_at FROM users WHERE id = $1',
      [req.params.id]
    );
    if (!rows[0]) return res.status(404).json({ error: 'Usuario no encontrado' });
    res.json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Error interno' });
  }
});

// CREATE fiscalizador (admin)
router.post('/', auth, requireRole('admin'), async (req, res) => {
  const { nombre, apellido, celular, email, password, rol } = req.body;
  if (!nombre || !apellido || !email || !password || !['fiscalizador', 'admin'].includes(rol)) {
    return res.status(400).json({ error: 'Campos inválidos' });
  }
  try {
    const exists = await pool.query('SELECT id FROM users WHERE email=$1', [email.toLowerCase()]);
    if (exists.rows.length) return res.status(409).json({ error: 'Email ya registrado' });

    const hash = await bcrypt.hash(password, 10);
    const { rows } = await pool.query(
      `INSERT INTO users (nombre, apellido, celular, email, password_hash, rol, activo)
       VALUES ($1,$2,$3,$4,$5,$6,true)
       RETURNING id, nombre, apellido, email, rol, activo`,
      [nombre, apellido, celular || null, email.toLowerCase(), hash, rol]
    );
    res.status(201).json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Error interno' });
  }
});

// UPDATE user (admin)
router.put('/:id', auth, requireRole('admin'), async (req, res) => {
  const { nombre, apellido, celular, email, password, activo, embarcacion, tripulantes } = req.body;
  try {
    const current = await pool.query('SELECT * FROM users WHERE id=$1', [req.params.id]);
    if (!current.rows[0]) return res.status(404).json({ error: 'Usuario no encontrado' });

    const hash = password ? await bcrypt.hash(password, 10) : current.rows[0].password_hash;

    const { rows } = await pool.query(
      `UPDATE users SET nombre=$1, apellido=$2, celular=$3, email=$4, password_hash=$5,
       activo=$6, embarcacion=$7, tripulantes=$8 WHERE id=$9
       RETURNING id, nombre, apellido, email, rol, activo, embarcacion, tripulantes`,
      [
        nombre || current.rows[0].nombre,
        apellido || current.rows[0].apellido,
        celular !== undefined ? celular : current.rows[0].celular,
        email ? email.toLowerCase() : current.rows[0].email,
        hash,
        activo !== undefined ? activo : current.rows[0].activo,
        embarcacion || current.rows[0].embarcacion,
        tripulantes || current.rows[0].tripulantes,
        req.params.id
      ]
    );
    res.json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Error interno' });
  }
});

// DELETE user (admin)
router.delete('/:id', auth, requireRole('admin'), async (req, res) => {
  try {
    const { rows } = await pool.query('DELETE FROM users WHERE id=$1 RETURNING id', [req.params.id]);
    if (!rows[0]) return res.status(404).json({ error: 'Usuario no encontrado' });
    res.json({ message: 'Usuario eliminado' });
  } catch (err) {
    res.status(500).json({ error: 'Error interno' });
  }
});

// GET mi perfil
router.get('/me/profile', auth, async (req, res) => {
  try {
    const { rows } = await pool.query(
      'SELECT id, nombre, apellido, celular, email, rol, embarcacion, tripulantes, activo FROM users WHERE id=$1',
      [req.user.id]
    );
    res.json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Error interno' });
  }
});

module.exports = router;
