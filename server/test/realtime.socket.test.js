import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { attachRealtime } from '../realtime/setupRealtime.js';
import { setTickIntervalForTests, resetSimulatorForTests, start } from '../services/gpsSimulator.js';
import { createSession, resetSessionStoreForTests } from '../store/sessionStore.js';
import { stopSessionHandler } from '../routes/session.js';

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function mockRes() {
  return {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
}

function makeFakeIo() {
  const emitted = [];
  let connectionHandler = null;

  const io = {
    on(event, handler) {
      if (event === 'connection') {
        connectionHandler = handler;
      }
    },
    to(room) {
      return {
        emit(event, payload) {
          emitted.push({ room, event, payload });
        },
      };
    },
    removeAllListeners() {},
    close() {},
    __getConnectionHandler() {
      return connectionHandler;
    },
    __getEmitted() {
      return emitted;
    },
  };

  return io;
}

function makeFakeSocket() {
  const handlers = new Map();
  const emitted = [];
  const joinedRooms = [];

  return {
    on(event, handler) {
      handlers.set(event, handler);
    },
    emit(event, payload) {
      emitted.push({ event, payload });
    },
    join(room) {
      joinedRooms.push(room);
    },
    trigger(event, payload) {
      const handler = handlers.get(event);
      if (handler) {
        handler(payload);
      }
    },
    getEmitted(eventName) {
      return emitted.filter((entry) => entry.event === eventName).map((entry) => entry.payload);
    },
    getJoinedRooms() {
      return joinedRooms;
    },
  };
}

describe('realtime socket wiring', () => {
  let fakeIo;
  let closeRealtime;
  let originalFetch;

  beforeEach(() => {
    originalFetch = globalThis.fetch;
    globalThis.fetch = async () => ({ ok: true, status: 200 });

    resetSimulatorForTests();
    resetSessionStoreForTests();
    setTickIntervalForTests(10);

    fakeIo = makeFakeIo();
    ({ closeRealtime } = attachRealtime(
      {},
      {
        createIo: () => fakeIo,
      },
    ));
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    closeRealtime();
    resetSimulatorForTests();
    resetSessionStoreForTests();
  });

  it('emits session:joined for valid session joins', () => {
    const sessionId = 'join-ok-1';
    createSession(sessionId);
    start(sessionId);

    const socket = makeFakeSocket();
    fakeIo.__getConnectionHandler()(socket);
    socket.trigger('session:join', { sessionId });

    assert.deepEqual(socket.getJoinedRooms(), [sessionId]);
    const joined = socket.getEmitted('session:joined');
    assert.equal(joined.length, 1);
    assert.equal(joined[0].sessionId, sessionId);
    assert.equal(typeof joined[0].running, 'boolean');
  });

  it('emits session:not-found for missing sessions', () => {
    const socket = makeFakeSocket();
    fakeIo.__getConnectionHandler()(socket);
    socket.trigger('session:join', { sessionId: 'missing' });

    const notFound = socket.getEmitted('session:not-found');
    assert.equal(notFound.length, 1);
    assert.equal(notFound[0].sessionId, 'missing');
    assert.equal(notFound[0].message, 'Session not found');
  });

  it('forwards simulator ticks to room as location events', async () => {
    const sessionId = 'tick-room-1';
    createSession(sessionId);
    start(sessionId);

    await sleep(30);

    const locationEvents = fakeIo
      .__getEmitted()
      .filter((entry) => entry.room === sessionId && entry.event === 'location');

    assert.ok(locationEvents.length > 0);
    assert.equal(locationEvents[0].payload.sessionId, sessionId);
    assert.equal(typeof locationEvents[0].payload.lat, 'number');
    assert.equal(typeof locationEvents[0].payload.distanceFromTrailM, 'number');
    assert.equal(typeof locationEvents[0].payload.status, 'string');
  });

  it('emits session:stop to room when stop handler is called', () => {
    const sessionId = 'stop-room-1';
    createSession(sessionId);
    start(sessionId);

    const res = mockRes();
    stopSessionHandler({ body: { sessionId } }, res);

    assert.equal(res.statusCode, 200);

    const stopEvents = fakeIo
      .__getEmitted()
      .filter((entry) => entry.room === sessionId && entry.event === 'session:stop');

    assert.equal(stopEvents.length, 1);
    assert.equal(stopEvents[0].payload.sessionId, sessionId);
    assert.equal(typeof stopEvents[0].payload.stoppedAt, 'number');
  });
});
