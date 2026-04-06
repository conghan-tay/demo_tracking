import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import nearestPointOnLine from '@turf/nearest-point-on-line';
import { GEOFENCE_THRESHOLD_M, SESSION_STATUS } from '../../shared/constants.js';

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
const trailLine = {
  type: 'Feature',
  properties: {},
  geometry: {
    type: 'LineString',
    coordinates: trailCoordinates,
  },
};
const lastStatusBySession = new Map();

export function evaluateGpsEvent(gpsEvent) {
  const pt = {
    type: 'Feature',
    properties: {},
    geometry: {
      type: 'Point',
      coordinates: [gpsEvent.lng, gpsEvent.lat],
    },
  };

  const snapped = nearestPointOnLine(trailLine, pt, { units: 'kilometers' });
  const distanceKm = Number(snapped?.properties?.dist ?? 0);
  const distanceFromTrailM = distanceKm * 1000;

  const status =
    distanceFromTrailM > GEOFENCE_THRESHOLD_M
      ? SESSION_STATUS.OFF_ROUTE
      : SESSION_STATUS.ON_ROUTE;

  lastStatusBySession.set(gpsEvent.sessionId, status);

  return {
    ...gpsEvent,
    distanceFromTrailM,
    status,
    thresholdM: GEOFENCE_THRESHOLD_M,
  };
}

export function getLastStatusForSession(sessionId) {
  return lastStatusBySession.get(sessionId) || null;
}

export function clearSessionGeofence(sessionId) {
  lastStatusBySession.delete(sessionId);
}

export function resetGeofenceForTests() {
  lastStatusBySession.clear();
}
