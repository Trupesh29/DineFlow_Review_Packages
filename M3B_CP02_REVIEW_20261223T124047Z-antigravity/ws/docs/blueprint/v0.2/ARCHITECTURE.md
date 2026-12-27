# DineFlow — System Architecture

Draft v0.2. Cloud-first assumption D13; technical baseline P01–P14 requires milestone review.

## Context and deployment

```mermaid
flowchart TD
  G[Guest phone / QR] --> H[HTTPS reverse proxy]
  O[Waiter / kitchen / cashier / owner] --> H
  H --> GA[Guest static web app]
  H --> OA[Operations static web app]
  H --> API[NestJS API and Socket.IO]
  API --> DB[(PostgreSQL)]
  API --> IMG[Image storage]
  DB --> W[Outbox dispatcher and scheduled rules]
  W --> API
```

Guest and Operations compile separately. Proposed same-origin paths `/guest/` and `/ops/`, `/api/v1/`, `/socket.io/`; each SPA has path-scoped fallback and asset base. Public QR links use configured stable HTTPS origin `/guest/table/{qrId}`. Public website direction is approved; proposed deployment serves `/` from the Guest build, with guest routes under `/guest/` and staff under `/ops/`. Guest Vite asset base can use `/` with distinct fingerprinted asset prefix; Operations uses `/ops/`. Proxy must route `/api/v1/`, `/socket.io/` and `/ops/` before guest fallback, with route-specific 404s for unknown APIs/assets. Validate direct-link reload and QR on phone. No third application. Public demo is route-lazy-loaded and isolated from production mutations. Static assets can be cached by fingerprint, API/session responses private/no-store where sensitive. One API instance initially; DB on private network, not public internet. Local Docker Compose runs same database and app topology, test QR origin accessible to phones on authorized LAN; production uses HTTPS. Cloud internet outage prevents live operations; fallback is manual restaurant service, not automatic offline sync. Provider, costs, TLS provisioning and recovery requirements unresolved.

## Module boundaries

| Module | Owns | Consumes |
|---|---|---|
| Identity | Staff/guest credentials, permissions | Session scope for guest access |
| Restaurant/config | Restaurant, settings, stations configuration | Audit |
| Menu | Catalog, quotes, availability | Station validity |
| Tables/sessions | Physical table lifecycle, visits, primary waiter | Identity, billing/obligation policies |
| Orders | Submissions, acceptance, line snapshots, rejection | Menu, sessions, kitchen/billing write ports |
| Kitchen | Station tasks and readiness | Accepted line references |
| Service | Request ownership, assistance, serving workflow | Sessions, kitchen readiness |
| Billing/payments | Bill lines, revisions, settlement, receipts | Synchronous internal write port within acceptance/cancellation transaction, not asynchronous event consumer |
| Intelligence | Rules, alert conditions and resolution | Committed events, read models |
| Analytics | Defined aggregated read models | Domain records/events |
| Audit/realtime | Audit, outbox transport, invalidations | Committed domain events |

Use controllers for transport, application services for transactional use cases, domain policies for valid transitions, Prisma for persistence. Keep modules inside one process; cross-domain workflows call internal services using the same transaction context, not HTTP requests to self. Avoid cyclic dependencies through orchestration services and narrow ports; don't build generic repositories or event buses where simple methods suffice.

## Monorepo proposal

```
dineflow/
  apps/guest/src/{features,components,layouts,routes,stores}/
  apps/operations/src/{features,workspaces,components,layouts,routes}/
  apps/api/src/{modules,common,database,realtime,jobs}/
  apps/api/prisma/{schema.prisma,migrations,seed}/
  packages/design-tokens/
  packages/ui/
  packages/contracts/
  packages/api-client/
  packages/shared-utils/
  tests/e2e/
  infrastructure/
  docs/
  pnpm-workspace.yaml
  docker-compose.yml
  README.md
  AGENTS.md
```

Keep shared UI primitives light; operations-only charts or kitchen components must not enter guest bundle. Contracts use explicit public DTOs, not Prisma entity imports into frontend. Choose single source for runtime validation and OpenAPI generation; generate typed client and CI-check drift. Separate cart/client state from backend-authoritative cached queries. Avoid storing tokens in localStorage. Scope route permissions and feature lazy-loading.

## Transaction boundaries and lock policy

All commands modifying a visit's order/bill/lifecycle serialize on the session row or equivalent consistent transaction-level lock; validate status after acquiring it. Use a consistent lock order where applicable (table → session → order/task/bill → menu rows ordered by ID); do not introduce cycles via administrative actions. Menu acceptance reads must serialize against concurrent availability/price changes (explicit locks or serializable transaction with bounded retry). Use DB unique constraints as backstop. Use chosen Prisma transaction API with pinned version, real DB tests and bounded retry on transient serialization/deadlock only, never re-run non-idempotent external effects.

| Command | Atomic changes |
|---|---|
| Open visit | Verify available table, insert visit/primary waiter, mark table occupied, audit/outbox |
| Submit order | Resolve scoped credential, validate quote/session, insert order/lines + idempotency + event |
| Accept QR / POS create-and-accept | Validate actor, open visit, pending order/quote/availability; accept; snapshot station/target; create tasks and unique draft bill lines; update totals; audit/outbox; promote verified guest credential if approved policy |
| Reject/cancel | Conditional state change, record reason; cancel allowed queued tasks and void charge if applicable; audit/outbox |
| Start/ready/serve | Conditional task state and role; write timestamps, serving actor, audit/event |
| Claim/reassign request | Conditional owner update, history + event; one owner at a time |
| Begin checkout | Freeze new order entry by marking CLOSING, show unresolved pending work; staff can still resolve existing tasks; audit/event |
| Finalize | Check no undecided orders, unserved active lines or inconsistent charges; freeze bill revision/amount; audit/outbox |
| Reopen | Check unpaid finalized/draft checkout; mark OPEN, move bill to DRAFT, preserve old revision snapshot; audit/outbox |
| Settle | Validate finalized revision and exact amount; create one payment, immutable receipt, set SETTLED, audit/outbox |
| Close visit | Check settled bill or approved exception, departure, resolved tasks/requests; close, revoke guest access, mark CLEANING, audit/outbox |

Zero-total/abandoned visit and post-preparation cancellation are unresolved exceptions; surface manager review, no fake payments or automatic deletion. A BILL service request is not a checkout lock; cashier begins checkout explicitly, resolving that request atomically. Guest and waiter see that outcome; there is no independent requested bill state. Staff confirmation and checkout both use same visit lock; accepting after CLOSING is prohibited (resolve pending submissions by reject or reopen). No network I/O inside transaction.

## Real-time flow

```mermaid
sequenceDiagram
  participant G as Guest
  participant A as API
  participant D as PostgreSQL
  participant W as Waiter
  participant K as Kitchen
  G->>A: POST order + idempotency key
  A->>D: Commit order and outbox event
  A-->>G: Accepted submission (pending staff)
  D-->>A: Dispatcher reads committed outbox
  A-->>W: Scoped order.submitted invalidation
  W->>A: GET pending orders
  W->>A: POST accept
  A->>D: Commit acceptance + tasks + bill lines + event
  A-->>W: Current accepted order
  D-->>A: Dispatcher reads committed event
  A-->>K: Station queue invalidation
  A-->>G: Session order invalidation
  K->>A: GET station tasks
  G->>A: GET current orders
```

Use transactional outbox: domain transaction persists durable event plus dispatch record. Dispatcher claims pending rows with lease, commits claim, publishes outside transaction, marks sent or retries with backoff and max attempts/dead-letter monitoring. A crash after send before mark can duplicate an event; client handles event ID/revision or simply refetches. “Sent” means transport publication attempted, not receipt by every browser. Socket.IO default delivery is at most once; authoritative REST snapshot on connect/reconnect/focus and periodic active-screen reconciliation mandatory. A future multi-instance architecture requires shared adapter plus worker lease coordination; not part of initial deployment.

Room memberships computed by server: staff personal, station, role-scoped restaurant channels, approved guest session or provisional submission-specific channels. Use separate redacted payloads; never broadcast entire order/bill across all users. Revoke membership on access change/close, expire and reauthorize on reconnect. REST commands remain authorized and idempotent. Track last successful refresh and connection state; avoid global refetch storm via scoped/coalesced invalidation.

## Operations, recovery and observability

Docker images built with lockfile and least-privileged runtime. Run migrations once before compatible release; rollback app with schema compatibility or forward-fix. Secrets outside image and logs. Health endpoint process only; readiness verifies critical DB dependency. Structured logs with request/actor/resource correlation (redacted), error rate, latency, socket connections, outbox age/failures, rule sweep duration. DB backups encrypted with restore drill; RPO/RTO/retention to approve. Separate seed/demo environment from live data. CI tests real PostgreSQL, builds both apps, validates contracts and migrations. No production deployment without authorization and provider validation.

## Reference checks (not dependency pins)

- PostgreSQL partial unique indexes: https://www.postgresql.org/docs/current/indexes-partial.html
- Prisma transaction isolation and conflict retries (version-specific example): https://www.prisma.io/docs/orm/v7/prisma-client/queries/transactions
- Socket.IO default delivery behavior: https://socket.io/docs/v4/delivery-guarantees/

These mechanisms were checked against public documentation; no runtime compatibility or performance tests were performed. Exact versions and hosting remain open.


## v0.2 UI integration gates

One staff app hosts role layouts and lazy route groups. Public and Guest routes must not import operations chart/kitchen bundles. All active screens show connection freshness, refetch on reconnect and scope change, and avoid layout jumps for selected records. Use bounded/coalesced invalidation; test simultaneous snapshot and event arrival. Do not clear financial form on unknown network outcome; recover by authorized read, then exact idempotent retry if appropriate. Expired socket authorization must be enforced even on long-lived connections. Provider, costs, real hardware and load measurements remain open.
