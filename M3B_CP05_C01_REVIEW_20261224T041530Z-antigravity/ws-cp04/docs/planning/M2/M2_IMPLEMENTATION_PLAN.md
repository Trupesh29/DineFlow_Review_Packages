# DineFlow — M2 Implementation Plan (`M2A`–`M2H`)

**Current milestone status (22 December 2026):** M2H and consolidated M2 are independently accepted and locally frozen on `a781987bf0d9f4871066c6e7a63ba2244891cc6d`. The target dates and prospective gates below are the original planning baseline, retained for history. See the [freeze decision](../../milestones/M2H/M2H_FOUNDATION_FREEZE.md).

**Project:** DineFlow (Sixth-Semester SGP, 3-member team, submission deadline February 25, 2027)  
**Demonstration Restaurant:** Ramanam — Authentic South Indian (single active restaurant dataset across development, demonstrations, and automated verification; Saffron House retired)  
**Prerequisite:** M1 verified (`m1-foundation-verified` @ `6fea9d5e71eb1c3b348e765544a32836a7f35d9e`)

---

## 1. Phased Execution Sequence & Target Schedule

| Phase | Target Dates | Core Scope | Exit Gate |
| --- | --- | --- | --- |
| **Docs & Spec** | Dec 13–14, 2026 | Consolidate G03–G05, finalize M2 blueprint & M2A checklist | Local docs commit; owner sign-off to start M2A |
| **M2A** | Dec 15–16, 2026 | **Restaurant Domain Foundation:** Tables, QR locators, menu categories/items/variants/modifiers, station routing, `F-03` DB integrity, permissions, contracts, fixtures, admin config APIs & minimal Owner config UI | Real restaurant configuration data validated, persisted, and retrieved; `F-03` closed |
| **M2B** | Dec 17–19, 2026 | **Dining Sessions & Guest Access:** Table activation, one-active-visit invariant, QR resolution, guest bootstrap/provisional/promotion/revocation lifecycle, correlation ref, staged verification testability | Session isolation & G03 credential mechanics independently verified (without fake production orders) |
| **M2C** | Dec 20–22, 2026 | **Ordering Engine:** Public menu/cart quotation, guest order submission, staff POS atomic create-and-accept, physical verification + accept/reject workflow, immutable price snapshots, idempotency | Accepted QR & POS orders accumulate in same visit; rejected submissions create zero tasks/charges |
| **M2D** | Dec 23–25, 2026 | **Kitchen & Serving:** Station-scoped task queues, prep transitions (`QUEUED`→`PREPARING`→`READY`), waiter serving confirmation (`SERVED`), service requests (`WATER`/`NAPKINS`/`ASSISTANCE`/`BILL`), transactional outbox & Socket.IO invalidation | Accepted food progresses independently per station to actual waiter serving confirmation |
| **M2E** | Dec 23–27, 2026 *(overlap only where contracts stable)* | **Billing & Settlement:** Integer paise + 5% demo tax calculator, running bill, `begin-checkout`, immutable `BillRevision` finalization, `CASH`/`UPI_EXTERNAL`/`CARD_EXTERNAL` settlement, uniqueness, immutable `Receipt` | Combined accepted orders produce verified financial totals, settlement, and receipt |
| **M2F** | Dec 28–30, 2026 | **Exception Management & Closure:** Pre-prep waiter cancellation, post-start manager cancellation/waivers, blocked prep reporting, checkout reopen & finalized bill revision, payment uncertainty, settlement reversal, no-charge & unpaid departure, credential revocation & table cleaning | Supported G05 exceptional workflows preserve operational and financial integrity |
| **M2G** | Dec 31, 2026–Jan 1, 2027 | **End-to-End Integration:** Cross-role browser workflows (Guest, Waiter, Kitchen, Cashier, Owner), visual handoff adherence, responsive QA (`320`–`1920` px), realistic Ramanam fixtures | Complete normal visit and representative exceptional visits demonstrated without manual DB edits |
| **M2H** | Jan 2–3, 2027 | **Independent Acceptance:** Extend verification harness (`pnpm verify:m2` + retain `pnpm verify:m1` regression), full test suite, evidence package, focused Codex audit | Independent `PASS` and explicit owner approval before M3 |

---

## 2. Staged Testability Boundary (`M2B` vs. `M2C`)

To avoid creating fake production order records during `M2B`:
- `M2B` implements `POST /guest/sessions/bootstrap` and `POST /guest/sessions/replacement-request` (or a dedicated test/provisional credential initiation path) plus `POST /staff/sessions/:id/approve-guest` and `POST /guest/session/promote`, allowing full verification of `PROVISIONAL` → `APPROVED` → `REVOKED` / `EXPIRED` and single-approved-browser enforcement before `M2C` adds `POST /guest/orders`.
- When `M2C` lands, `POST /guest/orders` (first order on a table without an `APPROVED` credential) reuses the exact same `GuestCredential` creation service established in `M2B`.

---

## 3. Critical Dependencies, Risks & Scope Protections

| Risk / Dependency | Impact | Mitigation |
| --- | --- | --- |
| **M2D / M2E Overlap (Dec 23–27)** | `BillItem` creation happens in `M2C` (`accept`), while `M2E` finalizes and settles. | Lock `OrderItem` & `BillItem` schema and `@dineflow/contracts` in `M2A`/`M2C` before parallel `M2D`/`M2E` work. |
| **Transactional Outbox Early Need** | If `M2B`/`M2C` emit events before `M2D`, outbox table is needed earlier. | Include `OperationalEvent` + `EventOutbox` tables in `M2A` migration (or `M2B`) so `M2D` dispatcher plugs in cleanly. |
| **Scope Creep from Visual Atlas** | 61 boards include M3–M6 panels (Pulse, analytics, Day Close, reconciliation). | Strictly implement M2 slices only (`M2_FRONTEND_MAPPING.md`); defer M3–M6 panels explicitly. |
| **Schedule Pressure** | Target dates are tight (2–3 days per phase). | Never weaken security, DB isolation, concurrency locks, or financial integrity to meet dates; if slippage occurs, defer non-P0 UI polish to M3. |

---

## 4. Explicit Deferrals to M3–M6

- **M3:** Rich guest menu search/filtering polish, advanced modifier UX, multi-step cart conflict recovery polish.
- **M4:** Full exception-management workspace, advanced floor spatial view, request escalation/reassignment UI.
- **M5:** Restaurant Pulse rule engine, overdue alert sweeps, durable outbox operational dashboards.
- **M6:** Full financial reconciliation, sales/menu/occupancy/kitchen/service analytics reports, Day Close, partial/external refunds.
