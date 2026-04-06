import { io } from 'socket.io-client';
import { getApiBaseUrl } from './api';

let socket = null;

function getSocket() {
  if (!socket) {
    socket = io(getApiBaseUrl(), {
      transports: ['websocket', 'polling'],
    });
  }

  return socket;
}

export function connectSocket() {
  return getSocket();
}

export function disconnectSocket() {
  if (!socket) {
    return;
  }

  socket.removeAllListeners();
  socket.disconnect();
  socket = null;
}

export function joinSession(sessionId) {
  getSocket().emit('session:join', { sessionId });
}

export function onLocation(handler) {
  const activeSocket = getSocket();
  activeSocket.on('location', handler);
  return () => activeSocket.off('location', handler);
}

export function onSessionStop(handler) {
  const activeSocket = getSocket();
  activeSocket.on('session:stop', handler);
  return () => activeSocket.off('session:stop', handler);
}

export function onSessionNotFound(handler) {
  const activeSocket = getSocket();
  activeSocket.on('session:not-found', handler);
  return () => activeSocket.off('session:not-found', handler);
}

export function onSessionJoined(handler) {
  const activeSocket = getSocket();
  activeSocket.on('session:joined', handler);
  return () => activeSocket.off('session:joined', handler);
}
