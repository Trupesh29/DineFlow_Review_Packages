# CP04 scope proposal

**UNAPPROVED. This is not a freeze. It takes effect only by an explicit owner decision.**

## MUST (required by frozen decisions)

| # | Item | Source |
|---|---|---|
| 1 | Release control with reason and list of waiting orders, for Waiter, Manager and Owner | D-02, G06-REQ-07 |
| 2 | Floor shows an expired, unreleased phone as such | D-03 |
| 3 | Accept or reject a waiting order after release or expiry of an approved phone | D-04, F-NEW-03 |
| 4 | Atomic guard on acceptance: state, version, deadline; nothing written on refusal | F-NEW-07 |
| 5 | Expiry announces only orders it really expired | F-NEW-07, zero outbox side effects |
| 6 | Tests M3-I-ACC-07 (staff half), 08, 09, M3-S05, M3-T03, M3-I-SYNC-03 | FZ, M3A registry |
| 7 | Both findings shown failing before the change | FZ: "runtime reproduction pending" |

## SHOULD (each needs your yes)

| # | Item | Decision |
|---|---|---|
| 8 | Same guard for reject and withdraw | D-E |
| 9 | Fixed word instead of the staff reason on the guest socket | D-F |
| 10 | CP03-F-02 limiter correction | D-G |
| 11 | Checkout warning in the release form | D-A |

## OUT OF SCOPE

- Old first-order route, its callers and CP03-F-01: **CP05**
- G06 record in the repository and older test replacements: **CP05**
- Live staff screen updates on release, full release dialog, "phone released" label in the inbox, old replacement routes: **M3C**
- Order numbering: **M3D**. Visit carts: **M3E**. Full race suite (M3-S10), sign-out polish: **M3F**
- Load repeats and full M1/M2 gates: **M3G**
- Any migration, dependency, redesign, guest-app change, push, tag or deployment

## Conditions

1. Base commit `397f6091f7710143020a668afdac48d2c8800f4c`; work stays uncommitted for review.
2. No assertion is weakened. An existing assertion that contradicts D-04 is listed with its replacement.
3. CP03 behaviour is unchanged except where listed.
4. **CP04 is not a release candidate.**

## To approve

State: scope approved, answers to D-A to D-H (or "all recommended"), and separately whether implementation may start.
