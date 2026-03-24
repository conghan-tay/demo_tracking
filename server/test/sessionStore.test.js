import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  createSession,
  getSession,
  stopSession,
  listSessions,
} from '../store/sessionStore.js';

describe('sessionStore', () => {
  describe('createSession', () => {
    it('returns a session with correct shape and ACTIVE status', () => {
      const id = 'test-create-1';
      const session = createSession(id);

      assert.equal(session.sessionId, id);
      assert.equal(session.status, 'ACTIVE');
      assert.equal(session.deviating, false);
      assert.equal(session.lastPosition, null);
      assert.ok(typeof session.startedAt === 'number');
    });

    it('stores the session so getSession can retrieve it', () => {
      const id = 'test-create-2';
      createSession(id);
      assert.ok(getSession(id) !== null);
    });
  });

  describe('getSession', () => {
    it('returns null for an unknown sessionId', () => {
      assert.equal(getSession('does-not-exist'), null);
    });

    it('returns the session for a known sessionId', () => {
      const id = 'test-get-1';
      createSession(id);
      const session = getSession(id);
      assert.equal(session.sessionId, id);
    });
  });

  describe('stopSession', () => {
    it('returns null for an unknown sessionId', () => {
      assert.equal(stopSession('unknown-stop'), null);
    });

    it('removes the session from the store', () => {
      const id = 'test-stop-1';
      createSession(id);
      stopSession(id);
      assert.equal(getSession(id), null);
    });

    it('returns a snapshot with STOPPED status and stoppedAt timestamp', () => {
      const id = 'test-stop-2';
      createSession(id);
      const snapshot = stopSession(id);

      assert.equal(snapshot.sessionId, id);
      assert.equal(snapshot.status, 'STOPPED');
      assert.ok(typeof snapshot.stoppedAt === 'number');
    });
  });

  describe('listSessions', () => {
    it('includes a newly created session', () => {
      const id = 'test-list-1';
      createSession(id);
      const ids = listSessions().map((s) => s.sessionId);
      assert.ok(ids.includes(id));
    });

    it('does not include a stopped session', () => {
      const id = 'test-list-2';
      createSession(id);
      stopSession(id);
      const ids = listSessions().map((s) => s.sessionId);
      assert.ok(!ids.includes(id));
    });
  });
});
