# C06-F-03: two fields nobody uses

**Recommendation: keep them, mark them as outdated, and remove them together with D-C02 after the cutover.**

## The fields

In the request that accepts a guest order (`packages/contracts/src/orders/index.ts:92-93`):

| Field | Form | Once meant |
|---|---|---|
| `verifyGuestCredentialId` | id, optional | The phone the waiter had looked at |
| `correlationRef` | 4 to 16 characters, optional | The short code on that phone |

## Who sends and who reads them

- **Today's staff page** sends only the version.
- **Old staff pages** that were never reloaded may send them.
- **The server** does not use them for permission, price, order or phone. An old order of an unknown phone is refused with or without them.

## Not quite ignored

They are part of the fingerprint for repeated requests (`orders.service.ts:698`). The same key, once with and once without them, is refused as "different content". That is safe: nothing is accepted twice. But it means:

- removing them from the fingerprint would change how a repeat across an update is answered;
- removing them from the request form would give old pages a technical error in place of the clear refusal, because unknown fields are not allowed.

## Options

| | Effect | Risk |
|---|---|---|
| **A. Keep; remove after the cutover, when all staff tabs were reloaded (CP12-L-01)** | Nothing now | None |
| B. Only a comment "outdated" in the contract now | Shared file changes, so both gates must run on a new commit | Small, but costs a full run for a comment |
| C. Remove now | Contract change; three test files send them on purpose | Old pages get an unclear error |

I recommend A **without** the comment now. The note belongs into the decision record of M3G.

Different things that stay untouched: the same short code inside answers and records, and the unused event C06-F-04.

## Proof in M3G (MG-40)

| # | Request | Answer |
|---|---|---|
| 1 | Without the fields | Accepted |
| 2 | With right, wrong and made-up values, ordinary order | Same result as without |
| 3 | With right values, order of an unknown phone | 409, nothing written |
| 4 | Badly formed value | 400 |
| 5 | Same key, same fields, twice | One acceptance, same answer |
| 6 | Same key, fields only once | 409, one acceptance |
