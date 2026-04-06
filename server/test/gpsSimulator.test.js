import assert from 'node:assert/strict';
import { describe, it, beforeEach, afterEach } from 'node:test';
import {
  getLatest,
  isRunning,
  resetSimulatorForTests,
  setTickIntervalForTests,
  start,
  stop,
} from '../services/gpsSimulator.js';
import {
  createSession,
  resetSessionStoreForTests,
  setSessionDeviation,
} from '../store/sessionStore.js';
import { SESSION_STATUS } from '../../shared/constants.js';

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitFor(predicate, timeoutMs = 500, intervalMs = 5) {
  const startAt = Date.now();

  while (Date.now() - startAt < timeoutMs) {
    if (predicate()) {
      return true;
    }
    await sleep(intervalMs);
  }

  return false;
}

describe('gpsSimulator', () => {
  beforeEach(() => {
    resetSessionStoreForTests();
    resetSimulatorForTests();
    setTickIntervalForTests(5);
  });

  afterEach(() => {
    resetSimulatorForTests();
    resetSessionStoreForTests();
  });

  it('starts ticking and advances sequenceIndex', async () => {
    const sessionId = 'gps-start-1';
    createSession(sessionId);
    start(sessionId);

    const hasFirstTick = await waitFor(() => getLatest(sessionId) !== null);
    assert.equal(hasFirstTick, true);

    const first = getLatest(sessionId);
    const advanced = await waitFor(() => getLatest(sessionId)?.sequenceIndex !== first.sequenceIndex);
    assert.equal(advanced, true);
    assert.equal(isRunning(sessionId), true);
    assert.equal(typeof first.distanceFromTrailM, 'number');
    assert.equal(typeof first.thresholdM, 'number');
    assert.equal(first.status, SESSION_STATUS.ON_ROUTE);
  });

  it('loops sequenceIndex when reaching end of trail', async () => {
    const sessionId = 'gps-loop-1';
    createSession(sessionId);
    start(sessionId);

    let previous = -1;
    const wrapped = await waitFor(() => {
      const latest = getLatest(sessionId);
      if (!latest) {
        return false;
      }

      if (previous >= 0 && latest.sequenceIndex < previous) {
        return true;
      }

      previous = latest.sequenceIndex;
      return false;
    }, 2000, 2);

    assert.equal(wrapped, true);
  });

  it('stops cleanly and no longer updates latest event', async () => {
    const sessionId = 'gps-stop-1';
    createSession(sessionId);
    start(sessionId);

    const hasFirstTick = await waitFor(() => getLatest(sessionId) !== null);
    assert.equal(hasFirstTick, true);

    const beforeStop = getLatest(sessionId);
    const didStop = stop(sessionId);
    assert.equal(didStop, true);
    assert.equal(isRunning(sessionId), false);

    await sleep(30);
    const afterStop = getLatest(sessionId);
    assert.equal(afterStop, null);
    assert.ok(beforeStop);
  });

  it('handles unknown session stop/get safely', () => {
    assert.equal(stop('unknown-session'), false);
    assert.equal(getLatest('unknown-session'), null);
    assert.equal(isRunning('unknown-session'), false);
  });

  it('switches status to OFF_ROUTE when deviation mode is enabled', async () => {
    const sessionId = 'gps-dev-1';
    createSession(sessionId);
    start(sessionId);

    const hasOnRouteTick = await waitFor(
      () => getLatest(sessionId)?.status === SESSION_STATUS.ON_ROUTE,
    );
    assert.equal(hasOnRouteTick, true);

    setSessionDeviation(sessionId, true);
    const hasOffRouteTick = await waitFor(
      () => getLatest(sessionId)?.status === SESSION_STATUS.OFF_ROUTE,
      1000,
      5,
    );
    assert.equal(hasOffRouteTick, true);
  });
});
