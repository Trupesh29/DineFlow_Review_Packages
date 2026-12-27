# Decisions for the owner

| ID | Question | Recommendation | Alternative |
|---|---|---|---|
| OD-E1 | Where are unsent POS orders kept? | In the browser, per staff member and visit, shared by its tabs (local storage). Needed for "one order from two tabs" | Page memory, or session storage as M3A noted: then two tabs with the same order can still make two |
| OD-E2 | Must staff always choose the table? | Choose whenever two or more visits are open; with exactly one it is preselected and named | Always choose: three accepted M2 browser files must change |
| OD-E3 | What happens to unsent dishes of a visit that is no longer open? | Stay visible, cannot be sent, until discarded or sign-out (as accepted in M3B) | Delete when the visit closes (M3A text) |
| OD-E4 | And at sign-out? | That person's carts are removed; an expired sign-in keeps them for the same person | Keep in both cases |
| OD-E5 | Words of the notice for staff | "A note is a request to the kitchen, not an allergy guarantee. If the guest has an allergy, speak to the kitchen before you send." | Same words as for guests |
| OD-E6 | Fix the six small gaps found (PF-01 to PF-06) in M3E? | Yes: PF-01, 02, 03, 05 with carts and Confirm; 04 and 06 with fast entry | Only those needed for the seven requirements; the rest to backlog |
| OD-E7 | Checkpoints | CP12, CP13, CP14 in sequence under one authorization, then a combined independent acceptance | One authorization each |

## Next step

Antigravity reviews this blueprint independently. Suggested points to disprove first:

1. Seven requirements, not two: registry entries 23 to 28 and 31.
2. The remaining path of R04I-C-04 (A, B, A).
3. The dead end after a price change (PF-01).
4. No server, contract or schema change is needed.
5. Session storage cannot meet M3-S19.
6. The three M2 files have only one open visit when they use POS.

Then the owner decides OD-E1 to OD-E7. Until then nothing is implemented.
