import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import {
  getSessionLocationHandler,
  setSessionDeviationHandler,
  startSessionHandler,
  stopSessionHandler,
} from '../routes/session.js';
import {
  resetSimulatorForTests,
  setTickIntervalForTests,
} from '../services/gpsSimulator.js';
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

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitForLocation(sessionId, timeoutMs = 1500) {
  const startAt = Date.now();
  while (Date.now() - startAt < timeoutMs) {
    const res = mockRes();
    getSessionLocationHandler({ params: { sessionId } }, res);
    if (res.statusCode === 200) {
      return res;
    }
    await sleep(20);
  }

  return null;
}

describe('session route handlers', () => {
  let originalFetch;

  beforeEach(() => {
    originalFetch = globalThis.fetch;
    globalThis.fetch = async () => ({ ok: true, status: 200 });

    resetSimulatorForTests();
    resetSessionStoreForTests();
    setTickIntervalForTests(20);
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    resetSimulatorForTests();
    resetSessionStoreForTests();
  });

  describe('startSessionHandler', () => {
    it('returns 200 with a sessionId string', () => {
      const res = mockRes();
      startSessionHandler({}, res);

      assert.equal(res.statusCode, 200);
      assert.equal(typeof res.body.sessionId, 'string');
      assert.ok(res.body.sessionId.length > 0);
    });

    it('returns a unique sessionId on each call', () => {
      const resA = mockRes();
      const resB = mockRes();

      startSessionHandler({}, resA);
      startSessionHandler({}, resB);

      assert.notEqual(resA.body.sessionId, resB.body.sessionId);
    });
  });

  describe('stopSessionHandler', () => {
    it('returns 200 with ok:true for a valid sessionId', () => {
      const startRes = mockRes();
      startSessionHandler({}, startRes);

      const res = mockRes();
      stopSessionHandler({ body: { sessionId: startRes.body.sessionId } }, res);

      assert.equal(res.statusCode, 200);
      assert.equal(res.body.ok, true);
      assert.equal(res.body.sessionId, startRes.body.sessionId);
    });

    it('returns 400 when sessionId is missing from the body', () => {
      const res = mockRes();
      stopSessionHandler({ body: {} }, res);

      assert.equal(res.statusCode, 400);
      assert.equal(typeof res.body.error, 'string');
    });

    it('returns 404 for an unknown sessionId', () => {
      const res = mockRes();
      stopSessionHandler({ body: { sessionId: 'does-not-exist' } }, res);

      assert.equal(res.statusCode, 404);
      assert.equal(typeof res.body.error, 'string');
    });
  });

  describe('getSessionLocationHandler', () => {
    it('returns 200 with location payload after simulator tick', async () => {
      const startRes = mockRes();
      startSessionHandler({}, startRes);
      const { sessionId } = startRes.body;

      const locationRes = await waitForLocation(sessionId);
      assert.ok(locationRes);
      assert.equal(locationRes.statusCode, 200);
      assert.equal(locationRes.body.sessionId, sessionId);
      assert.equal(typeof locationRes.body.lat, 'number');
      assert.equal(typeof locationRes.body.lng, 'number');
      assert.equal(typeof locationRes.body.timestamp, 'number');
      assert.equal(typeof locationRes.body.sequenceIndex, 'number');
      assert.equal(typeof locationRes.body.distanceFromTrailM, 'number');
      assert.equal(typeof locationRes.body.thresholdM, 'number');
      assert.equal(typeof locationRes.body.status, 'string');
      assert.equal(locationRes.body.running, true);
    });

    it('returns 404 for unknown sessionId', () => {
      const res = mockRes();
      getSessionLocationHandler({ params: { sessionId: 'does-not-exist' } }, res);

      assert.equal(res.statusCode, 404);
      assert.equal(res.body.error, 'Session not found');
    });

    it('returns 409 when session exists but first location is not ready yet', () => {
      setTickIntervalForTests(100);
      const startRes = mockRes();
      startSessionHandler({}, startRes);

      const res = mockRes();
      getSessionLocationHandler({ params: { sessionId: startRes.body.sessionId } }, res);

      assert.equal(res.statusCode, 409);
      assert.equal(res.body.error, 'Location not ready');
    });

    it('returns 404 after session has been stopped', () => {
      const startRes = mockRes();
      startSessionHandler({}, startRes);

      const stopRes = mockRes();
      stopSessionHandler({ body: { sessionId: startRes.body.sessionId } }, stopRes);
      assert.equal(stopRes.statusCode, 200);

      const locationRes = mockRes();
      getSessionLocationHandler(
        { params: { sessionId: startRes.body.sessionId } },
        locationRes,
      );

      assert.equal(locationRes.statusCode, 404);
      assert.equal(locationRes.body.error, 'Session not found');
    });
  });

  describe('setSessionDeviationHandler', () => {
    it('returns 200 and updates deviation state for a valid session', () => {
      const startRes = mockRes();
      startSessionHandler({}, startRes);

      const res = mockRes();
      setSessionDeviationHandler(
        {
          body: {
            sessionId: startRes.body.sessionId,
            deviating: true,
          },
        },
        res,
      );

      assert.equal(res.statusCode, 200);
      assert.equal(res.body.ok, true);
      assert.equal(res.body.deviating, true);
    });

    it('returns 400 when request payload is invalid', () => {
      const res = mockRes();
      setSessionDeviationHandler({ body: { sessionId: 'x' } }, res);

      assert.equal(res.statusCode, 400);
      assert.equal(typeof res.body.error, 'string');
    });

    it('returns 404 for an unknown session', () => {
      const res = mockRes();
      setSessionDeviationHandler(
        { body: { sessionId: 'missing', deviating: true } },
        res,
      );

      assert.equal(res.statusCode, 404);
      assert.equal(res.body.error, 'Session not found');
    });
  });
});
