## PR1 Plan: Day 1 Foundation Vertical Slice

### Summary
Build a lean, reviewable Day 1 slice that proves the system boots end-to-end: client and server run, `/track` renders Mapbox with a static trail, and session start is wired to a minimal backend endpoint. Keep all advanced behavior (GPS ticks, socket streaming, geofence, external integration) out of PR1.

### Implementation Changes
1. Monorepo foundations (simple split apps)
- Keep `client/` and `server/` as separate npm projects (no workspaces).
- Add root-level README run instructions for two terminals.
- Add minimal env setup for client (`VITE_MAPBOX_TOKEN`, `VITE_SOCKET_URL`) and server (`PORT`).

2. Shared contracts and constants
- Create `shared/constants.js` with Day 1-safe constants and event/type keys:
`GEOFENCE_THRESHOLD_M`, `TICK_INTERVAL_MS`, `MAX_EXTERNAL_EVENTS`, `DEVIATION_OFFSET_LAT`.
- Define initial payload shapes as JSDoc/type-like comments for:
`GPS event`, `Geofence result`, and `External tracking payload` (no runtime validation yet).

3. Backend skeleton (minimal, testable)
- Stand up Express server with health route and CORS.
- Add `POST /session/start` returning `{ sessionId }` and storing in-memory session metadata.
- Add placeholder `POST /session/stop` that marks session stopped/removed (no socket emission yet).
- Keep router structure aligned to target architecture so PR2 adds services without refactor.

4. Frontend skeleton and visible Day 1 behavior
- Route stubs for `/track`, `/view/:sessionId`, `/external` (non-functional placeholders except `/track`).
- On `/track`: initialize Mapbox map, load `data/trail.json`, render trail polyline.
- Add “Start Session” button wired to backend `/session/start`; display returned `sessionId`.
- No moving marker yet; static trail rendering only.

5. PR hygiene for easy review/debugging
- Keep PR as 4 logical commits:
1) scaffold + scripts,
2) backend routes/store,
3) map + trail rendering,
4) start-session wiring + docs.
- Include a short “Out of scope for PR1” note in README.

### Public APIs / Interfaces in PR1
- HTTP:
`POST /session/start` → `{ sessionId: string }`
`POST /session/stop` → `{ ok: true }` (or equivalent ack)
- Data artifact:
`data/trail.json` GeoJSON polyline loaded by client map.
- Shared constants module:
`shared/constants.js` imported by server now; prepared for client/server shared usage.

### Test Plan (PR1)
1. Backend smoke
- Server starts with no errors.
- `POST /session/start` returns 200 and unique `sessionId`.
- `POST /session/stop` returns success for existing session.

2. Frontend smoke
- `/track` loads map successfully with valid token.
- Trail polyline is visible at load.
- Clicking “Start Session” shows returned `sessionId` in UI.

3. Integration smoke
- Client can call backend from local dev origin without CORS issues.
- Two-app run flow works from clean install using documented commands.

### Assumptions / Defaults
- Chosen scope: **Vertical Slice** for PR1.
- Tooling: **simple split apps** (`client` + `server`), no npm workspaces in PR1.
- No socket.io, GPS simulation loop, geofence processing, or external service behavior in this PR; those start in PR2+.
- In-memory state only; persistence/auth explicitly deferred.
