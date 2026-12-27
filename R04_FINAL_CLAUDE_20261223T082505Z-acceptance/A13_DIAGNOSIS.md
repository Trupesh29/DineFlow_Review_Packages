# A13 — manager sign-out 401s: diagnosis

Candidate `469ebadd5271a622ea0c83f8c7517f015b1380f7` (tree `284ee972d84b48176e9d109fd016647cebba7f14`).
Reviewer: Claude Code, independent. No application, test, harness or config change was made.

## Disposition

**P3 — cosmetic network/console noise. No data exposure, no authorization weakness, no retry loop, no
uncaught exception, no stale UI. Does not block freeze.** Proposed for the M3 register as `R04F-A13`
(text in section 6). It is not "unable to reproduce": it was reproduced on demand and its mechanism explained.

## 1. Observation under test

Skydive (handoff environment, before LAN exposure): after a manager signed out, two requests,
`GET /api/v1/auth/me` and `GET /api/v1/billing/bills`, returned 401. No uncaught page exception was reported.

## 2. Code inspected (actual files)

| Concern | File | Relevant behaviour |
|---|---|---|
| Query client | `apps/operations/src/app/providers.tsx` | Single `new QueryClient()`, default options. The default query retry (3, first after ~1 s) applies to the billing query, but it never fires after sign-out: the query is removed and its observer unmounted about 20 ms later, so no retry was observed in the 6 s window |
| Auth provider | `apps/operations/src/features/auth/context/AuthContext.tsx` | `['auth','me']` query: 401 → returns `null` (not an error), `retry:false`. `logout()` awaits `POST /auth/logout`, then in `finally` removes every non-`auth` query and sets `['auth','me']=null`. `loginMutation` removes every non-`auth` query **before** logging in. `handleUnauthorized()` does the same cleanup |
| Route guard | `apps/operations/src/features/auth/guards/ProtectedRoute.tsx` | `user==null` → `<Navigate to="/login">`; role mismatch → `/forbidden` |
| Workspace shell | `apps/operations/src/layouts/WorkspaceShellFrame.tsx` | Sign-out button → `logout()`; workspace probe 401 → `handleUnauthorized()` |
| Manager/owner workspace | `apps/operations/src/workspaces/owner/OwnerWorkspace.tsx` | Billing tab mounts `CashierBillingFeature`; realtime enabled only while the billing tab is active |
| Billing hook | `apps/operations/src/features/cashier-billing/CashierBillingFeature.tsx:78-82` | `['billing','bills']` query; `refetchInterval` 15 s only when the socket is disconnected |
| Socket invalidation | `apps/operations/src/lib/realtime.ts` | On `staff.revoked`: invalidates `['auth','me']` and **removes** `kitchen`/`service`/`staff`/`billing` queries. Cleanup disconnects the socket on unmount |
| Server logout | `apps/api/src/modules/auth/auth.service.ts:222-226` | Marks the staff session revoked, then `realtimeRevocation.revokeStaffSession()` emits `staff.revoked` to that session's sockets |

## 3. Reproduction (owned disposable loopback runtime, real Chromium)

Runtime: container `dineflow-r04f-pg-0825` (label `dineflow.r04final.run=20261223T082505Z-r04final`), DB
`dineflow_verify_r04f_0825`, non-superuser role `dineflow_r04f_rt`, API 127.0.0.1:3078, web 127.0.0.1:8128,
Ramanam seed. Removed afterwards by its own `down` (`cleanupOk:true`, no residue). Probe:
`tools/a13-probe.mjs` and `tools/a13-deeplink.mjs`; results `evidence/a13-probe.json` and `evidence/a13-deeplink.json`.

**Normal manager sign-out from the billing view (S1), ms from page open:**

| t (ms) | Event |
|---|---|
| 83 | `GET /auth/me` 401 on `/login`: **expected bootstrap probe** (unauthenticated) |
| 3011 | Sign-out click → `POST /auth/logout` starts |
| 3029 | Socket frame `staff.revoked` received (server revoked the session and notified sockets) |
| 3029 | `GET /auth/me` starts → 401 (end 3048) |
| 3030 | `GET /billing/bills` starts → 401 (end 3050) |
| 3036 | `POST /auth/logout` → 204 |
| after | `/login` rendered; no further API traffic over a 6 s observation window |

Both post-click 401s begin **6–7 ms before** the logout response arrives, and within 1 ms of the
`staff.revoked` frame. Run 1 showed the identical shape (`vsLogoutEnd` −7 / −5 ms).

## 4. Classification of each 401

1. **Expected bootstrap 401:** `GET /auth/me` on first load of `/login`. By design: the provider maps 401 to "no user".
2. **In-flight request completing after logout:** demonstrated separately in S2. A billing GET answered **200 by the
   server while the session was valid** was held by the probe and delivered after sign-out (logout end 585 ms,
   delivery 590 ms). It did not render: the login page showed no bill amounts, and the queries had been removed.
3. **Genuinely new protected request: this is A13.** The `staff.revoked` handler in `realtime.ts` runs while the
   billing view is still mounted (the client is still awaiting the logout response). It invalidates
   `['auth','me']` (one new `/auth/me` → 401, which the provider turns into `null`) and removes the `billing`
   queries. The still-mounted `CashierBillingFeature` observer immediately recreates `['billing','bills']` and
   fetches it once (→ 401). The `logout()` `finally` then removes the queries, the guard navigates to `/login`,
   and the observer unmounts. The cause is inferred from code plus the 1 ms timing correlation; it was not
   stack-traced.

The Skydive API log (`R04_HANDOFF_ENV…/runtime/api.log`, 17 logouts) shows the same shape for every role:
each `POST /auth/logout` 204 is followed by one 401 per active protected query (waiter: staff/orders,
service/ready-items, service/requests, staff/floor; manager: auth/me, billing/bills). None is followed by a
2xx protected read or by a repeating series.

## 5. Safety properties checked (all PASS in run 2)

| Check | Result |
|---|---|
| Manager sees billing data before sign-out (marker `136.50` from the fixture bill) | PASS |
| Logout POST 204 | PASS |
| After sign-out: no bill data in the DOM | PASS |
| No protected 2xx for any request started after logout completed | PASS (0) |
| No retry loop: no protected request starts >1 s after reaching `/login` | PASS (0) |
| Post-click 401s bounded (≤ 4) and classified | PASS (2) |
| No uncaught page exception (console shows only the three 401 resource lines) | PASS |
| Browser Back after sign-out: no private data, no protected 2xx | PASS |
| Delayed 200 billing response delivered after sign-out does not reappear | PASS |
| Kitchen account in the same tab after manager sign-out: no bill data, no billing read | PASS |
| Kitchen deep-link to `/ops/owner` → `/ops/forbidden` | PASS |
| Cashier in the same tab: nothing stale shown while its own billing read is held; fresh data afterwards | PASS |
| Deep link `/ops/owner` after sign-out → `/login`, only the bootstrap `/auth/me` 401 | PASS |
| Old manager cookie replayed after logout: `/billing/bills` 401, `/auth/me` 401 (server-side) | PASS |

**Run history (both runs preserved):**
- **Run 1** (`evidence/a13-probe-run1-failed-probe-defect.json`, `logs/a13-probe-run1.log`): one FAIL, caused by the
  probe. Two billing requests were held, and the probe recorded the status of the last one (401) rather than the
  first (200). The assertion was corrected to record both, and the bill markers were broadened; no product
  expectation was weakened.
- **Run 2:**
  - The "fixture" step FAILED because T1 was still occupied by run 1's visit (session create refused). The run 1
    bill (₹136.50) served as the marker.
  - Every scenario check passed. The run exited 1 only because of that fixture step.

## 6. Proposed M3 register entry (not written to the repo)

> **R04F-A13 (P3).** On staff sign-out, the `staff.revoked` socket handler (`apps/operations/src/lib/realtime.ts`)
> removes queries while workspace views are still mounted. Each mounted protected query refetches once and gets a
> 401 (two for the manager on billing; up to four for the waiter). There is no data exposure, retry loop or user-visible
> effect; the noise is in the console and network log. **Correction direction:** on a self-initiated logout,
> disable or cancel protected queries before the logout POST (for example `queryClient.cancelQueries` plus an
> "ending" flag checked by `enabled`, or ignore `staff.revoked` for the session the client is itself ending).
> **Acceptance:** a real-browser sign-out from each workspace issues zero protected requests after the logout POST
> starts, other than the bootstrap `/auth/me` on `/login`. All §5 checks still pass.

## 7. Evidence limits

- **Browser and network coverage:**
  - Probes ran in Playwright Chromium on desktop, over loopback HTTP.
  - The original Skydive observation was not re-run on LAN HTTPS or on the phone. The mechanism is transport-independent.
- **Roles and views covered:**
  - Manager, from the billing tab.
  - Kitchen and cashier, as follow-on accounts.
  - Waiter and kitchen sign-out noise is evidenced only from the Skydive API log.
- **Not tested:** a token-expiry (non-voluntary) 401 path. That path is `handleUnauthorized`, which is not A13.
