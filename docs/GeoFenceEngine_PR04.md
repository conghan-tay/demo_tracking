### Day 4 AM Plan: Geofence Engine (Detection + UI Status Only)

### Summary
Implement Turf-based geofence evaluation on every GPS tick, enrich the existing `location` socket payload with geofence fields, add tracker deviation controls, and render status badges on tracker/viewer. Defer all external forwarding and `/external` log behavior to Day 4 PM.

### Key Changes
1. Backend geofence core
- Add `geofenceEngine` service that loads trail geometry once and computes nearest-trail distance per tick using `@turf/nearest-point-on-line`.
- Output enriched event shape:
  `{ sessionId, lat, lng, timestamp, sequenceIndex, distanceFromTrailM, status, thresholdM }`
  where `status` is `ON_ROUTE | OFF_ROUTE` and `thresholdM` is from shared constants.
- Normalize Turf distance to meters (if Turf returns kilometers, convert by `* 1000`) and keep numeric precision stable (no string formatting in payloads).
- Track last status per `sessionId` inside the engine for Day 4 PM reuse (status-change hooks), but do not call external integrations yet.

2. Simulator + session lifecycle wiring
- Update simulator tick pipeline to:
  `raw GPS tick -> geofenceEngine -> store latest enriched event -> publish to tick subscribers`.
- Keep current Day 3 socket room flow intact; realtime layer keeps emitting `location` but now with geofence fields included.
- Ensure geofence state is cleared on session stop and test resets to avoid cross-session leakage.

3. Deviation control (Day 4 AM trigger path)
- Add a session route for toggling deviation mode (single endpoint):
  `POST /session/deviation` with `{ sessionId, deviating: boolean }` -> `{ ok: true, sessionId, deviating }`.
- Reuse existing in-memory `deviating` field in session store via an explicit setter.
- Simulator reads current session deviation state per tick and applies `DEVIATION_OFFSET_LAT` when enabled.

4. Tracker + Viewer UI status
- Tracker page:
  - Add `Deviate ON/OFF` control wired to the new deviation endpoint.
  - Add status badge driven by incoming `location.status` and optional distance text from `distanceFromTrailM`.
- Viewer page:
  - Render same status badge semantics from socket `location` events.
  - Preserve existing Day 3 viewer state machine (`loading`, `not found`, `live`, `ended`); geofence status is display metadata, not a new viewer page state.
- Keep legacy Day 2 polling endpoint for compatibility; if touched, only extend response non-breakingly with geofence fields.

### Public Interface Changes
- New HTTP endpoint: `POST /session/deviation`.
- `location` socket payload is extended to include geofence fields:
  `distanceFromTrailM`, `status`, `thresholdM` (and keeps existing GPS fields).
- Shared contract docs/comments updated to reflect `location` as enriched GPS+geofence payload.

### Test Plan
1. Server unit tests
- `geofenceEngine`:
  - On-trail coordinate => `ON_ROUTE`, distance near 0.
  - Deviated coordinate (`+DEVIATION_OFFSET_LAT`) => `OFF_ROUTE` under current 50m threshold.
  - Last-status tracking resets correctly between sessions/tests.
- `gpsSimulator`:
  - Emitted latest event now includes geofence fields while preserving `sequenceIndex` behavior.
  - Deviation toggle changes produced status from `ON_ROUTE` to `OFF_ROUTE` deterministically.

2. Server route/realtime tests
- `POST /session/deviation`:
  - `200` happy path, `400` missing fields, `404` unknown session.
- Realtime socket test:
  - `location` event includes `status` and `distanceFromTrailM`.
  - `session:stop` behavior remains unchanged.

3. Client tests
- Tracker runtime test(s):
  - Source confirms deviation API usage and socket-driven status path.
- Viewer state tests remain valid (no regression to state transitions).
- Add small pure-function test for badge/status mapping if extracted, to keep UI behavior stable without heavy map mocks.

### Assumptions and Defaults
- Day 4 AM strictly excludes integration-layer POST and `/external` log workflow (reserved for Day 4 PM).
- Threshold remains `GEOFENCE_THRESHOLD_M = 50` from shared constants.
- `OFF_ROUTE` is determined by `distanceFromTrailM > thresholdM` (strict greater-than).
- No persistence or replay changes; in-memory behavior remains unchanged.
