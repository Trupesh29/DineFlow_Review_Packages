# M3B decision brief

**All seven recommendations were approved on 2026-12-23, with conditions.** The [decision register](M3A_DECISION_REGISTER.md) is authoritative; this brief is kept for its evidence and options. Evidence prefixes are defined in [M3A_SOURCE_AUDIT.md](M3A_SOURCE_AUDIT.md).

## D-02: Release-device control in M3B, or wait for M3C?

**Evidence**
- The server can already release a device: it revokes access, audits the reason and cuts the connection (`api:sessions/sessions.service.ts:1240-1303`).
- No screen uses it. Only the client method exists (`repo:packages/api-client/src/client/api-client.ts:412`).
- The current replacement request shows the guest a code that no staff screen can act on (F-NEW-02).

| Option | Gain | Cost |
|---|---|---|
| **A. Small button in M3B** | A wrong or lost claim can be fixed from day one | One more screen change and test in M3B |
| B. All of it in M3C | M3B stays smaller | Until M3C, a guest who changes phone cannot order; staff must use POS |
| C. Merge M3B and M3C | No gap at all | One larger, harder review |

**Recommendation: A.** The button calls the existing server action with a reason. The fuller dialog stays in M3C.

## D-03: After 8 hours, must staff release the device before a new claim?

**Evidence**
- An expired device is marked EXPIRED, which frees the database's one-device slot (`repo:apps/api/src/modules/auth/guards/auth.guards.ts:257-265`). Without a rule, any phone with the QR could take over.
- The phone's cookie is set to end with the access (`api:sessions/sessions.controller.ts:57-75`). The server therefore cannot recognize the same phone afterwards.
- G03 already requires staff help after expiry (`repo:docs/decisions/G03_GUEST_ACCESS.md:32`).

| Option | Gain | Cost |
|---|---|---|
| **A. Staff release required** | No silent takeover; matches your approval text | The original guest also needs staff after 8 hours |
| B. Anyone may claim after expiry | No staff step | A copied QR could take over a long visit and see its bill |
| C. Extend access while in use | Long visits are not interrupted | Changes the approved fixed 8-hour limit |

**Recommendation: A.** Visits over 8 hours should be rare. It depends on D-02.

## D-05: What if the owner rotates a QR during a visit?

**Evidence**
- Rotation checks only the record version, not for an active visit (`api:restaurant/restaurant.service.ts:488-544`).
- Guest ordering compares the QR (`api:orders/orders.service.ts:503`), so the seated guest is silently blocked (F-NEW-05).
- The screen asks for a second click but gives no warning or reason field (`ops:features/owner-config/TablesAndAreasPanel.tsx:290-306`).

| Option | Gain | Cost |
|---|---|---|
| **A. Refuse until the visit ends** | No guest is broken; simplest to prove | A leaked QR stays usable until closure |
| B. Allow after a strong warning | Immediate response to a leak | The guest stops ordering, or the server must accept two QRs |
| C. Allow, and release the device too | Immediate and consistent | More code, and it interrupts a paying table |

**Recommendation: A.** During a visit, releasing the device already deals with a misused claim. Rotate afterwards.

## D-06: Which QR library?

**Evidence**
- No QR library is installed. The screen shows only text.
- Registry facts, looked up 2026-12-23:

| Package | Version | Licence | Runtime dependencies | Note |
|---|---|---|---|---|
| `qrcode.react` | 4.2.0 | ISC | None | Declares support for React 19; draws SVG and canvas |
| `qrcode` | 1.5.4 (August 2024) | MIT | 3, including a command-line tool | Separate type package needed |
| `uqr` | 0.1.3 | MIT | None | Version below 1.0 |

| Option | Gain | Cost |
|---|---|---|
| **A. `qrcode.react`** | No extra packages; fits the React app | PNG comes from the canvas, a few lines of our own code |
| B. `qrcode` | Built-in PNG and SVG output | More packages to trust |
| C. Write our own | No dependency | Error-prone; a wrong code fails at the table |

**Recommendation: A. This changes my earlier suggestion of `qrcode`**, which I made before checking its dependencies. Install an exact version, in the operations app only. It has not been installed or tried.

## D-07: The permanent guest address

**Evidence**
- No setting exists (`repo:apps/api/src/config/env.ts:40-73`). The owner screen shows the operations address, which would be wrong when printed (`ops:features/owner-config/TablesAndAreasPanel.tsx:248`).
- Ordering needs HTTPS on phones, because it uses secure-context browser features (`gst:features/cart/orderSubmission.ts:58`, `gst:features/cart/orderSubmission.ts:143`).
- The R04 phone test used a temporary network address with a self-signed certificate (`repo:docs/milestones/R04/R04_PHYSICAL_VERIFICATION.md:6`).

**This is two questions.** Only the first is needed to start M3B.

| Part | Options | Recommendation |
|---|---|---|
| 1. Add a configurable address, HTTPS required | Yes, or hard-code one | **Yes** |
| 2. The real address | A domain you control; a fixed local name with a trusted certificate; decide later | **Decide later, but before printing** |

- **Domain you control:** codes keep working if the server moves. It costs a yearly fee and needs hosting or a tunnel, which is outside M3's approved scope.
- **Fixed local name:** no hosting. Every phone must trust the certificate, so it suits a demonstration only.
- **A network address such as `10.x.x.x`:** changes with the network. Not suitable for print.

Until part 2 is settled, the screen should mark codes as **test only**.

## D-10: How to record that direct claim replaces waiter verification

**Evidence**
- G03 is an approved decision that requires a waiter to check the guest's phone (`repo:docs/decisions/G03_GUEST_ACCESS.md:26-31`).
- The M2 requirements registry lists those rules as mandatory, so the M2 gate still tests the old behaviour.
- Your M3 approval removes the waiter check. Staff confirmation of each order stays.

| Option | Gain | Cost |
|---|---|---|
| **A. New record G06 that supersedes named parts of G03** | History stays intact; clear for reviewers | One more document |
| B. Edit G03 | One document | Rewrites an approved record |
| C. Only mention it in M3 documents | Least work | Two approved rules contradict each other |

**Recommendation: A.** Superseded: G03-REQ-05, 06 and 07, the waiter approval in 08, 09 and 10, and the first-order part of 13. Kept: 01 to 04, 11, 12, 14 and 15. The record would also state the accepted copied-QR risk. It is a repository document, so it is written only once M3B is authorized.

## D-13: Deploy the claim change only when no visit is open?

**Evidence**
- Old access can be in progress for up to 15 minutes, or 30 for the browser's first token (`api:sessions/sessions.service.ts:43-48`).
- Approved devices last 8 hours, so an open visit can carry old access much longer.
- `dineflow_ramanam` has no visits today.

| Option | Gain | Cost |
|---|---|---|
| **A. Deploy with no open visit** | Old and new access never mix; far fewer cases to test | Needs a short closed period |
| B. Support both at once | No pause | More code and risky edge cases, for one restaurant |
| C. Close open visits by force | Can deploy any time | Could interrupt unpaid tables |

**Recommendation: A.** Add a check that stops the deployment if a visit is open. Old unapproved access is still never promoted, as a safety net.

## How they connect

- D-03 A needs D-02 A or C. Otherwise an expired device has no way out until M3C.
- D-05 A is easier to accept with D-02 A, because release handles misuse during a visit.
- D-07 part 2 does not block M3B.
- The others are independent.
