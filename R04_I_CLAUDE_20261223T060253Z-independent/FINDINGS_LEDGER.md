# Findings ledger: R04 independent acceptance (fresh Claude session)

Candidate `fix/r04-h-correction` @ `469ebadd5271a622ea0c83f8c7517f015b1380f7`, tree `284ee972d84b48176e9d109fd016647cebba7f14`.
Severity: P1 material (blocks acceptance), P2 significant (owner decision / follow-up), P3 minor, OBS observation.
No finding below is a material defect in the R04 candidate.

## R04-I-01 (carried forward): lost committed answer + edited cart produced an extra order
- **Severity / disposition:** P1 in candidate `08d8c29`. **CLOSED: independently verified fixed in `469ebad`.**
- **Reproduction:** `tools/decisive-independent.mjs` (written by this reviewer). Real Chromium at 390x844 against the
  owned runtime; the second order's request reaches the server and commits (201), then the browser's copy is aborted;
  the cart goes from 1 to 2 Plain Dosa.
- **Expected / actual:** before the guest decides, 2 orders, 2 Dosas, 26000 paise; after "Yes, order these too",
  3 orders, 3 Dosas, 3 kitchen tasks, 39000 paise. **Actual: identical.** "Check earlier order" was pressed from the
  keyboard (focus + Enter) and caused **zero rows changed across 14 tables**. The confirmed extra produced exactly
  +1 order, +1 order line, +1 kitchen task, +1 bill line, +2 audit, +2 events, +2 outbox (submit + accept), +1
  idempotency record. No payment or receipt was created, and nothing was sent silently (3 order POSTs in total).
- **Evidence:** `evidence/decisive-independent.json`, `logs/decisive-independent.log`, `evidence/browser/independent-*.png`.

## R04I-C-01: Staff POS "not confirmed" warning can be off-screen; disabled Confirm has no local reason
- **Severity:** P3 usability (fail-safe; no integrity impact). **Disposition:** OPEN, owner decision, non-blocking.
- **Evidence:** `evidence/browser/notice-pos-unsettled-1440.png`. With the menu scrolled, the warning and the
  "Check earlier order" button render at the top of the POS page, out of view, while the sticky "Current order" panel
  still shows an enabled Confirm for the unchanged cart. That Confirm safely repeats the same key. Once the order is
  changed, Confirm is disabled (`WaiterPosPanel.tsx:534`) and nothing beside it explains why.
- **Impact:** a waiter may not notice why Confirm is disabled. There is no duplicate order or financial effect.
- **Smallest correction (if the owner wants it):** render the existing warning inside the "Current order" panel, or tie
  it to the button with `aria-describedby`. No redesign. **Retest:** pos-switch and notices probes at 768/1024/1440.

## R04I-C-02: Order display number can collide (pre-existing since M2C `1b89385`)
- **Severity:** P2 pre-existing reliability. **Not an R04 regression.** **Disposition:** OPEN, escalate as follow-up,
  outside R04 scope.
- **Evidence:** `generateOrderDisplayNumber` (`order-acceptance.service.ts:32-38`) returns `ORD-HHMMSS-<100..999>`
  using UTC time of day only, while `orders` has `@@unique([restaurantId, displayNumber])` (`schema.prisma:670`) and
  no P2002 retry in the three create paths (`orders.service.ts:354,549`, `order-acceptance.service.ts:298`). The key
  space is 86400 x 900 per restaurant and repeats every day.
- **Relevance:** the concurrent R04_K run recorded one unexplained `500` on `POST /staff/sessions/:id/pos-orders`
  inside `reconciliation.int.test.ts` (`R04_K_.../api-reconciliation-int.log`). A display-number collision is the most
  plausible cause, but the server error was not logged there, so **the cause is unconfirmed**. Two fresh full
  integration runs here passed 69/69: run 1, plus the gate's stage.
- **Impact:** at about 10,000 orders per restaurant, a collision somewhere becomes likely (birthday bound), though each
  single submission's risk is small. With R04 the client treats a 500 as "outcome unknown": it checks, gets
  NOT_COMMITTED, and the guest resends. So a collision now degrades to one extra step, with no duplicate.
- **Smallest correction:** generate the number from a per-restaurant sequence, or retry on P2002 inside the
  transaction. **Retest:** a unit test with a forced collision, plus the reconciliation integration test.

## R04I-C-03: Three reconcile routes are an undocumented API-contract addition
- **Severity:** P2 governance. **Disposition:** OWNER DECISION before any R04 freeze; non-blocking for technical
  acceptance.
- `POST /guest/orders/initial/reconcile`, `POST /guest/orders/reconcile` and
  `POST /staff/sessions/:id/pos-orders/reconcile` exist only in source (Swagger `@ApiOperation`) and in the
  implementer's package. They are absent from `docs/blueprint/v0.2/API_CONTRACTS.md` and from every repository doc.
  Authorization matches each submit route (public + bootstrap CSRF; `GuestAuth('APPROVED')`; `ORDERS_CONFIRM`).
  DTO: `{observedSessionId: uuid}` strict, key in the `Idempotency-Key` header, response
  `{outcome: COMMITTED, order} | {outcome: NOT_COMMITTED}`. The change is additive: no existing route or DTO changed.
- **Smallest correction:** the owner approves the addition, and a contract note is recorded in the R04 milestone
  docs. Blueprint v0.2 is not to be edited without approval.

## R04I-C-04: Staff POS success handler can trim another table's cart after a table switch
- **Severity:** P3 edge case. **Pre-existing and narrowed by R04.** **Disposition:** OBSERVATION, source review only,
  not browser-reproduced.
- `submitPosMutation.onSuccess` subtracts the sent lines from whatever cart is current
  (`WaiterPosPanel.tsx`, `setCart((current) => withoutSent(current, lines))`). The table selector is not disabled
  while a send is in flight. A waiter who switches table mid-send and adds the same dish could see that quantity
  reduced. Before R04 the handler cleared the whole cart (`setCart([])`). The effect is under-ordering, which is
  visible to the waiter; it never causes a duplicate.
- **Smallest correction:** ignore the success when `activeSessionId` no longer matches, or disable the selector while
  pending.

## R04I-C-05: Concurrent reviewer runtime found live at the start
- **Severity:** process. **Disposition:** RESOLVED under owner authorization (Option C, stop-only).
- The R04_K Codex runtime (container `dineflow-r04k-pg-0541`, PIDs 928/41676) was live and serving a
  non-restored build. Its ownership was verified by label, state.json, command line, parent process and listeners.
  The processes were stopped and the container was stopped, not removed. Its volume, package and backup are intact.
  Its backup was validated against three independent snapshots (176/176 SHA-256) and restored. The R04_K candidate
  build that was live before the restore is preserved under `evidence/r04k-live-dist-before-restore/`.
  Log: `logs/r04k-stop-only.log`.

## Observations (no action required for R04)
- **OBS-1 (limitation, documented by implementer, confirmed):** "I have checked with staff" re-opens ordering on the
  guest's word. Nothing is sent automatically, and this matches the mandate's "clear staff assistance, no automatic new
  order".
- **OBS-2:** a service-request create uses an unlocked idempotency lookup plus a unique-constraint/P2002 guard
  instead of the shared advisory lock. The `duplicates` browser section shows 3 concurrent requests -> 1 created.
  Exactly-once holds, but concurrent same-key callers get 409 instead of a replay.
- **OBS-3:** login rate limiting (429 `RATE_LIMITED`) was triggered by this reviewer's dense loopback sign-ins.
  This is correct product behaviour. The affected UI sections were rerun after the cooldown and passed.
- **OBS-4:** the guest page logs a 401 console error on first load (unauthenticated session probe) and on the deliberately
  aborted request. Both are expected; there were no page exceptions.
