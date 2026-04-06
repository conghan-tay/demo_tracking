import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DEVIATION_OFFSET_LAT,
  TICK_INTERVAL_MS,
  TRAIL_LOOP,
} from '../../shared/constants.js';
import {
  clearSessionGeofence,
  evaluateGpsEvent,
  getLastStatusForSession,
  resetGeofenceForTests,
} from './geofenceEngine.js';
import { getSession, updateSessionPosition } from '../store/sessionStore.js';
import { forwardTrackingEvent } from './integrationLayer.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '../..');

function loadTrailCoordinates() {
  const trailPath = path.join(rootDir, 'data', 'trail.json');
  const raw = fs.readFileSync(trailPath, 'utf8');
  const json = JSON.parse(raw);
  const coordinates = json?.features?.[0]?.geometry?.coordinates;

  if (!Array.isArray(coordinates) || coordinates.length === 0) {
    throw new Error('Trail data is missing coordinates');
  }

  return coordinates;
}

const trailCoordinates = loadTrailCoordinates();
const runtimeState = new Map();
const tickSubscribers = new Set();
let tickIntervalMs = TICK_INTERVAL_MS;

function makeGpsEvent(sessionId, sequenceIndex) {
  const coord = trailCoordinates[sequenceIndex];
  const session = getSession(sessionId);
  const deviating = Boolean(session?.deviating);
  return {
    sessionId,
    lat: deviating ? coord[1] + DEVIATION_OFFSET_LAT : coord[1],
    lng: coord[0],
    timestamp: Date.now(),
    sequenceIndex,
  };
}

function computeNextIndex(currentIndex) {
  const next = currentIndex + 1;
  if (next < trailCoordinates.length) {
    return next;
  }

  if (!TRAIL_LOOP) {
    return trailCoordinates.length - 1;
  }

  return 0;
}

function tick(sessionId) {
  const state = runtimeState.get(sessionId);
  if (!state) {
    return;
  }

  const gpsEvent = makeGpsEvent(sessionId, state.nextSequenceIndex);
  const previousStatus = getLastStatusForSession(sessionId);
  const geofenceEvent = evaluateGpsEvent(gpsEvent);
  const updatedSession = updateSessionPosition(sessionId, geofenceEvent);
  if (!updatedSession) {
    stop(sessionId);
    return;
  }

  if (previousStatus !== geofenceEvent.status) {
    void forwardTrackingEvent(geofenceEvent);
  }

  state.latest = geofenceEvent;
  state.nextSequenceIndex = computeNextIndex(state.nextSequenceIndex);
  runtimeState.set(sessionId, state);

  for (const subscriber of tickSubscribers) {
    subscriber(geofenceEvent);
  }
}

export function start(sessionId) {
  const existing = runtimeState.get(sessionId);
  if (existing) {
    return existing.latest;
  }

  const timerId = setInterval(() => {
    tick(sessionId);
  }, tickIntervalMs);

  runtimeState.set(sessionId, {
    timerId,
    latest: null,
    nextSequenceIndex: 0,
  });

  return null;
}

export function stop(sessionId) {
  const state = runtimeState.get(sessionId);
  if (!state) {
    clearSessionGeofence(sessionId);
    return false;
  }

  clearInterval(state.timerId);
  runtimeState.delete(sessionId);
  clearSessionGeofence(sessionId);
  return true;
}

export function getLatest(sessionId) {
  return runtimeState.get(sessionId)?.latest || null;
}

export function isRunning(sessionId) {
  return runtimeState.has(sessionId);
}

export function setTickIntervalForTests(ms) {
  tickIntervalMs = ms;
}

export function subscribeToTicks(subscriber) {
  tickSubscribers.add(subscriber);
  return () => {
    tickSubscribers.delete(subscriber);
  };
}

export function resetSimulatorForTests() {
  for (const state of runtimeState.values()) {
    clearInterval(state.timerId);
  }
  runtimeState.clear();
  tickSubscribers.clear();
  tickIntervalMs = TICK_INTERVAL_MS;
  resetGeofenceForTests();
}
