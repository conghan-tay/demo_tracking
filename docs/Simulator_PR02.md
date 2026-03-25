## Day 2 Plan: GPS Simulation (Temporary HTTP Polling)

### Summary
- Implement a backend GPS simulation loop that starts automatically on `POST /session/start` and stops on `POST /session/stop`.
- Expose a temporary HTTP location endpoint for polling from `/track` only (viewer remains stub for Day 3 socket rollout).
- Update tracker UI to render a moving marker and traveled path history from polled GPS events.
- Keep geofence/socket/external integration out of Day 2, but keep contracts forward-compatible.

### Implementation Changes
- Backend simulation service:
  - Add `server/services/gpsSimulator.js` that loads `data/trail.json`, advances one coordinate every `TICK_INTERVAL_MS`, loops when reaching end (`TRAIL_LOOP`), and stores latest tick per `sessionId`.
  - Emit `GpsEvent` shape per tick: `{ sessionId, lat, lng, timestamp, sequenceIndex }`.
  - Provide explicit service API used by routes: `start(sessionId)`, `stop(sessionId)`, `getLatest(sessionId)`, `isRunning(sessionId)`.

- Session lifecycle wiring:
  - Update `POST /session/start` to create session and immediately call simulator `start(sessionId)`.
  - Update `POST /session/stop` to call simulator `stop(sessionId)` before store cleanup.
  - Extend in-memory session record with Day 2 tracking fields (`lastPosition`, `sequenceIndex`, `updatedAt`) so Day 3 socket and Day 4 geofence can reuse state.

- Temporary Day 2 HTTP interface:
  - Add `GET /session/:sessionId/location` returning latest known position for that session.
  - Response contract:
    - `200`: `{ sessionId, lat, lng, timestamp, sequenceIndex, running: true }`
    - `404`: `{ error: "Session not found" }`
    - `409`: `{ error: "Location not ready" }` (session exists but first tick not produced yet)
  - No new public route for viewer polling; Day 2 polling is tracker-only by decision.

- Client `/track` updates:
  - Add API helper for `getSessionLocation(sessionId)`.
  - After successful start, begin polling `GET /session/:sessionId/location` every `TICK_INTERVAL_MS` (or slightly faster, e.g. `1000ms`, without changing backend tick rate).
  - On first location, add/move marker and auto-center once.
  - Maintain and render a history `LineString` source/layer of visited coordinates.
  - On stop/unmount, clear poll timer and local movement state.
  - Keep `/view/:sessionId` and `/external` unchanged for this day.

### Public APIs / Interfaces
- New endpoint: `GET /session/:sessionId/location`.
- Existing endpoints retain behavior:
  - `POST /session/start` now also starts simulator side effect.
  - `POST /session/stop` now also stops simulator side effect.
- Internal interface addition: `gpsSimulator` service module with deterministic per-session loop control.

### Test Plan
- Server unit tests (`gpsSimulator`):
  - Starts ticking for a session and advances `sequenceIndex`.
  - Loops to beginning when reaching trail end.
  - Stops cleanly and no further ticks occur after stop.
  - Handles unknown session stop/get calls safely.

- Server HTTP tests:
  - `POST /session/start` then `GET /session/:id/location` eventually returns `200` with valid GPS payload.
  - `GET /session/:id/location` returns `404` for unknown session.
  - `POST /session/stop` causes subsequent location fetch to return `404` (session removed).

- Client unit tests (`client/src/lib/api.test.js` + tracker behavior tests where feasible):
  - `getSessionLocation` calls correct URL and handles `409/404` errors predictably.
  - Polling lifecycle starts after session creation and is cleaned up on unmount/stop.
  - Marker/history update function appends coordinates in order of `sequenceIndex`.

### Assumptions and Defaults
- Day 2 status remains movement-only; no `ON_ROUTE/OFF_ROUTE` computation yet.
- Polling is temporary and localized to `/track`; replaced by socket.io in Day 3.
- Simulator starts automatically on session creation (selected behavior) and one active timer exists per active session.
- No persistence or replay support added in Day 2; in-memory runtime behavior only.
