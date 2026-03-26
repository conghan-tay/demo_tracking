import { Server } from 'socket.io';
import { isRunning, subscribeToTicks } from '../services/gpsSimulator.js';
import { getSession } from '../store/sessionStore.js';
import { configureSessionRealtime } from '../routes/session.js';

export function attachRealtime(httpServer, options = {}) {
  const createIo =
    options.createIo ||
    ((server) =>
      new Server(server, {
        cors: {
          origin: '*',
          methods: ['GET', 'POST'],
        },
      }));
  const io = createIo(httpServer);

  io.on('connection', (socket) => {
    socket.on('session:join', (payload = {}) => {
      const sessionId = payload.sessionId;
      if (!sessionId || !getSession(sessionId)) {
        socket.emit('session:not-found', {
          sessionId,
          message: 'Session not found',
        });
        return;
      }

      socket.join(sessionId);
      socket.emit('session:joined', {
        sessionId,
        running: isRunning(sessionId),
      });
    });
  });

  const unsubscribeTicks = subscribeToTicks((event) => {
    io.to(event.sessionId).emit('location', event);
  });

  configureSessionRealtime({
    emitSessionStop: (payload) => {
      io.to(payload.sessionId).emit('session:stop', payload);
    },
  });

  function closeRealtime() {
    unsubscribeTicks();
    configureSessionRealtime({ emitSessionStop: null });
    io.removeAllListeners();
    io.close();
  }

  return {
    io,
    closeRealtime,
  };
}
