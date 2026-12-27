# M2D — Kitchen Preparation & Serving Verification

## 1. Kitchen State Machine & Station Scoping (`m2d.int.test.ts`)

- Restricted `kitchen@ramanam.demo` to `Dosa` station only via `PUT /api/v1/admin/users/:id/stations`:
  - `GET /api/v1/kitchen/stations` returned only `Dosa`.
  - `GET /api/v1/kitchen/stations/:beveragesId/tasks` returned `403 STATION_FORBIDDEN`.
  - `POST /api/v1/kitchen/tasks/:beveragesTaskId/start` returned `403 STATION_FORBIDDEN`.
- Invalid transitions & version checks:
  - `QUEUED -> READY` directly rejected (`409 INVALID_TRANSITION`).
  - Premature `POST /api/v1/service/ready-items/:id/serve` on `QUEUED` rejected (`409 INVALID_TRANSITION`).
  - Concurrent `start` calls (`Promise.all`) resolved deterministically: 1 succeeded (`200`), 1 rejected (`409`).
  - Concurrent `ready` calls (`Promise.all`) resolved deterministically: 1 succeeded (`200`), 1 rejected (`409`).

## 2. Serving Separation & Financial Invariance

- `POST /api/v1/service/ready-items/:id/serve` requires `status = READY`, `servedAt IS NULL`, `!isBlocked`, and matching `expectedVersion`.
- Concurrent `serve` calls by two staff actors (`waiter@ramanam.demo` and `manager@ramanam.demo`) resolved deterministically: 1 succeeded (`200`), 1 rejected (`409`).
- `Bill` remained `DRAFT` with unchanged `subtotalMinor = 42000` / `totalMinor = 44100` (integration) and `71000` / `74550` (Ramanam E2E across 4 served tasks).
