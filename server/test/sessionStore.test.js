import { beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  createSession,
  getSession,
  stopSession,
  listSessions,
  setSessionDeviation,
  updateSessionPosition,
  resetSessionStoreForTests,
} from '../store/sessionStore.js';

describe('sessionStore', () => {
  beforeEach(() => {
    resetSessionStoreForTests();
  });

  describe('createSession', () => {
    it('returns a session with correct shape and ACTIVE status', () => {
      const id = 'test-create-1';
      const session = createSession(id);

      assert.equal(session.sessionId, id);
      assert.equal(session.status, 'ACTIVE');
      assert.equal(session.deviating, false);
      assert.equal(session.lastPosition, null);
      assert.equal(session.sequenceIndex, null);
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

  describe('updateSessionPosition', () => {
    it('updates session with lastPosition, sequenceIndex, and updatedAt', () => {
      const id = 'test-update-1';
      createSession(id);
      const before = getSession(id);

      const updated = updateSessionPosition(id, {
        lat: 37.1,
        lng: -122.1,
        timestamp: Date.now(),
        sequenceIndex: 3,
      });

      assert.equal(updated.sessionId, id);
      assert.equal(updated.sequenceIndex, 3);
      assert.equal(updated.lastPosition.lat, 37.1);
      assert.equal(updated.lastPosition.lng, -122.1);
      assert.equal(typeof updated.lastPosition.timestamp, 'number');
      assert.ok(updated.updatedAt >= before.updatedAt);
    });

    it('returns null for unknown session', () => {
      assert.equal(
        updateSessionPosition('missing', {
          lat: 0,
          lng: 0,
          timestamp: Date.now(),
          sequenceIndex: 0,
        }),
        null,
      );
    });
  });

  describe('setSessionDeviation', () => {
    it('updates deviation mode for an existing session', () => {
      const id = 'test-dev-1';
      createSession(id);

      const updated = setSessionDeviation(id, true);
      assert.equal(updated.deviating, true);
      assert.equal(getSession(id).deviating, true);
    });

    it('returns null for unknown session', () => {
      assert.equal(setSessionDeviation('missing', true), null);
    });
  });
});
