const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const pool = require('../db/pool');

// LOGIN
router.post('/login', async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) return res.status(400).json({ error: 'Email y password requeridos' });

  try {
    const { rows } = await pool.query('SELECT * FROM users WHERE email = $1', [email.toLowerCase()]);
    const user = rows[0];
    if (!user) return res.status(401).json({ error: 'Credenciales inválidas' });
    if (!user.activo) return res.status(403).json({ error: 'Usuario desactivado' });

    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) return res.status(401).json({ error: 'Credenciales inválidas' });

    const token = jwt.sign(
      { id: user.id, nombre: user.nombre, apellido: user.apellido, email: user.email, rol: user.rol },
      process.env.JWT_SECRET,
      { expiresIn: '7d' }
    );

    res.json({
      token,
      user: { id: user.id, nombre: user.nombre, apellido: user.apellido, email: user.email, rol: user.rol, embarcacion: user.embarcacion }
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Error interno' });
  }
});

// REGISTRO PESCADOR (auto-registro)
router.post('/registro', async (req, res) => {
  const { nombre, apellido, celular, email, password, embarcacion, tripulantes } = req.body;
  if (!nombre || !apellido || !email || !password || !embarcacion) {
    return res.status(400).json({ error: 'Campos requeridos: nombre, apellido, email, password, embarcacion' });
  }

  try {
    const exists = await pool.query('SELECT id FROM users WHERE email = $1', [email.toLowerCase()]);
    if (exists.rows.length) return res.status(409).json({ error: 'Email ya registrado' });

    const hash = await bcrypt.hash(password, 10);
    const { rows } = await pool.query(
      `INSERT INTO users (nombre, apellido, celular, email, password_hash, rol, embarcacion, tripulantes, activo)
       VALUES ($1,$2,$3,$4,$5,'pescador',$6,$7, true)
       RETURNING id, nombre, apellido, email, rol, embarcacion`,
      [nombre, apellido, celular || null, email.toLowerCase(), hash, embarcacion, tripulantes || 1]
    );

    res.status(201).json({ message: 'Registro exitoso. Ya podés iniciar sesión.', user: rows[0] });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Error interno' });
  }
});

module.exports = router;
