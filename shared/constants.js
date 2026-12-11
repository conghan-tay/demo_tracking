export const GEOFENCE_THRESHOLD_M = 50;
export const TICK_INTERVAL_MS = 2500;
export const TRAIL_LOOP = true;
export const MAX_EXTERNAL_EVENTS = 50;
export const DEVIATION_OFFSET_LAT = 0.001;

export const SESSION_STATUS = {
  ON_ROUTE: 'ON_ROUTE',
  OFF_ROUTE: 'OFF_ROUTE',
};

/**
 * @typedef {Object} GpsEvent
 * @property {string} sessionId
 * @property {number} lat
 * @property {number} lng
 * @property {number} timestamp
 * @property {number} sequenceIndex
 */

/**
 * @typedef {Object} GeofenceResult
 * @property {string} sessionId
 * @property {number} lat
 * @property {number} lng
 * @property {number} timestamp
 * @property {number} distanceFromTrailM
 * @property {'ON_ROUTE'|'OFF_ROUTE'} status
 * @property {number} thresholdM
 */

/**
 * @typedef {GpsEvent & GeofenceResult} LiveLocationEvent
 */

/**
 * @typedef {Object} ExternalTrackingPayload
 * Forwarded by integration layer on geofence status transitions.
 * @property {string} sessionId
 * @property {number} lat
 * @property {number} lng
 * @property {'ON_ROUTE'|'OFF_ROUTE'} status
 * @property {number} timestamp
 * @property {number=} alertedAt
 */
