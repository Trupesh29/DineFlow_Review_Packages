# DineFlow — Technical Requirements Document

Draft v0.2. Product authority: PRD.md and DECISIONS.md. Proposed architecture: ARCHITECTURE.md; logical schema and draft endpoints are separate. All targets require verification.

## Technology baseline

Two independently built React + TypeScript + Vite applications in pnpm workspaces; React Router, TanStack Query (server state), Zustand (unsubmitted cart), CSS tokens + selective Tailwind and accessible Radix-derived primitives. React Hook Form/Zod where justified. Recharts for operations charts, Lucide icons, CSS transitions by default. NestJS + TypeScript API, Prisma + PostgreSQL, REST/OpenAPI, Socket.IO invalidation events, DB-backed outbox and scheduler. Docker Compose for development, HTTPS reverse proxy for cloud deployment, CI via GitHub Actions as candidate. Vitest/Testing Library for UI, Nest-compatible Jest or equivalent for backend, Playwright for browser flows. Pin compatible versions and lockfile during setup; no latest-version assumptions. No Redis, Kafka, Celery, Kubernetes, ML or LLM service unless separately justified and approved.

## Domain invariants and state transitions

| Entity | States and transitions |
|---|---|
| Table | AVAILABLE → OCCUPIED on atomic open; OCCUPIED → CLEANING on close; CLEANING → AVAILABLE after staff marks clean. Deactivation only when no active visit. |
| Session | OPEN → CLOSING on checkout review; CLOSING → OPEN on authorized unpaid reopen; CLOSING → CLOSED after full settlement and departure, no unresolved obligations. CLOSED terminal. |
| Order decision | SUBMITTED → ACCEPTED / REJECTED / CANCELLED. POS can create ACCEPTED via the same acceptance transaction. Accepted order may have individual line cancellations as permitted. |
| Kitchen line | QUEUED → PREPARING → READY → SERVED; QUEUED → CANCELLED by authorized staff with reason (policy P09). Kitchen controls first two transitions, waiter controls serving. |
| Order progress | Derived: accepted with all noncancelled lines queued = ACCEPTED; any noncancelled line preparing/ready/served while some unfinished = PREPARING, with per-line counts; all remaining ready/served = READY unless all served = SERVED. All lines cancelled = CANCELLED. Do not independently mutate derived status. |
| Service request | REQUESTED → CLAIMED → IN_PROGRESS → COMPLETED; CLAIMED → COMPLETED permitted for quick actions; authorized cancellation/reassignment audited; escalation visibility is independent. |
| Bill | DRAFT → FINALIZED → SETTLED. FINALIZED → DRAFT via audited unpaid reopen/new revision only; settled immutable. VOIDED reserved for approved exception policy, not implemented by default. |
| Credential | PROVISIONAL → APPROVED → REVOKED; expires independently. At most one approved ordering credential per active visit (proposal). |
| Alert | OPEN → ACKNOWLEDGED → RESOLVED; OPEN → RESOLVED allowed if condition clears. A new occurrence may open after resolution. |

Use authoritative server timestamps; UTC storage and restaurant timezone display. All business decisions validate current state inside a transaction. Do not treat “food ready” as served or bill request as finalized. No post-settlement order additions to the same bill in initial scope.

## Authentication, authorization and privacy

- Staff: revocable opaque random credentials, only token hashes stored; strong password hashing (Argon2id candidate), secure HttpOnly cookies, TLS, SameSite policy, CSRF token/header and origin checks for mutations. Rate-limit auth, rotate session after login, revoke on account disable/logout; check permission/resource scope per action. Do not log tokens, passwords, payment details or unneeded personal data.
- Guest: permanent public QR resolves table, never embeds auth token. Inactive visit browse-only. Active visit provisional session token; approved full-session rights only after in-person staff verification (P04). One active approved ordering credential; explicit replacement revokes prior. Provisional credential can read its own submission, not other orders or bill, and cannot claim approval by asserting device ID. Block further submissions while first pending; rate-limit per table, credential and IP with safeguards for shared restaurant networks. No automatic token upgrade when another party's visit starts. Closed-session token revoked.
- Residual static QR risk: copied link can be used remotely to attempt provisional orders. Staff confirms physical party/device before accepting; no claim of presence proof. Validate this workflow with user and restaurant. Define receipt access after closure separately: proposed short-lived, read-only receipt grant scoped to that settled receipt, issued only to approved credential before closing; no live access or ability to join new visit through it. If not approved, staff provides receipt before closing.
- Guest bill includes necessary item/amount/status only. Guest-facing payloads exclude internal staff, audit or payment references. Role/restaurant/session scope checked on every endpoint and room subscription. Invalidate or disconnect sockets when access revoked; no reliance on client-side role checks.
- Images: validate file size/type, generate safe storage names, do not execute uploaded content. Secrets via environment/secret manager, not repository. Validate DTOs, use parameterized DB queries, limit request sizes, apply CSP and standard secure response headers.

## Financial integrity

One bill per session, one full confirmed settlement in initial policy. Store money in integer minor units (paise) with bounded integer quantities; use bigint/decimal arithmetic in backend, serialize minor-unit values as decimal strings in JSON. Never use floating-point to compute charges. Order item snapshot includes quoted/accepted price, modifiers and relevant policy version. At submission compute server quote; on acceptance compare current quote/availability and reject conflict rather than silently edit. On acceptance create unique bill lines for each accepted chargeable order line. Cancellation before start voids corresponding charge in same transaction; preserve history. Draft totals derive/reconcile from lines and authorized adjustments. Checkout review locks session against new orders; finalization checks no pending submissions or unserved/noncancelled lines, freezes bill revision and configured fiscal calculation. Reopen before payment only with audit. Record payment with method, exact finalized amount, evidence/confirmation as applicable and authorized actor; never infer success from selecting UPI/card. Receipt snapshot in settlement transaction; formatting is derived. Production tax, discounts, corrections, refund and retention policy remain G04/G05 gates. Demo uses explicit no-tax or test policy, not legal invoice claims. Do not log card/PIN/UPI secrets.

## Rules engine specification

Evaluate committed events and periodic DB queries; configuration has enabled flag, threshold, severity, revision. Initial thresholds below are examples, not restaurant standards. Proposed sweep every 10–30 seconds, measure actual overhead. Deterministic rules open one alert per active condition using uniqueness; update severity/evidence, resolve when false. No repeated notification on every check. Time-based rules use DB/server clock, not browser timers.

| Rule | Condition example | Action / resolution |
|---|---|---|
| ORDER_CONFIRMATION_OVERDUE | submitted >= 2 min without decision | primary waiter/shared inbox; resolve on decision |
| SERVICE_ACK_OVERDUE | requested >= 3 min, unclaimed | shared assistance; resolve on claim/cancel |
| SERVICE_COMPLETION_OVERDUE | claimed/in progress beyond configurable resolution target | manager intervention; resolve on completion/cancel |
| KITCHEN_DELAY | started and actual elapsed >= accepted preparation target | station/manager alert; resolve when ready/cancelled |
| STATION_QUEUE_HIGH | count queued+preparing > station limit | monitor workload; resolve when count <= limit |
| READY_UNSERVED | ready >= 5 min, not served | waiter reminder; resolve on served |
| BILL_UNPAID | finalized >= 10 min, unpaid | cashier follow-up; resolve on settled/reopened |

Shared tasks can be claimed atomically by authorized staff. Escalation does not automatically transfer table ownership. Config changes audited. Alert UI links to actionable resource; alerts acknowledge without changing underlying domain status. No AI/ML claims.

## Analytics definitions

All reports use real database records and date filters in restaurant business timezone; define operating-day cutoff before production. Display numerator/denominator and sample size where applicable. Empty result = no data, not fabricated trend. Cancelled/rejected data excluded from sold items; voided payments excluded if a future policy enables them.

| Metric | Definition |
|---|---|
| Collected revenue | Sum of recorded valid settlements in period, not profit |
| Settled bills | Count of fully settled bills by recorded settlement timestamp |
| Average bill | Collected amount / count settled bills, null when zero |
| Current occupancy | Occupied active/serviceable tables / all active/serviceable tables; cleaning separate |
| Historical occupancy | Occupied table-minutes intersect reporting interval / available serviceable table-minutes; requires status history/config history |
| Dining duration | closed_at − opened_at (includes time seated after paying) |
| Turnover | closed sessions / serviceable tables per defined period |
| Confirmation | accepted_at − submitted_at for accepted QR orders |
| Queue duration | started_at − queued_at |
| Preparation | ready_at − started_at |
| Serving delay | served_at − ready_at |
| Service acknowledgment | claimed_at − requested_at |
| Service resolution | completed_at − requested_at |
| Dish popularity | For fulfilled/accepted order volume, accepted noncancelled quantity by acceptance timestamp; for sold quantity, only settled nonvoided lines by settlement timestamp. Label separately; do not combine. |

Separate realtime Pulse from historical analytics. Daily briefing is a deterministic template of metrics and flagged conditions, not fabricated causal conclusions. Day Close reports unresolved obligations; never auto-settles them.

## Non-functional requirements / proposed tests

| ID | Target | Verification |
|---|---|---|
| N01 | 100 concurrent connected test clients | Declared workload, hardware, seed, duration; report errors and p95 |
| N02 | p95 operational REST latency < 500 ms under agreed normal load | Load test endpoints; separate reads/writes and exclude startup only with disclosure |
| N03 | p95 committed-change to receiving-client refresh < 2 s healthy network | Multi-client timestamp instrumented test; include outbox delay and refetch |
| N04 | Zero duplicate orders/tasks/settlements in retry and race suite | Real PostgreSQL integration/concurrency tests |
| N05 | Reconnect restores current authorized state | Drop socket, mutate, reconnect/refetch, verify; show stale indicator during outage |
| N06 | No previous-session data leakage or forbidden role mutation | Negative HTTP/socket tests, revocation tests |
| N07 | Responsive 320, 360, 390, 640, 768, 1024, 1280, 1440, 1920 px; no page overflow; WCAG 2.2 AA target | Browser checks plus manual keyboard/touch/contrast and reduced motion |
| N08 | Reproducible migrations, seed, deployment and recovery | Clean environment setup; tested backup restore before production claim |
| N09 | Observability and graceful failure | Structured logs/request IDs, health/readiness, alert/outbox lag, error counts; test unavailable DB and dropped notifications |
| N10 | No hidden mock data or fake completion | Seeded demo labeled, tests and evidence linked, audit dashboard against DB |

Online-first: preserve local unsent cart only, scoped to session. On session change, clear or explicitly discard old cart. Retry uncertain submission with same idempotency key and unchanged payload. Disable mutations when clearly offline; never claim success on client optimism for money or order acceptance. Browser notifications/sound only with consent; do not rely on sound alone.

## Verification baseline

Unit: state rules, quote/money arithmetic, alert thresholds and metric definitions. Integration: real DB constraints, roles, API error contracts, outbox rollback/retry. Race tests: simultaneous activation, acceptance, service claim, finalize vs accept, settle vs reopen, duplicate retries. E2E: guest + waiter + kitchen + cashier + owner across separate browser contexts; refresh and network interruption. Accessibility and mobile manual review. Performance and recovery test in documented environment. Record PASS/FAIL/NOT RUN/NOT APPLICABLE with actual command, exit and evidence. No security/production readiness assertion from test count alone.


## Review refinements and bounded defaults

- For P0 positive-total demo, no tax/discount unless policy approved; no zero-total settlement. Pending submissions must be rejected with reason or resolved by reopening before finalization. Any accepted unserved noncancelled line blocks finalization. Unpaid reopen creates a fresh revision when re-finalized; old revision preserved. Settlement requires matching active revision; no post-payment edits. Checkout BILL request completed when cashier begins review, not on payment.
- Cash tender/change are presentation-only until DB/API policy explicitly stores them; propose optional cash tender minor units and derived change in payments and receipt snapshot. Exact amounts only, no cash overpayment recorded as revenue. External reference policy remains G04. Do not collect card/PIN details.
- No staff schedule/on-shift count until a real shift model is approved. Do not display workload as utilization; distinguish acknowledged alerts from resolved. Historical metrics with incomplete history show unavailable rather than interpolated invented data.
- KDS timers derive elapsed from timestamps and server-clock offset; queue, preparation and ready-wait distinct; no countdown promise. Group identical order lines only if variant, modifiers and notes match; do not imply partial units. Corrections after preparation/ready remain G05, no reverse state action in P0.
- Provisional guest verification P04/P05 is blocking for full session access; do not ship a shortcut. Existing approved credential plus scanned copy never transfers rights. In-person attestation must target exact submission credential, not just table. Receipt access after closure must be approved; default provide receipt before closing. Revocation/expiry enforced for HTTP and existing socket subscriptions.
- UI roles use typed permission capabilities; server is authoritative. Empty and stale/error values must differ. UI may preserve local cart but never queue offline mutations automatically. Exact uncertain request replay requires same idempotency key and unchanged payload; changed request must first resolve original outcome. No shared user cache across session changes.
