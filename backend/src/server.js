require('dotenv').config();
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const pool = require('./db/pool');
const fs = require('fs');
const path = require('path');

const app = express();
const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: process.env.CLIENT_URL || '*',
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE']
  }
});

// Socket setup
require('./socket')(io);

// Middleware
app.use(cors({ origin: process.env.CLIENT_URL || '*' }));
app.use(express.json());

// Routes
const authRouter = require('./routes/auth');
const usersRouter = require('./routes/users');
const concursosRouter = require('./routes/concursos');
const piezasRouter = require('./routes/piezas');
const llamadasRouter = require('./routes/llamadas');

// Inject io into llamadas
llamadasRouter.setIo(io);

app.use('/api/auth', authRouter);
app.use('/api/users', usersRouter);
app.use('/api/concursos', concursosRouter);
app.use('/api/piezas', piezasRouter);
app.use('/api/llamadas', llamadasRouter);

app.get('/api/health', (req, res) => res.json({ ok: true, ts: new Date() }));

// Init DB schema
async function initDb() {
  try {
    const schema = fs.readFileSync(path.join(__dirname, 'db/schema.sql'), 'utf8');
    await pool.query(schema);
    console.log('DB schema inicializado');
  } catch (err) {
    console.error('Error inicializando DB:', err.message);
  }
}

const PORT = process.env.PORT || 3001;
server.listen(PORT, async () => {
  await initDb();
  console.log(`Servidor corriendo en puerto ${PORT}`);
});
