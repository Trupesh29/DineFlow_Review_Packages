# Findings and decisions

No P0 or P1. Nothing open at P2.

| ID | Level | Finding | State |
|---|---|---|---|
| C06-F-01 | P2 | **A fifth way into the old approval.** `POST /staff/orders/:id/accept` verified the phone of an old order and accepted it. The frozen version accepted three of four such cases with 200, also after another phone had claimed the table and been released. Neither the blueprint nor the source inventory listed it as a route to close. | Fixed. Refused with `409 GUEST_CREDENTIAL_INVALID`, nothing written; rejecting, expiry and POS work as before |
| C06-F-02 | P3 | **The decision record G06 no longer matches.** Rule 13 says the check of an unanswered first order "stays until M3C"; you moved that to M3G. "Orders left from before" says such an order cannot be accepted once another phone holds the visit or its own access ended; now it can never be accepted. | **Your decision.** The text is owner-approved, so I did not edit it. Wording below |
| C06-F-03 | P4 | `verifyGuestCredentialId` and `correlationRef` are still allowed in the accept request, and ignored. Staff pages loaded earlier send them; refusing them would replace a clear answer with a validation error. | Kept on purpose; can go in M3G |
| C06-F-04 | P4 | The gateway still has a rule for `guest.promotion.ready`, which nothing sends any more. | Left for CP07, which owns that file |
| C06-F-05 | P4 | A test group is still called "the recovery check that stays until M3C". The M3B gate looks it up by that name. | Left |
| C06-F-06 | P4 | The floor plan still says "Not yet verified" for a table without a phone. The words were accepted with CP04, three tests rely on them, and the label sits beside the release form. "No phone yet" would be clearer. | **Your decision**; not changed |

## Contract as built
| Route | Answer to a valid request |
|---|---|
| `POST /guest/sessions/replacement-request` | `410 CLAIM_REQUIRED` |
| `POST /guest/session/promote` | `410 CLAIM_REQUIRED` |
| `POST /staff/sessions/:id/approve-guest` | `410 GUEST_VERIFICATION_RETIRED` |
| `POST /staff/sessions/:id/replace-guest` | `410 GUEST_VERIFICATION_RETIRED` |

Guest routes use the code guests already know from the retired first-order route, because the next step is the same: Start Ordering. Staff need to do something else, so they get a code of their own.

**In front of the 410, unchanged:** origin, sign-in, role, token, request body and, for `replacement-request`, the limit per address (in memory).
**No longer checked on `replacement-request`:** the browser's bootstrap cookie and its token. Those checks were inside the retired service and need the database. The route has no effect left to protect.

## Suggested wording for G06, if you agree
- Rule 13: "The separate check of a first order whose answer was lost stays until its retirement is reassessed in M3G."
- Orders left from before: "An order sent by a phone that nobody verified can never be accepted."

## Original requirements
CP06 closes no original M3 requirement by itself. It removes the old way in, which strengthens **M3-ACC-08** (old credentials are never promoted) and keeps **M3-ACC-01, 02, 04, 06, 07** true. The two requirements the registry assigns to M3C, **M3-SYNC-04** and **M3-ACC-09**, are CP07 work and stay open. All 31 M3B gate requirements were run again on this candidate.

The review's rows C01 to C11 map to C06-02 to C06-16. Its proposals to retire reconciliation (C05) and to commit after each checkpoint are overruled by your decisions D-C02 and D-C10.
