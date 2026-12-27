# Findings and open gates

## Corrected here, subject to independent acceptance
**R04I-C-02**, the defect: orders no longer fail over their number.

## Stays in M3D
The frozen end state is not built: D-08 (`ORD-000123` from a sequence), M3-SYNC-07 as frozen, M3-MIG-01 with M3-I-MIG-01 to 03, the Prisma drift check, and M3-S12, M3-T02, M3-T11 as M3D acceptance. When M3D brings the sequence, `order-number.ts` is the one place to change.

## New observations
| Observation | Status |
|---|---|
| **Test files that break m2a when run directly before it:** guest-claim, release-pending-orders and qr-management leave open visits on tables that sort before T1; m2a changes the QR code of the first table and gets a correct 409 | Older than CP05 (CP02 to CP04 files). Both required orders and the repository runner are not affected, because another file cleans up in between. Reported, not edited. Smallest fix: let m2a pick a table without a visit |
| My new test file did the same in the first cycle | Fixed: it removes everything it made |
| Orders for the same dish wait for each other's hold on the menu | Existing, intended lock; not about numbers |
| Receipt numbers also contain a random part (F-NEW-08) | M3F; not touched |

## Carried over from CP05
C5-LEG-02 (bodies that are not JSON or too large: 400 and 413 from the framework); the staff notice appears after Accept is refused; the known migration checksum with mixed line endings; the refuted m2a/r04h prediction; one early misreading of a hidden exit code. All failed attempts of CP05 stay failed history in its sealed package.

## Still open
| Item | Belongs to |
|---|---|
| Independent acceptance of CP05 and CP05-C01, with C5-IND-01 and C5-IND-02; then the M3B freeze | Antigravity, owner |
| Real cutover (CP03-F-03) | Owner |
| Verification, replacement and promotion routes; check of old first orders; the private release reason must never reach guests or unauthorized staff | M3C |
| Carts, R04I-C-04 | M3E |
| Logout and settlement races, R04F-A13, F-NEW-08 | M3F |
| Full M1 and M2 gates, RAM-UPG-F01, M3-G-REG-04, load, real phones and printed codes, response time | M3G |
| G05-REQ-11 | M4 |
| Push, tag, deployment | Owner |
