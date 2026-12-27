# CP03 traceability

`int` = `apps/api/src/modules/sessions/tests/guest-claim.int.test.ts`; `ui` = `apps/guest/src/lib/startOrdering.test.tsx`; `e2e` = `tests/e2e/m3b/guest-claim.spec.ts`; `pre` = preflight test and `evidence/preflight-real-database.json`.

| ID | Shown by |
|---|---|
| M3-S03 one winner | int: both orders behind a row lock, ten at once; e2e `@race` |
| M3-S04 claim against closing | int: both orders behind a row lock, socket refused after closing; e2e `@turnover` |
| M3-T01 tabs and lost answers | ui: pending claim, reload, lock wait and its limit; e2e `@tabs` `@nolocks` `@lost` |
| M3-I-ACC-01 index backstop | int: direct insert refused; hidden concurrent row becomes a plain 409 |
| M3-I-ACC-02 same browser repeats | int: same credential, window not extended, refused after 5 minutes |
| M3-I-ACC-03 only the shown, open visit | int: CLOSING, closed, before opening, next party |
| M3-I-ACC-04 forged requests | int: no, unknown, foreign, expired and revoked bootstrap; CSRF; origin; five malformed bodies |
| M3-I-ACC-05 no promotion by claiming | int |
| M3-I-ACC-06 older route | int, **partly**: claimed visits only (report, decision 1) |
| M3-I-ACC-07 expired holder | int: before and after the expiry is noticed; e2e `@expired`. Release screen is CP04 |
| M3-I-ACC-11 limits | int: 10 per table, 40 per address, separate tables, reset, forged and trusted forwarded address |
| M3-E-ACC-10 other phone browses only | int: five private routes, ordering, socket; e2e `@claim` |
| M3-I-MIG-04 preflight | pre |
| R04 first-order checks | int: stored answer and both check results after a claim; ui: three cases; e2e `@r04` |
| No claim on scan | int, ui, e2e `@claim` |
| Staff confirmation, POS, money | int (33600 paise bill); e2e `@claim`; T1 to T8 |

**Negative controls:** `int` "notices the changes these checks rely on noticing" plants a duplicate credential, a changed token, a revoked bootstrap, a leaked token in event and audit data and a missing outbox row, and requires each to be seen. Refusals compare 17 tables in full; only the eight dispatcher columns of the outbox are left out.
