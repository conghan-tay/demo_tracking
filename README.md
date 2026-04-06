# WayMe Live Tracking System — Integration Demo

> A production-inspired prototype demonstrating real-time outdoor tracking, geofencing, and external live tracking service integration.

---

## Build status (Day 1 → Day 4 PM)

Implemented:
- Day 1: foundation, sessions, static tracker map
- Day 2: backend GPS simulation + temporary location polling endpoint
- Day 3: socket.io real-time sync + viewer live states
- Day 4 AM: geofence engine + deviation toggle + status badges
- Day 4 PM: external integration layer + mock external service routes + `/external` live log polling UI

---

## What this is

This project simulates how WayMe would integrate with external tracking services while handling real-time location data and safety logic — specifically geofencing and off-route alerting.

It is **not** a toy frontend demo. It is a system-level prototype with a clear separation of concerns across a GPS simulation engine, a real-time WebSocket hub, a geofence engine, and a mock external service receiver — all communicating over well-defined contracts.

---

## Live demo walkthrough

| Step | What happens |
|------|-------------|
| 1. Start session | Session ID generated, trail loads on the map |
| 2. GPS begins | Marker animates along trail every 2–3 seconds |
| 3. Open viewer | Second tab at `/view/:sessionId` syncs live |
| 4. Trigger deviation | Marker leaves trail → status turns `OFF_ROUTE` → alert fires |
| 5. External service | Mock dashboard at `/external` logs the event with coordinates and status |
| 6. Stop session | Viewer shows "Session ended" overlay |

---

## Architecture

### High-level overview

```
┌─────────────────────────────────┐
│         React App (Vite)        │
│  /track  /view/:id  /external   │
└────────┬────────────────────────┘
         │ HTTP + socket.io
         ▼
┌─────────────────────────────────┐
│       Node.js Backend           │
│  Express + socket.io server     │
│                                 │
│  ┌─────────────────────────┐    │
│  │   GPS Simulator         │    │
│  │   setInterval → trail   │    │
│  └──────────┬──────────────┘    │
│             │                   │
│  ┌──────────▼──────────────┐    │
│  │   Geofence Engine       │    │
│  │   Turf.js distance calc │    │
│  └──────────┬──────────────┘    │
│             │ on status change  │
│  ┌──────────▼──────────────┐    │
│  │   Integration Layer     │    │
│  │   POST → external svc   │    │
│  └─────────────────────────┘    │
│                                 │
│  In-memory store (no DB)        │
└─────────────────────────────────┘
         │ HTTP POST
         ▼
┌─────────────────────────────────┐
│     Mock External Service       │
│  POST /external/tracking        │
│  GET  /external/tracking/log    │
└─────────────────────────────────┘
```

### Sequence diagram — full event flow

```mermaid
sequenceDiagram
    actor User
    participant TrackerUI as Tracker UI<br/>/track
    participant Backend as Node.js Backend<br/>Express + socket.io
    participant GeoEngine as Geofence Engine<br/>Turf.js
    participant ViewerUI as Viewer UI<br/>/view/:sessionId
    participant ExtService as Mock External Service<br/>/external

    User->>TrackerUI: Click "Start Session"
    TrackerUI->>Backend: POST /session/start
    Backend-->>TrackerUI: { sessionId: "abc123" }
    TrackerUI->>ViewerUI: Share link /view/abc123

    Note over Backend: GPS simulator starts<br/>setInterval every 2–3s

    loop Every GPS tick (ON_ROUTE)
        Backend->>GeoEngine: calculateDistance(position, trail)
        GeoEngine-->>Backend: { distanceM: 12, status: "ON_ROUTE" }
        Backend->>ViewerUI: socket.emit("location", { lat, lng, status })
        Backend->>TrackerUI: socket.emit("location", { lat, lng, status })
    end

    User->>TrackerUI: Click "Deviate"
    Note over Backend: Simulator applies<br/>position offset (+0.001°)

    Backend->>GeoEngine: calculateDistance(position, trail)
    GeoEngine-->>Backend: { distanceM: 112, status: "OFF_ROUTE" }

    Note over Backend: Status changed → trigger alert<br/>+ notify external service

    Backend->>ExtService: POST /external/tracking<br/>{ sessionId, lat, lng,<br/>  status: "OFF_ROUTE", alertedAt }
    ExtService-->>Backend: 200 OK

    Backend->>ViewerUI: socket.emit("location", { lat, lng, status: "OFF_ROUTE" })
    Backend->>TrackerUI: socket.emit("location", { lat, lng, status: "OFF_ROUTE" })

    ViewerUI-->>User: Status badge → 🔴 OFF_ROUTE
    TrackerUI-->>User: Alert triggered on map

    User->>ExtService: GET /external/tracking/log (polled every 2s)
    ExtService-->>User: Event log with OFF_ROUTE entry

    User->>TrackerUI: Click "Stop Session"
    TrackerUI->>Backend: POST /session/stop
    Backend->>ViewerUI: socket.emit("session:stop")
    ViewerUI-->>User: "Session ended" overlay
```

---

## Data contracts

All services communicate using these schemas. Defined in `/shared/constants.js`.

### GPS event
```json
{
  "sessionId": "string",
  "lat": "number",
  "lng": "number",
  "timestamp": "number (Unix ms)",
  "sequenceIndex": "number"
}
```

### Geofence result
```json
{
  "sessionId": "string",
  "lat": "number",
  "lng": "number",
  "timestamp": "number",
  "distanceFromTrailM": "number",
  "status": "ON_ROUTE | OFF_ROUTE",
  "thresholdM": 50
}
```

### External service POST body
```json
{
  "sessionId": "string",
  "lat": "number",
  "lng": "number",
  "status": "ON_ROUTE | OFF_ROUTE",
  "timestamp": "number",
  "alertedAt": "number (present only on OFF_ROUTE transition)"
}
```
Forwarding policy: this payload is sent on geofence `status` transitions (`ON_ROUTE` <-> `OFF_ROUTE`), not on every GPS tick.

---

## Tech stack

| Layer | Choice | Why |
|-------|--------|-----|
| Frontend | React (Vite) + Tailwind | Fast setup, clean component model |
| Maps | Mapbox GL JS | WayMe requirement |
| Real-time | socket.io | Industry-standard, demonstrates backend competency |
| Backend | Node.js + Express | Minimal overhead, pairs naturally with socket.io |
| Geospatial | Turf.js | Correct tool for point-to-polyline distance — no hand-rolled math |
| State | In-memory (JS Map) | No DB setup cost for demo lifetime |

---

## Repo structure

```
/
├── /client                     # React app (Vite)
│   ├── /src/pages
│   │   ├── TrackerPage.jsx     # /track
│   │   ├── ViewerPage.jsx      # /view/:sessionId
│   │   └── ExternalPage.jsx   # /external
│   ├── /src/components
│   └── /src/lib
│       └── socketClient.js    # socket.io-client wrapper
├── /server                    # Node.js + Express + socket.io
│   ├── index.js               # Server entry, socket setup
│   ├── /routes
│   │   ├── session.js         # POST /session/start|stop
│   │   └── external.js        # POST + GET /external/tracking
│   ├── /services
│   │   ├── gpsSimulator.js    # setInterval + trail stepping
│   │   ├── geofenceEngine.js  # Turf.js distance logic
│   │   └── integrationLayer.js # HTTP POST to external service
│   └── /store
│       └── sessionStore.js    # In-memory session + event log
├── /shared
│   └── constants.js           # GEOFENCE_THRESHOLD_M, TICK_INTERVAL_MS
├── /data
│   └── trail.json             # GeoJSON trail polyline
└── README.md
```

---

## Setup

### Prerequisites

- Node.js 18+
- A Mapbox public token ([get one free](https://account.mapbox.com))

### Install

```bash
# Install all dependencies
npm install --prefix client
npm install --prefix server
```

### Environment

Create `client/.env`:
```
VITE_MAPBOX_TOKEN=your_mapbox_token_here
VITE_SOCKET_URL=http://localhost:3001
```

Create `server/.env` (optional, defaults to `3001`):
```
PORT=3001
EXTERNAL_SERVICE_URL=http://localhost:3001/external/tracking
```

### Run

```bash
# Install deps
npm install --prefix client
npm install --prefix server

# Terminal 1 — backend
npm --prefix server run dev

# Terminal 2 — frontend
npm --prefix client run dev
```

Open [http://localhost:5173](http://localhost:5173)

### Test

Install test dependencies first (one-time, after the main install above):

```bash
npm install --prefix server
npm install --prefix client
```

Run server tests (Node built-in test runner + supertest):

```bash
npm --prefix server test
```

Run client tests (Vitest):

```bash
npm --prefix client test
```

Run both from the repo root:

```bash
npm --prefix server test && npm --prefix client test
```

#### What is covered

| Suite | File | Cases |
|-------|------|-------|
| Server unit | `server/test/sessionStore.test.js` | `createSession`, `getSession`, `stopSession`, `listSessions` lifecycle |
| Server HTTP | `server/test/session.routes.test.js` | `GET /health`, `POST /session/start` (unique IDs), `POST /session/stop` (happy path, 400, 404) |
| Server unit/integration | `server/test/integrationLayer.test.js`, `server/test/external.routes.test.js` | external forwarding payload/url/error handling, `/external/tracking` validation/log ordering/cap |
| Server unit | `server/test/gpsSimulator.test.js` | transition-only forwarding behavior across ON_ROUTE/OFF_ROUTE changes |
| Client unit | `client/src/lib/api.test.js` | `getTrailUrl` URL shape, `startSession` fetch call, error handling |
| Client unit | `client/src/pages/ExternalPage.test.js` | `/external` polling lifecycle and event-table rendering path |

---

## Key design decisions

**Why socket.io over Firebase?**
socket.io runs on our own backend, making the real-time architecture visible and reviewable. It also demonstrates that the event flow — GPS tick → geofence calculation → broadcast — is a deliberate design choice rather than a managed service abstraction.

**Why a mock external service instead of a real integration?**
The integration *pattern* is what matters here: a status-change event triggers a POST to a decoupled receiver. In production, the receiver URL in `integrationLayer.js` points to Garmin inReach, Spot Trace, or a client's custom telemetry API. Swapping it is a one-line config change.

**Why Turf.js for geofencing?**
Point-to-polyline distance is a non-trivial spatial geometry problem. `@turf/nearest-point-on-line` is MIT-licensed, battle-tested, and sub-millisecond for a single trail polyline. Reinventing this math would introduce bugs with no architectural benefit.

**Why in-memory state?**
Sessions are ephemeral by design — a tracking session lasts minutes to hours, not days. An in-memory store removes the DB setup cost entirely without sacrificing correctness for the demo window. Adding persistence (Redis or Postgres) is a straightforward follow-on step.

---

## Scaling to production

This architecture maps directly to a production system with these additions:

| Demo component | Production equivalent |
|---------------|----------------------|
| GPS simulator | WebSocket feed from device SDK (Garmin, Spot, custom tracker) |
| In-memory store | Redis (session state) + time-series DB (location history) |
| Single server | Horizontally scaled with sticky sessions or Redis adapter for socket.io |
| Mock external service | Real integration endpoint (Garmin inReach API, client webhook) |
| No auth | JWT per session, device pairing tokens |
| Polling on /external | WebSocket or SSE push from the external service |

---

## Acknowledgements

Built as an integration demo for WayMe. Trail data sourced from OpenStreetMap.
