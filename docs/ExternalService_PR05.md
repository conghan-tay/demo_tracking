## Day 4 PM Plan: External Service Integration (PR05)

### Summary
Implement the external-service slice end-to-end: backend forwarding on geofence status transitions, mock external receiver APIs with capped event storage, and `/external` live log UI polling. Keep Day 4 AM geofence/socket behavior intact and additive.

### Implementation Changes
- Backend integration layer:
  - Add `server/services/integrationLayer.js` with `forwardTrackingEvent(event)` using `fetch` to `EXTERNAL_SERVICE_URL`.
  - Default URL: `http://localhost:${PORT}/external/tracking` when env var is absent.
  - Build payload as `ExternalTrackingPayload` from geofence location event.
  - Include `alertedAt` only when transition is to `OFF_ROUTE`.
  - Fail open: log forward errors and continue simulator/socket flow (no session interruption).

- Status-transition trigger wiring:
  - In the simulator/geofence tick pipeline, trigger forwarding only when status changes for a session.
  - Keep location broadcast on every tick unchanged.
  - Ensure transition detection is deterministic per session and reset on session stop/test reset.

- Mock external receiver:
  - Add `server/routes/external.js` and mount at `/external` in `server/app.js`.
  - `POST /external/tracking`: validate required fields (`sessionId`, `lat`, `lng`, `status`, `timestamp`), store event.
  - `GET /external/tracking/log`: return events newest-first.
  - Enforce `MAX_EXTERNAL_EVENTS` cap with circular/FIFO trimming.
  - Add reset helper for isolated tests.

- Client `/external` page:
  - Replace stub page with live event table.
  - Add API helper `getExternalTrackingLog()` in `client/src/lib/api.js`.
  - Poll every 2 seconds, render latest events, and show loading/error/empty states.
  - Display key columns: time, sessionId, status, lat, lng, `alertedAt` (if present).

- Docs/contracts:
  - Update README + shared contract notes to include the external endpoints and forwarding behavior.
  - Clarify that external forwarding is transition-based, while socket `location` remains tick-based.

### Public Interfaces
- New HTTP APIs:
  - `POST /external/tracking`
  - `GET /external/tracking/log`
- New env/config:
  - `EXTERNAL_SERVICE_URL` (optional; defaults to local mock receiver).
- Existing interfaces retained:
  - `location` socket payload unchanged from Day 4 AM geofence-enriched shape.

### Test Plan
- Server unit/integration tests:
  - `integrationLayer`: posts expected payload, adds `alertedAt` only for OFF_ROUTE transitions, handles network failures without throwing into main loop.
  - `external` routes:
    - `POST` happy path `200`
    - `POST` validation failures `400`
    - `GET` returns newest-first
    - event cap at `MAX_EXTERNAL_EVENTS`
  - Pipeline behavior:
    - no forward on same-status consecutive ticks
    - forward exactly once per status transition
    - reset behavior on session stop

- Existing server regression:
  - Keep Day 1–4 tests green (`session`, `simulator`, `realtime`, `geofence`).

- Client tests:
  - `api.test.js` coverage for `getExternalTrackingLog`.
  - `ExternalPage` polling lifecycle:
    - starts on mount, clears interval on unmount
    - renders rows from API response
    - handles fetch errors and empty log state.

- Manual acceptance:
  1. Start session on `/track`.
  2. Trigger deviation ON then OFF.
  3. Open `/external`; verify log entries appear within 3 seconds of each transition.
  4. Confirm OFF_ROUTE entries include `alertedAt`; ON_ROUTE recovery entries do not.

### Assumptions
- Forwarding policy is locked to **all status changes** (ON_ROUTE↔OFF_ROUTE), consistent with PRD/architecture contracts.
- Integration is best-effort (non-blocking) for demo reliability.
- Mock external service remains in-process Express routing (not a separate deployable service) for this prototype.
