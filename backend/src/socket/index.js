const jwt = require('jsonwebtoken');

// Ubicaciones en memoria: { concurso_id: { pescador_id: { pescador_id, nombre, apellido, embarcacion, lat, lon, updated_at } } }
const locations = {};

module.exports = (io) => {
  io.use((socket, next) => {
    const token = socket.handshake.auth?.token;
    if (!token) return next(new Error('Auth requerida'));
    try {
      const user = jwt.verify(token, process.env.JWT_SECRET);
      socket.user = user;
      next();
    } catch {
      next(new Error('Token inválido'));
    }
  });

  io.on('connection', (socket) => {
    console.log(`Socket conectado: ${socket.user.email} (${socket.user.rol})`);

    socket.on('join_concurso', (concurso_id) => {
      socket.join(`concurso_${concurso_id}`);
      // Enviar ubicaciones actuales al cliente que se une
      if (locations[concurso_id]) {
        socket.emit('ubicaciones_iniciales', Object.values(locations[concurso_id]));
      }
    });

    socket.on('leave_concurso', (concurso_id) => {
      socket.leave(`concurso_${concurso_id}`);
    });

    // Pescador comparte su ubicación
    socket.on('ubicacion_pescador', ({ concurso_id, lat, lon, embarcacion }) => {
      if (socket.user.rol !== 'pescador') return;
      if (!concurso_id || lat == null || lon == null) return;

      if (!locations[concurso_id]) locations[concurso_id] = {};
      const ubicacion = {
        pescador_id: socket.user.id,
        nombre: socket.user.nombre,
        apellido: socket.user.apellido,
        embarcacion: embarcacion || '',
        lat,
        lon,
        updated_at: new Date().toISOString(),
      };
      locations[concurso_id][socket.user.id] = ubicacion;

      // Broadcast a todos en el concurso (fiscalizadores incluidos)
      io.to(`concurso_${concurso_id}`).emit('ubicacion_pescador', ubicacion);
    });

    socket.on('disconnect', () => {
      console.log(`Socket desconectado: ${socket.user.email}`);
    });
  });
};
