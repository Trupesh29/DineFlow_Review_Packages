# M3B CP05 Blueprint Review — Findings & Deferred Gates

## New / Reviewed Planning Findings (Static Only — Zero Runtime Execution)
| ID | Severity | Evidence Type | Finding | Recommended Owner / Gate |
|---|---|---|---|---|
| `CP05-P-01` | P1 (coverage) | Confirmed static | Mandatory `M3-RES-02` / `M3-G-RES-02` has no implementation (`scripts/verification/m3/` holds only preflight + test). | CP05 (`D5-9` Option A) |
| `CP05-P-02` | P3 | Confirmed static | `CP04-R-01` also exposes `guest-claim.int.test.ts:272` (`33600n`) to `m2c`, and `r04h` to `m2a`. File order depends on Vitest cache/size. | CP05 (`D5-6`) |
| `CP05-P-03` | P3 | Confirmed static | `m2e.int.test.ts:602-606` omits `expectedVersion` and ignores response — price never changes. | CP05 (`D5-12`, SHOULD) |
| `CP05-P-04` | P3 | Confirmed static | Accepting a stranded unverified order returns a text that gives no recovery hint (risk of double food if POS entered without reject). | CP05 (`D5-4`) |
| `CP05-P-05` | Decision | Confirmed static | `M3-I-ACC-06`/`G06` replay text conflicts with CP03/CP04 `404`/`410`; `G06` collides with `DECISIONS.md:58`. | CP05 (`D5-1`, `D5-7`) |
| `CP05-P-06` | Correction | Confirmed static | Earlier CP03 author estimate of "97 indirect calls" cannot be reproduced; retired in favor of `LEGACY_CALLER_INVENTORY.csv`. | Closed by inventory |

## Inherited Mandatory & Future Gates
- **`CP03-F-01` (P2, release blocker)** + **`CP04-R-01` (P3)** + **`G06` supersession cleanup:** Mandatory **CP05**. CP03/CP04 remain **non-deployable**.
- **`CP03-F-03` (P3):** Built in CP05 (`D5-5`); executed read-only at cutover only with separate authorization.
- **M3C privacy constraint:** Never forward raw `event_outbox.payload.reason` for `guest.revoked` to guest rooms or unauthorized staff views.
- **Later milestones:** `R04I-C-02` (M3D), `R04I-C-04` (M3E), `R04F-A13` (M3F), `RAM-UPG-F01` / `M3-G-REG-04` & full M1/M2 gates & load repeats & physical phones/QR/response-time (M3G), `G05-REQ-11` (M4).
