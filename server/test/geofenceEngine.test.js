import assert from 'node:assert/strict';
import { describe, it, beforeEach } from 'node:test';
import { DEVIATION_OFFSET_LAT, SESSION_STATUS } from '../../shared/constants.js';
import {
  evaluateGpsEvent,
  getLastStatusForSession,
  resetGeofenceForTests,
} from '../services/geofenceEngine.js';

describe('geofenceEngine', () => {
  beforeEach(() => {
    resetGeofenceForTests();
  });

  it('returns ON_ROUTE with near-zero distance for an on-trail point', () => {
    const sessionId = 'geo-on-route-1';
    const event = evaluateGpsEvent({
      sessionId,
      lat: 37.7749,
      lng: -122.4194,
      timestamp: Date.now(),
      sequenceIndex: 0,
    });

    assert.equal(event.status, SESSION_STATUS.ON_ROUTE);
    assert.equal(typeof event.distanceFromTrailM, 'number');
    assert.ok(event.distanceFromTrailM < 1);
    assert.equal(getLastStatusForSession(sessionId), SESSION_STATUS.ON_ROUTE);
  });

  it('returns OFF_ROUTE for a deviated point', () => {
    const sessionId = 'geo-off-route-1';
    const event = evaluateGpsEvent({
      sessionId,
      lat: 37.7749 + DEVIATION_OFFSET_LAT,
      lng: -122.4194,
      timestamp: Date.now(),
      sequenceIndex: 0,
    });

    assert.equal(event.status, SESSION_STATUS.OFF_ROUTE);
    assert.ok(event.distanceFromTrailM > 50);
    assert.equal(getLastStatusForSession(sessionId), SESSION_STATUS.OFF_ROUTE);
  });

  it('can reset tracked status state between tests', () => {
    const sessionId = 'geo-reset-1';
    evaluateGpsEvent({
      sessionId,
      lat: 37.7749,
      lng: -122.4194,
      timestamp: Date.now(),
      sequenceIndex: 0,
    });
    assert.notEqual(getLastStatusForSession(sessionId), null);

    resetGeofenceForTests();
    assert.equal(getLastStatusForSession(sessionId), null);
  });
});
