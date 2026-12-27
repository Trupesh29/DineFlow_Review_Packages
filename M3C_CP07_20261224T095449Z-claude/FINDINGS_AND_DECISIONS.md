# Findings and decisions

No P0, P1 or P2 is open.

| ID | Level | Finding | State |
|---|---|---|---|
| C07-F-01 | P2 | The text staff type when releasing a phone was stored in the event payload. Nothing sent it on, but the store is not meant for it. | Fixed for new events. **Stored ones keep it**, because history is not rewritten; they are delivered clean |
| C07-F-02 | P2 | No screen was told about a release (M3-SYNC-04). | Fixed |
| C07-F-03 | P4 | If a colleague releases the phone and another one claims while the release form is open, the form does not say so until Confirm is pressed. Nothing is released by mistake; staff are told then. | Reported. A hint would be a change to the protected form |
| C06-F-02 | P3 | Two sentences of G06 are out of date. | **Your decision**, texts below |
| C06-F-03 | P4 | `packages/contracts/src/orders/index.ts:75`: two fields of the accept request are allowed and ignored. | Keep until M3G |
| C06-F-04 | P4 | `realtime.gateway.ts:491`: a rule for `guest.promotion.ready`, which nothing sends any more. It reaches only the phone concerned. | Left; removing it is clean-up, not CP07 |
| C06-F-05 | P4 | `legacy-first-order.int.test.ts:250`: a test group still called "stays until M3C"; the gate finds it by that name. | Rename together with G06 |
| C06-F-06 | P4 | `WaiterFloorPanel.tsx:13`: "Not yet verified" for a table without a phone. With live updates colleagues see it more often. | **Your decision**; "No phone yet" would be clearer |

## G06, word for word
G06 here is the decision record on guest access, not the open gate on hosting. G03 is untouched. **I changed nothing.** Neither sentence causes a fault in the running system.

**1. Effect on G03, rule 13, last sentence**

> Old: The separate check of a first order whose answer was lost stays until M3C
>
> New: The separate check of a first order whose answer was lost stays until its retirement is reassessed in M3G

Why: you kept the check (D-C02) and moved the question to M3G. No requirement changes.

**2. Orders left from before, first sentence**

> Old: An order sent by a phone that nobody verified cannot be accepted once another phone holds the visit, or once its own access has ended.
>
> New: An order sent by a phone that nobody verified can never be accepted.

Why: since CP06 there is no way left to verify a phone, so the two conditions no longer matter. This makes G06-REQ-11 stricter and contradicts none of its rules.

**Recommendation:** approve both, in the same commit as M3C.

## Requirements
| Original | State |
|---|---|
| **M3-SYNC-04**, staff screens update when a device is released | implemented and author-verified: C7-06 to 11, 15, 16, 18, 19 |
| **M3-ACC-09**, no resurrection, no cross-visit access | already held; proven again for claims: C7-14, 22, 23, 24 |
| M3-I-SYNC-02, M3-S06, M3-I-SEC-04 (planned tests) | covered by the 16 checks and 3 browser scenarios |
| M3-PH12 (real phones) | not run; M3G |
