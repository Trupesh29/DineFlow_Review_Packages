# CP03 source audit (HEAD a30c4a6, before any change)

Paths are under `apps/` unless stated. Line numbers are those of HEAD.

## How a guest was admitted

| Step | Where | What it did |
|---|---|---|
| Read the table | `api/src/modules/sessions/sessions.service.ts:470-517` | Public. `requiresReplacement` was true only for an **unexpired** APPROVED credential |
| Bootstrap | same file `613-658`, checks at `101-137` | 30 minutes, HttpOnly `df_guest_bootstrap` + readable `df_guest_csrf` (sha-256 stored). Errors: BOOTSTRAP_REQUIRED / BOOTSTRAP_EXPIRED 401, STALE_VISIT_CONTEXT 409, CSRF_INVALID 403 |
| First order | `api/src/modules/orders/orders.service.ts:229-463` + `issueProvisionalInTx` (`sessions.service.ts:664-767`) | Creates a PROVISIONAL credential (15 min) with the order |
| Staff verify | `authorizeGuestApprovalInTx` `881-1003` | Allows promotion for 5 minutes |
| Promote | `1021-1138` | APPROVED for 8 hours |
| Recover | `1140-1238` | 5-minute window, bootstrap bound |
| Close | `1305+` | Table row, then visit row, then bill; revokes every credential and linked bootstrap |

- **Cookies** (`sessions.controller.ts:57-75`): HttpOnly session, readable CSRF, SameSite=Lax, `Secure` in production, `no-store`. Reused unchanged.
- **Guards** (`auth.guards.ts`): Origin checked on every changing request (113-122); expired credentials are marked EXPIRED when read (256-265); private guest routes are denied by default.
- **Realtime**: no valid guest cookie, no socket. APPROVED joins the visit room; PROVISIONAL only its own. Not changed.
- **Index**: `one_approved_credential_per_session` = unique `guest_credentials(session_id) WHERE status = 'APPROVED'`. Verified by a direct insert in the new tests. No migration.
- **Rate limits**: one in-memory limiter, 40 a minute per address, shared by bootstrap, first order, replacement and recovery. No per-table limit. `req.ip` follows Express `trust proxy` (`main.ts`, `TRUST_PROXY`).
- **Lock order**: idempotency advisory lock → table → visit → credential/order → menu → bill. The claim takes only the visit row, so it cannot form a cycle.

## Missing feature or existing bug

| Finding | Kind |
|---|---|
| `POST /guest/sessions/claim` did not exist: 26 of 28 new checks fail on the original code | Missing feature (`evidence/int-original.log`) |
| The two that passed there: no claim on scan; QR rotation refused during a visit | Already correct, kept as regressions |
| F-NEW-02: "Request device replacement" gave the guest a reference that no staff screen shows | Existing dead end. CP03 removes the button and says "ask your waiter"; the staff side is CP04 |
| An expired, unreleased device did not block a new first order | Existing gap against the frozen rule; closed for claims and for the older route |

## CP03 and deferred IDs

| In CP03 | Deferred |
|---|---|
| M3-S03, M3-S04, M3-T01, M3-I-ACC-01 to 05, M3-I-ACC-11, M3-E-ACC-10, M3-I-MIG-04 | CP04: M3-ACC-08, M3-ACC-09, M3-S05, M3-T03, M3-I-SYNC-03, F-NEW-03, F-NEW-07 |
| M3-I-ACC-06: only for visits already claimed (see report, decision 1) | CP05: rest of M3-I-ACC-06, G06 adoption in M1/M2 gates |
| M3-I-ACC-07: the blocking half | CP04: the release screen half |
| M3-ACC-01 to 05, M3-SEC-02, M3-SEC-04, M3-MIG-03 | M3C: full realtime lifecycle |
