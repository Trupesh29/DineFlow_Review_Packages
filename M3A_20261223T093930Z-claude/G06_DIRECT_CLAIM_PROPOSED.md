# G06: direct guest claim (PROPOSED TEXT)

**Status:** approved in principle by the owner on 2026-12-23 (D-10). This draft lives outside the repository. It becomes `docs/decisions/G06_DIRECT_CLAIM.md` only when M3B is authorized.

**G03 is not edited.** It stays as the record of the earlier policy.

## Decision

A guest may browse without access. Pressing **Start Ordering** claims the table's open visit for that one browser, without a waiter checking the phone. **Staff still confirm every guest order before the kitchen sees it.**

## Rules

| ID | Rule |
|---|---|
| G06-REQ-01 | Scanning a QR never claims anything. Only the explicit action does |
| G06-REQ-02 | At most one browser holds an open visit. The database enforces it |
| G06-REQ-03 | The same browser keeps access across refresh, tabs and reopening, for at most 8 hours |
| G06-REQ-04 | Other browsers see the public menu only |
| G06-REQ-05 | There is no automatic takeover, inactivity takeover or fingerprinting |
| G06-REQ-06 | After expiry, staff must release the device before any browser, including the same one, may claim |
| G06-REQ-07 | Waiter, manager or owner may release a device, with a reason and an audit record. Access ends at once |
| G06-REQ-08 | Release never changes submitted or pending orders, kitchen tasks, service requests, bills or payments. Staff can still confirm or reject pending orders |
| G06-REQ-09 | An unsent cart is not transferred to the new device |
| G06-REQ-10 | Closing a visit ends all access. Old access never works for a later visit |
| G06-REQ-11 | Provisional access issued before the change is never promoted automatically |
| G06-REQ-12 | The change is deployed only with zero open visits, checked by a preflight that fails closed |

## Effect on G03

| G03 rule | Effect |
|---|---|
| 01 to 04: permanent QR, staff-opened visits, public browsing, no login | Kept |
| 05: provisional access from the first order | Superseded by G06-REQ-01 and 04 |
| 06, 07: waiter checks the phone; separate verification | Superseded. The order decision itself stays |
| 08: approved access | Kept, except that it no longer needs waiter verification |
| 09: one approved browser | Kept as G06-REQ-02. Competing provisional orders are superseded |
| 10: replacement by verified handover | Superseded by release, then claim |
| 11: lifetimes | The 8-hour limit and staff involvement after expiry are kept. The 15-minute provisional stage ends |
| 12: token security | Kept. The promotion exchange is no longer used |
| 13: safe retry and stale-tab protection | Kept. The first-order route serves only attempts already in flight |
| 14, 15: abuse limits, realtime access | Kept |

## Accepted risk

A QR is a public locator, not proof of presence. Someone with a copied QR can claim an open visit first, hold it until staff release it, and see that visit's orders and bill. The owner accepts this. Staff confirmation, release, rate limits, audit and waiter POS reduce it but do not remove it.
