import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';
import { MAX_EXTERNAL_EVENTS } from '../../shared/constants.js';
import {
  getExternalTrackingLogHandler,
  postExternalTrackingHandler,
} from '../routes/external.js';
import { resetSessionStoreForTests } from '../store/sessionStore.js';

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

describe('external route handlers', () => {
  beforeEach(() => {
    resetSessionStoreForTests();
  });

  it('stores a valid tracking event', () => {
    const res = mockRes();
    postExternalTrackingHandler(
      {
        body: {
          sessionId: 'session-1',
          lat: 37.1,
          lng: -122.1,
          status: 'OFF_ROUTE',
          timestamp: 100,
          alertedAt: 101,
        },
      },
      res,
    );

    assert.equal(res.statusCode, 200);
    assert.equal(res.body.ok, true);

    const logRes = mockRes();
    getExternalTrackingLogHandler({}, logRes);
    assert.equal(logRes.statusCode, 200);
    assert.equal(logRes.body.events.length, 1);
    assert.equal(logRes.body.events[0].sessionId, 'session-1');
  });

  it('returns 400 for invalid payload', () => {
    const res = mockRes();
    postExternalTrackingHandler(
      {
        body: {
          sessionId: 'session-1',
          status: 'OFF_ROUTE',
          timestamp: 100,
        },
      },
      res,
    );

    assert.equal(res.statusCode, 400);
    assert.equal(typeof res.body.error, 'string');
  });

  it('returns newest events first', () => {
    const eventA = {
      sessionId: 'session-1',
      lat: 1,
      lng: 2,
      status: 'ON_ROUTE',
      timestamp: 100,
    };
    const eventB = {
      sessionId: 'session-1',
      lat: 3,
      lng: 4,
      status: 'OFF_ROUTE',
      timestamp: 200,
      alertedAt: 201,
    };

    postExternalTrackingHandler({ body: eventA }, mockRes());
    postExternalTrackingHandler({ body: eventB }, mockRes());

    const res = mockRes();
    getExternalTrackingLogHandler({}, res);

    assert.equal(res.statusCode, 200);
    assert.equal(res.body.events[0].timestamp, 200);
    assert.equal(res.body.events[1].timestamp, 100);
  });

  it('keeps at most MAX_EXTERNAL_EVENTS entries', () => {
    for (let i = 0; i < MAX_EXTERNAL_EVENTS + 3; i += 1) {
      postExternalTrackingHandler(
        {
          body: {
            sessionId: `session-${i}`,
            lat: i,
            lng: i,
            status: 'ON_ROUTE',
            timestamp: i,
          },
        },
        mockRes(),
      );
    }

    const res = mockRes();
    getExternalTrackingLogHandler({}, res);

    assert.equal(res.statusCode, 200);
    assert.equal(res.body.events.length, MAX_EXTERNAL_EVENTS);
    assert.equal(res.body.events[0].timestamp, MAX_EXTERNAL_EVENTS + 2);
  });
});
