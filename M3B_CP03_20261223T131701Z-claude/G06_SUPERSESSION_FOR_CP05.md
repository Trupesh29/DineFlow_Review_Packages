# Exact assertion changes for CP05 (G06 adoption)

Nothing here has been changed in the repository. The older browser specs still describe staff verification of a phone and **fail on this candidate at their first guest order** until CP05 adopts these replacements. `tools/adapt-admission.mjs` writes the replaced copies; every line is listed in `evidence/g06-supersession/browser-specs.json`.

## Browser specs (m2c, m2c-ramanam, m2d, m2e, m2f, m2g harness and scenarios)

| Old | New | Why |
|---|---|---|
| Submit order | Start Ordering, then Submit order | Direct claim (first order only) |
| "Awaiting waiter verification" | "PENDING" and "Verified table access active" | The phone is admitted; the order still waits |
| Same `DF-XXXX` on phone and inbox | "Match the reference" is absent | No phone is verified any more |
| "Verify & accept" | "Accept order" | Staff confirm the food order only |

Unchanged: every price, tax, bill, payment, receipt, closure, privacy, second-browser and width assertion.

## API integration tests: 97 calls in 9 files still use the older route

They pass unedited, because that route still works for visits never claimed directly. When CP05 closes it, each needs this treatment:

| File | Calls | Coverage that must stay |
|---|---|---|
| m2c 22, m2b 18, m2e 12, m2f 11, m2d 9 | 72 | Forged/stale bootstrap, CSRF, token secrecy, one device, revocation, row counts |
| idempotency | 9 | Same key replays; stored first-order answers must still replay (M3-I-ACC-06) |
| realtime-auth-revocation | 7 | Room admission and disconnect on revoke |
| reconciliation | 6 | All three R04 checks, including the first-order one |
| r04h | 3 | Bill freeze against a late order |

## Guest component tests changed in CP03

The page no longer offers Submit order to a phone that has not started ordering, so these could not keep their old starting point. No expected outcome was removed.

| Test | Old start | New start |
|---|---|---|
| `GuestOrderRetry`: 5 first-order retries | No session | A phone still waiting for the waiter (PROVISIONAL), the only one the page still lets send a first order |
| `GuestOrderSettlement`: 6 first-order and set-up tests | No session | Same |
| `GuestOrderSettlement`: "can no longer be signed back in" | No session, order sent through the page | No session, unanswered order already on record; also asserts the identical order may still be repeated |
| `GuestCartPrivacy`: 2 tests on newly gained access | Access came from the first order | Access comes from Start Ordering |
