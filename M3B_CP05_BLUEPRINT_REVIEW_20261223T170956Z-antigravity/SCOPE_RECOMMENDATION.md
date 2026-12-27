# M3B CP05 — Scope Recommendation (`MUST` / `SHOULD` / `OUT OF SCOPE`)

## MUST (Requires Owner Approval)
1. Close `POST /guest/orders/initial` (`410 CLAIM_REQUIRED`, no DB access) per `D5-1`; keep `reconcile` per `D5-2`; guest page never sends first order again per `D5-3`.
2. Staff recovery text & real-screen proof for `CP03-F-01` (reject first, then POS) per `D5-4`.
3. Extend `claim-transition-preflight.mjs` (pending orders, live credentials, migrations, `one_approved_credential_per_session` index) per `D5-5` (`CP03-F-03`).
4. Migrate all 63 tests with proven assertion parity; M2 browser specs green unadapted.
5. Resolve `CP04-R-01` (menu restore in `afterAll` + seed guard) including `guest-claim` and `r04h` exposure; verify standalone and both suite orders; full API suite green without cache per `D5-6`.
6. Copy `G06` into `docs/decisions/G06_DIRECT_CLAIM.md` with disambiguation note (`D5-7`); update `DECISIONS.md` pointer & storyboard; leave `G03` untouched.
7. Add small M3B gate (`M3-G-RES-01` / `M3-G-RES-02`) per `D5-9` Option A *(explicit scope expansion)*.
8. Full M3B regression of CP01–CP04 (`D5-10`).

## SHOULD (Optional — Owner Decision)
9. Repair defective `m2e.int.test.ts:602-606` price mutation check (`D5-12`).
10. Include independent CP03 base negative control (`a30c4a6`) and QR/POS browser reruns in CP05 acceptance (`D5-11`).

## OUT OF SCOPE
- Migrations, dependencies, lockfile changes, UI redesign.
- Waiter verification / replacement / promotion routes & live staff updates (**M3C**, `D5-8`).
- Order numbering (**M3D**), visit-scoped carts (**M3E**), sign-out polish & full race suite (**M3F**).
- Full M1/M2 gates, load repeats, real phones/printed QR, response-time comparison (**M3G**).
- `G05-REQ-11` (**M4**). Push, tag, deployment, or real-DB cutover.
