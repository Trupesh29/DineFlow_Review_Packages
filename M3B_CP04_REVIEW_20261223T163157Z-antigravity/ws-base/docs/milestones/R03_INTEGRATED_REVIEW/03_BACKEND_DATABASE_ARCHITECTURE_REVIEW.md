# Backend, Database and Architecture Review

> **Continuation update.** Persistent Ramanam is now confirmed at seven committed migrations after the owner-approved backed-up M2D migration. Its identity is `ramanam | Ramanam`; `orders`, `dining_sessions`, and `service_requests` counts remain zero. The earlier “no schema/data change” statement below describes the preliminary snapshot only.

- Source is a NestJS modular monolith with domains for auth, health, kitchen, menu, operations, orders, outbox, restaurant, service and sessions; Prisma/PostgreSQL data model; contracts and API client packages; separate React guest and operations applications. The M1A spike is under `engineering/spikes/m1a/`, not part of workspace applications.
- The code preserves relational sessions, orders, kitchen tasks, service requests and bills with transaction/outbox boundaries. M2D independent tests exercise financial state invariance and service/BILL transitions. Fresh browser DB proof: 3 orders, 4 tasks served, 4 bill items, one DRAFT Bill, one CLOSING session, ₹745.50 total.
- Runtime readiness defect R03-F001 is confirmed: both persistent local databases lag the current migration set, while no app service is running. No schema or data change was made.
- Cash settlement, immutable receipt/revision path and exception workflows remain future approved scope; their absence is not a current M0–M2D defect. No evidence supports replacing the monolith, adding Redis/Kafka, or changing the database.
- Current docs are not fully synchronized: root README lists M2A–M2C as completed and docs README has old M2B “active implementation” text, while current M2D freeze/tag establishes later completion. Historical records should remain intact; current navigation needs a concise status update.
- Evidence confidence: architecture/domain map = SOURCE INSPECTION; money invariant = DATABASE INSPECTION and BROWSER EXECUTION on disposable DB; persistent DB status = DATABASE INSPECTION.

The continuation's browser/database proof is detailed in [10_CONTINUATION_RESULTS.md](10_CONTINUATION_RESULTS.md). The narrow sessions-controller and outbox-dispatcher source review did not establish a new material architecture defect; it did not complete a full import graph, service responsibility, lock-order, query-bounds, or future billing/exception coupling review. No architecture-wide acceptance claim is made.
