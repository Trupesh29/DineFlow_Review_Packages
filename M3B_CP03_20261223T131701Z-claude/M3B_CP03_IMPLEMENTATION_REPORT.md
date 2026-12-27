# M3B CP03: direct guest "Start Ordering"

**Verdict: M3B CP03 IMPLEMENTATION PASS — READY FOR INDEPENDENT DIRECT GUEST ACCESS REVIEW**

Uncommitted on `Trupesh2`, base `a30c4a650020d1c03db7f77d5741faa18b54f2ea`. Nothing staged, pushed or tagged. No migration, no new dependency. CP04 not started. **Not deployable on its own.**

## What changed for people

- A guest scans the code and can read the menu. Nothing is claimed by scanning.
- They press **Start Ordering**. The first phone to do so becomes the table's one ordering phone, with no waiter approval of the phone.
- Staff still confirm every guest food order before the kitchen sees it. Staff POS is unaffected.
- Any other phone keeps the menu only and is told to ask the waiter. The old button that led nowhere (F-NEW-02) is gone.

## How it works

`POST /api/v1/guest/sessions/claim`, body `{ qrId, observedSessionId }` (strict), bootstrap cookie plus `X-CSRF-Token`.

| Result | Answer |
|---|---|
| Claimed, or repeated by the same browser | 200 `{ status, expiresAt, sessionStatus, observedSessionId, csrfToken }`, HttpOnly cookie, `no-store` |
| No, expired or revoked bootstrap | 401 `BOOTSTRAP_REQUIRED` / `BOOTSTRAP_EXPIRED` |
| Wrong token / foreign origin | 403 `CSRF_INVALID` / `UNTRUSTED_ORIGIN` |
| Unknown or disabled code | 404 `INVALID_QR` |
| Another visit / not open | 409 `STALE_VISIT_CONTEXT` / `SESSION_NOT_OPEN` |
| Someone else holds the table | 409 `TABLE_ALREADY_CLAIMED` (never says who, or whether it expired) |
| Too many attempts | 429 `RATE_LIMITED` with `retryAfterSeconds` |

One transaction: lock the visit row, read bootstrap, visit and holder again, then insert credential + audit `guest.device.claimed` + event `guest.approved`. The existing partial unique index is the backstop. A refusal writes nothing and sets no cookie.

An expired phone keeps its place until staff release it. This holds for the same phone too.

## Decisions I made that the work order does not spell out

Please confirm or reject these in review.

1. **The older first-order route stays open for visits nobody has claimed directly.** 97 calls in 9 existing test files need it and CP05 owns their replacement. It is closed (409 `CLAIM_REQUIRED`) for any visit that was ever claimed or has an expired holder. The guest page no longer offers it to new phones, but a hand-made API call can still use it, and that path still needs a waiter's verification. **It must be closed before release.**
2. **A browser that shows its live credential counts as the same browser**, even when another tab replaced its bootstrap. It keeps its token and expiry and gets a new CSRF value. Without this, two tabs in a browser without Web Locks could lock a guest out.
3. **The table limit is not charged to the browser that already owns the visit's credential**, so strangers cannot use up its recovery. The address limit still applies.
4. **The claim limits are separate from the existing guest limit** and configurable: `GUEST_CLAIMS_PER_MINUTE_PER_IP=40`, `GUEST_CLAIMS_PER_MINUTE_PER_TABLE=10`. Like the existing limits they live in one process's memory.
5. **After losing access the page clears everything first, then asks the server once more.**
6. **The rate-limit message now names the seconds to wait.** It applies to the older guest routes too.
7. **One line changed in CP02's QR integration test** (see below). No assertion changed.

## Problems found while testing, and what was done

| Problem | Cause | Outcome |
|---|---|---|
| Two tabs without Web Locks: one tab signed itself out (3 variants, about 1 run in 5 at first) | A tab read private data with a token the other tab had just replaced | Three fixes, each with a test that failed first. Then 28 of 30 repeats passed; the other 2 passed both sign-in checks and hit the 30 s test limit with three lanes running |
| Lock barrier in the new tests, and the same one in CP02's QR test, could wait forever | Inside a transaction `pg_stat_activity` does not show connections opened later. Proven in `evidence/barrier-blind-spot.json` | Fixed in both |
| Service failed to build without `DATABASE_URL` in an existing unit test | My constructor validated the whole environment | Fixed; startup still validates everything |
| Several time-outs | CPU at 100% (virus scanner, IDE and my own parallel runs) | Rerun with less running at once. No time limit was raised. All failed logs are in `evidence/failed` and `evidence/superseded` |

## Verification

| Check | Result | Status |
|---|---|---|
| New claim tests on the original code | 26 of 28 fail: the route did not exist | Fresh, intended |
| API integration, whole suite | 113 of 113 (85 earlier + 28 new) | Fresh |
| API unit | 58 of 58 (51 + 7) | Fresh |
| Guest components | 90 of 90 (69 + 21) | Fresh |
| Operations components | 41 of 41 | Fresh |
| Harness / development config / preflight | 109 / 7 / 5, none failed | Fresh |
| Lint, types, builds | Pass. After the last guest-only edit: guest lint, types and build again | Fresh |
| Claim browser scenarios, final build | 9 of 9, including 320, 390 and 768 px | Fresh |
| CP02 QR scenarios, final build | 7 of 7 | Fresh |
| Financial scenarios T1 to T8, admission step adapted | 8 of 8; every payment, receipt, exception and adjustment equals the CP02 record; no page error, no HTTP 5xx | Fresh |
| m2c, m2c-ramanam, m2d, m2e, m2f specs, admission step adapted | 8 of 8 tests | Fresh |
| m2b spec, unedited | Pass | Fresh |
| CP01 POS safety (9), m2a spec (2) | Pass | Reused from earlier the same day: only the guest page and the reading of two settings changed since, and neither suite uses them |
| Preflight on a real database | 10 of 10 states | Fresh |
| m2c spec, **unedited** | Fails at "Submit order" | Expected until CP05 |
| Full M1 and M2 gates, real phones, printed codes, 20+ load repeats (RAM-UPG-F01, M3G) | **NOT RUN** | |

Protected data: 95 tables, 12 historical databases, catalogs, 10 migrations and 120 evidence files are unchanged. All my containers, volumes, networks and databases are removed.

## Deployment limits

- **M1/M2 browser gates will fail on this candidate** until CP05 adopts `G06_SUPERSESSION_FOR_CP05.md`.
- Order of work for the switch: stop every API process, run `scripts/verification/m3/claim-transition-preflight.mjs`, deploy only on exit code 0. It refuses while any visit is open or in checkout, while anything else is connected, and on every error or time-out. It cannot stop someone from starting the old application afterwards; that is the operator's part of the contract.
- **Until CP04**, staff have an API to release a phone but no screen for it. A guest whose phone dies needs that.
- If an old-style first order is waiting and another phone then claims the table, staff cannot verify that old phone (`APPROVED_CREDENTIAL_EXISTS`). They can reject the order and enter it in POS. Only reachable through the older route in decision 1; belongs with F-NEW-03 in CP04.
- **Accepted risk:** anyone with a copy or photo of the table code can claim an open visit first. The claim does not prove presence. Staff confirmation of each order is the safeguard.
- Behind a proxy, `TRUST_PROXY` must name it, or all guests share one address and the limit of 40.
- When two tabs of a browser without Web Locks start at the same instant, an unsent cart may be cleared. No order is lost or repeated.

Still deferred: R04I-C-04 (M3E), label readability and disabled-button look (P3).
