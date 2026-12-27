# Owner decision register

**None is approved.** Frozen decisions (D-02 to D-18, D-A to D-H, CP04's three author choices) are not reopened, except where D5-1 and D5-7 show that approved texts contradict each other.

## D5-1. What does the retired route answer?

| Option | For | Against |
|---|---|---|
| **A. `410` with code `CLAIM_REQUIRED`, no database access (recommended)** | An old open page shows "reload and press Start Ordering". Allowed by your CP03 and CP04 records. Nothing can be created by any input | Stored answers no longer replay. The check route covers that need |
| B. Remove it: `404` | Least code | An old page shows "Cannot POST …" |
| C. `409`, stored answers replay | The literal M3-I-ACC-06 and G06 text | Keeps the old code and database path alive; not what CP03 and CP04 require |

**Accept when:** C5-LEG-01 to 03. **Effect:** supersedes the replay half of M3-I-ACC-06 and G06's row for G03 rule 13.

## D5-2. Keep the question "what became of my first order"?

**Recommended: yes, until M3C.** `POST /guest/orders/initial/reconcile` creates no order and no access; R04 depends on it. Removing it now would leave an old phone with an unanswerable doubt. **Accept when:** C5-LEG-04.

## D5-3. The guest page and old first orders

**Recommended:** it never sends one again, but still checks one it has on record. The frozen plan says the same ("first-order records can still be settled"). Alternative: delete all first-order code; simpler, but an old record would stay on the phone unexplained. **Accept when:** C5-LEG-05, 06, C5-MIG-03.

## D5-4. A waiting order from a phone nobody verified

| Option | For | Against |
|---|---|---|
| **A. Still refused; staff reject it, then enter it in POS (recommended)** | Keeps CP04 check 06 and D-B. Reject comes first, so it cannot be cooked twice. After cutover none can exist | Staff type the order again |
| B. Staff may accept it like any other | Fits G06: "Staff still confirm every guest order" | Overturns D-B and CP04 check 06, for orders that can no longer be made |
| C. Cancel them automatically | No work for staff | A silent cancellation, which you excluded |

**Accept when:** C5-PEND-01 to 06.

## D5-5. Cutover check

**Recommended:** extend the existing read-only check. Also refuse if any order still waits, any guest credential is still live, a migration is missing, failed or altered, or the one-phone index is missing (CP03-F-03). Alternative: a written runbook step with `prisma migrate status`; less code, easier to forget. Running it on a real database needs your separate authorization. **Accept when:** C5-PRE-01 to 04.

## D5-6. Test isolation (CP04-R-01)

**Recommended:** restore the menu rows in guaranteed cleanup, plus a guard that stops a money test when the menu differs from the seed. Fixed totals stay fixed. Other options are compared in `CP04_R01_CORRECTION_PLAN.md`. **Accept when:** C5-R01-01 to 07.

## D5-7. G06 in the repository

Three points:
1. **Text.** Approve the draft with two changes: status "approved", and the row for G03 rule 13 following D5-1.
2. **Name.** `DECISIONS.md` already has an open gate G06 (hosting and versions). **Recommended:** keep `docs/decisions/G06_DIRECT_CLAIM.md`, as D-10 froze it, and add one line there that separates the *decision record* G06 from the *open gate* G06. Alternative: another number; clearer, but every M3 record says G06.
3. **Place.** Beside G03, with a pointer in `DECISIONS.md`. G03 is not edited.

**Accept when:** C5-G06-01 to 04.

## D5-8. Waiter verification, replacement request and promotion

These old steps remain reachable by hand-made requests. A replacement request makes an unverified phone, which **cannot order** and gets access only if staff approve it.

**Recommended: leave them for M3C**, as the frozen API plan says. Alternative: close them now; one admission path sooner, but it widens CP05 and changes M2 tests twice. **Accept when:** C5-LEG-03 lists them as the only staff-approved exceptions.

## D5-9. The missing M3 gate (`M3-RES-02`, P1, mandatory for M3B)

| Option | For | Against |
|---|---|---|
| **A. Small now (recommended):** a registry of the M3B tests and one command that runs them and fails on missing, skipped, stale or failed ones | Meets the frozen requirement; also protects CP05's test migration | New verification code to review. **Scope beyond the CP04 handoff's three obligations** |
| B. Build it in M3C | CP05 smaller | You must supersede a mandatory P1 requirement in writing |
| C. The full controller with all profiles | Complete | Much larger; later milestones are not there yet |

**Accept when:** C5-GATE-01 and 02.

## D5-10. Regression scope before the M3B freeze

**Recommended:** all 55 checks of the matrix. The authority gives no repeat count for M3B; its "at least 20" is for RAM-UPG-F01 in M3G. **My proposals:** 20 for the race checks and the two-tab scenario, as in CP03 and CP04; the full API suite twice, in opposite orders. Full M1 and M2 gates stay in M3G.

## D5-11. Two open independent checks

**Recommended:** the CP05 acceptance also does the CP03 base check (`a30c4a6`) and the QR and POS browser runs that were NOT_RUN for CP04. Real phones and printed codes stay for M3G and before any demonstration. The response-time comparison has no frozen place: do it in M3G. **Accept when:** C5-IND-01, 02.

## D5-12. An M2 check that checks nothing

`m2e.int.test.ts:602-606` changes a price after a bill is final, to prove the bill does not move. The request lacks a required field and its answer is not looked at, so **the price never changes**. **Recommended:** repair it with the test isolation work (SHOULD). Alternative: record it for M3F.

## Not asked

Database changes: none needed. If implementation proves otherwise, it stops and asks.

**To approve everything as recommended,** say "all recommended". Implementation still needs its own authorization.
