import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { handlers, fakeSocket, ioMock } = vi.hoisted(() => {
  const localHandlers = new Map();
  const localSocket = {
    emit: vi.fn(),
    on: vi.fn((event, handler) => {
      localHandlers.set(event, handler);
    }),
    off: vi.fn((event) => {
      localHandlers.delete(event);
    }),
    removeAllListeners: vi.fn(() => {
      localHandlers.clear();
    }),
    disconnect: vi.fn(),
  };

  return {
    handlers: localHandlers,
    fakeSocket: localSocket,
    ioMock: vi.fn(() => localSocket),
  };
});

vi.mock('socket.io-client', () => ({
  io: ioMock,
}));

vi.mock('./api', () => ({
  getApiBaseUrl: () => 'http://localhost:3001',
}));

import {
  connectSocket,
  disconnectSocket,
  joinSession,
  onLocation,
  onSessionJoined,
  onSessionNotFound,
  onSessionStop,
} from './socketClient';

describe('socketClient', () => {
  beforeEach(() => {
    handlers.clear();
    ioMock.mockClear();
    fakeSocket.emit.mockClear();
    fakeSocket.on.mockClear();
    fakeSocket.off.mockClear();
    fakeSocket.removeAllListeners.mockClear();
    fakeSocket.disconnect.mockClear();
    disconnectSocket();
  });

  afterEach(() => {
    disconnectSocket();
  });

  it('connectSocket creates a singleton socket instance', () => {
    const first = connectSocket();
    const second = connectSocket();

    expect(first).toBe(fakeSocket);
    expect(second).toBe(fakeSocket);
    expect(ioMock).toHaveBeenCalledTimes(1);
  });

  it('joinSession emits session:join payload', () => {
    joinSession('abc-123');

    expect(fakeSocket.emit).toHaveBeenCalledWith('session:join', {
      sessionId: 'abc-123',
    });
  });

  it('registers and unregisters event handlers', () => {
    const locationHandler = vi.fn();
    const joinedHandler = vi.fn();
    const notFoundHandler = vi.fn();
    const stopHandler = vi.fn();

    const unsubs = [
      onLocation(locationHandler),
      onSessionJoined(joinedHandler),
      onSessionNotFound(notFoundHandler),
      onSessionStop(stopHandler),
    ];

    expect(fakeSocket.on).toHaveBeenCalledWith('location', locationHandler);
    expect(fakeSocket.on).toHaveBeenCalledWith('session:joined', joinedHandler);
    expect(fakeSocket.on).toHaveBeenCalledWith('session:not-found', notFoundHandler);
    expect(fakeSocket.on).toHaveBeenCalledWith('session:stop', stopHandler);

    unsubs.forEach((unsubscribe) => unsubscribe());

    expect(fakeSocket.off).toHaveBeenCalledWith('location', locationHandler);
    expect(fakeSocket.off).toHaveBeenCalledWith('session:joined', joinedHandler);
    expect(fakeSocket.off).toHaveBeenCalledWith('session:not-found', notFoundHandler);
    expect(fakeSocket.off).toHaveBeenCalledWith('session:stop', stopHandler);
  });

  it('disconnectSocket removes listeners and resets instance', () => {
    connectSocket();
    disconnectSocket();
    connectSocket();

    expect(fakeSocket.removeAllListeners).toHaveBeenCalledTimes(1);
    expect(fakeSocket.disconnect).toHaveBeenCalledTimes(1);
    expect(ioMock).toHaveBeenCalledTimes(2);
  });
});
