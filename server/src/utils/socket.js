const { Server } = require('socket.io');
const { verifyToken } = require('./token');

let io = null;

/**
 * Attach Socket.io to the HTTP server.
 *
 * Every connection is authenticated with the same JWT the REST API uses, then
 * joined to a private room named after the user id. That way a notification
 * can be pushed to one specific person without broadcasting it to everyone.
 */
function initSocket(server) {
  io = new Server(server, {
    cors: {
      origin: process.env.CLIENT_URL || 'http://localhost:5173',
      credentials: true,
    },
  });

  // Handshake auth — an unauthenticated socket is refused outright.
  io.use((socket, next) => {
    const token = socket.handshake.auth && socket.handshake.auth.token;
    if (!token) return next(new Error('Authentication required'));

    try {
      const decoded = verifyToken(token);
      socket.userId = decoded.id;
      socket.role = decoded.role;
      return next();
    } catch (err) {
      return next(new Error('Invalid token'));
    }
  });

  io.on('connection', (socket) => {
    socket.join(`user:${socket.userId}`);
    if (socket.role === 'admin') socket.join('admins');

    if (process.env.NODE_ENV !== 'production') {
      console.log(`🔌 socket connected: ${socket.userId} (${socket.role})`);
    }

    socket.on('disconnect', () => {
      if (process.env.NODE_ENV !== 'production') {
        console.log(`🔌 socket disconnected: ${socket.userId}`);
      }
    });
  });

  return io;
}

/** Push an event to one user's private room. No-ops if sockets are not running. */
function emitToUser(userId, event, payload) {
  if (!io || !userId) return;
  io.to(`user:${String(userId)}`).emit(event, payload);
}

/** Push an event to every connected admin. */
function emitToAdmins(event, payload) {
  if (!io) return;
  io.to('admins').emit(event, payload);
}

function getIO() {
  return io;
}

module.exports = { initSocket, emitToUser, emitToAdmins, getIO };
