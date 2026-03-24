import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import supertest from 'supertest';
import { app } from '../app.js';

const request = supertest(app);

describe('GET /health', () => {
  it('returns 200 with ok:true and config keys', async () => {
    const res = await request.get('/health');

    assert.equal(res.status, 200);
    assert.equal(res.body.ok, true);
    assert.equal(res.body.service, 'wayme-server');
    assert.ok(typeof res.body.config.geofenceThresholdM === 'number');
    assert.ok(typeof res.body.config.tickIntervalMs === 'number');
  });
});

describe('POST /session/start', () => {
  it('returns 200 with a sessionId string', async () => {
    const res = await request.post('/session/start');

    assert.equal(res.status, 200);
    assert.ok(typeof res.body.sessionId === 'string');
    assert.ok(res.body.sessionId.length > 0);
  });

  it('returns a unique sessionId on each call', async () => {
    const [a, b] = await Promise.all([
      request.post('/session/start'),
      request.post('/session/start'),
    ]);

    assert.notEqual(a.body.sessionId, b.body.sessionId);
  });
});

describe('POST /session/stop', () => {
  it('returns 200 with ok:true for a valid sessionId', async () => {
    const start = await request.post('/session/start');
    const { sessionId } = start.body;

    const res = await request.post('/session/stop').send({ sessionId });

    assert.equal(res.status, 200);
    assert.equal(res.body.ok, true);
    assert.equal(res.body.sessionId, sessionId);
  });

  it('returns 400 when sessionId is missing from the body', async () => {
    const res = await request.post('/session/stop').send({});

    assert.equal(res.status, 400);
    assert.ok(typeof res.body.error === 'string');
  });

  it('returns 404 for an unknown sessionId', async () => {
    const res = await request
      .post('/session/stop')
      .send({ sessionId: 'does-not-exist' });

    assert.equal(res.status, 404);
    assert.ok(typeof res.body.error === 'string');
  });
});
