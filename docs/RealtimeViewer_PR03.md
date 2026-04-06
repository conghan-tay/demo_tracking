## Day 3 Plan: Real-Time Streaming + Viewer (`PR03`)

### Summary
Implement socket-based live tracking so `/track` and `/view/:sessionId` stay in sync without refresh, replacing Day 2 polling in UI logic while keeping the HTTP polling route for compatibility/tests.  
Deliverable will be a new plan doc at `docs/RealtimeViewer_PR03.md`.

### Key Changes
- **Real-time transport + server wiring**
  - Add `socket.io` on server and `socket.io-client` on client.
  - Convert server bootstrap to `http.createServer(app)` + attached Socket.IO server.
  - Add socket lifecycle handling:
    - `session:join` (client -> server): `{ sessionId }`
    - `session:joined` (server -> client): `{ sessionId, running }`
    - `session:not-found` (server -> client): `{ sessionId, message }`
    - `location` (server -> room): `GpsEvent` payload
    - `session:stop` (server -> room): `{ sessionId, stoppedAt }`
  - Join clients into room `sessionId` only after session existence check.

- **Simulator-to-socket flow**
  - Extend simulator internals with a tick subscriber hook so each GPS tick can be broadcast as `location`.
  - Keep existing Day 2 session lifecycle (`POST /session/start`, `POST /session/stop`) and in-memory store behavior.
  - On stop, emit `session:stop` before/while cleanup so open viewers can transition to ended state.

- **Client socket abstraction + tracker migration**
  - Add `client/src/lib/socketClient.js` for shared socket connection helpers:
    - connect/disconnect
    - join session
    - subscribe/unsubscribe to `location`, `session:stop`, `session:not-found`
  - Update tracker page to stop HTTP polling usage and consume `location` socket stream for marker/history updates.
  - Preserve existing marker/history behavior (auto-center once, sequence-safe history append).

- **Viewer page implementation**
  - Replace Viewer stub with live page states:
    - `loading`: while connecting/joining
    - `session_not_found`: invalid/nonexistent session
    - `live`: render map + live marker/status text (movement-first for Day 3)
    - `session_ended`: overlay/message on `session:stop`
  - Viewer must subscribe by URL param `sessionId` and cleanly unsubscribe/disconnect on unmount.

- **Compatibility decision for Day 3**
  - Keep `GET /session/:sessionId/location` route and related server/client API helper for backward compatibility, but do not use it in tracker/viewer runtime.
  - Mark it as temporary/legacy in code comments and PR notes.

### Public Interfaces / Contract Additions
- **New WebSocket events**
  - `session:join` `{ sessionId }`
  - `session:joined` `{ sessionId, running }`
  - `session:not-found` `{ sessionId, message }`
  - `location` `GpsEvent`
  - `session:stop` `{ sessionId, stoppedAt }`
- **HTTP APIs**
  - No breaking HTTP changes in Day 3.
  - `POST /session/start|stop` remain authoritative for lifecycle.
  - `GET /session/:sessionId/location` retained but no longer primary in UI flow.

### Test Plan
- **Server tests**
  - Add socket integration tests verifying:
    - client receives `session:joined` for valid session and joins room.
    - client receives `session:not-found` for invalid session.
    - `location` events are emitted after session start.
    - `session:stop` event emitted to connected clients on stop.
  - Keep existing Day 2 route tests green (including polling endpoint).

- **Client tests**
  - Add unit tests for `socketClient` subscribe/unsubscribe/join behavior (mock socket client).
  - Update/add tracker tests to assert socket-driven update path (no poll timer lifecycle).
  - Add viewer tests for state transitions:
    - loading -> live on `session:joined` + `location`
    - loading -> not found on `session:not-found`
    - live -> session ended on `session:stop`

- **Acceptance scenario (manual)**
  - Start tracker session.
  - Open `/view/:sessionId` in second tab.
  - Confirm both tabs update movement in near real-time without refresh.
  - Stop session and confirm viewer shows ended state.

### Assumptions and Defaults
- Day 3 scope is **real-time sync + viewer states**, not geofence/off-route logic (Day 4).
- Polling endpoint is intentionally retained this day for compatibility and safety.
- Event naming above is fixed for Day 3 implementation to avoid ad-hoc divergence.
- Viewer status badge semantics for `ON_ROUTE/OFF_ROUTE` remain deferred until geofence integration day.
