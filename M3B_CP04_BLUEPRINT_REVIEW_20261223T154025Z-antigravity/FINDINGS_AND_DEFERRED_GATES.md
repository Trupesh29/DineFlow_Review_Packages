# M3B CP04 Blueprint Review — Findings & Deferred Gates

## Findings Carried into CP04 (Source-Confirmed Only — Zero Runtime Reproduction)
| ID | Severity | Finding | Evidence (`397f6091`) | Proposed Disposition | Owner |
|---|---|---|---|---|---|
| `F-NEW-03` | P2 | Pending order cannot be accepted after approved device is released or expires | `order-acceptance.service.ts:137-146` | CP04 MUST #3 (`D-B`) | CP04 |
| `F-NEW-07` | P2 | Acceptance writes by ID only; expiry runs without visit lock | `order-acceptance.service.ts:115,209-217`; `orders.service.ts:977` | CP04 MUST #4 (`D-C`) | CP04 |
| `CP04-P-01` | P2 | Expired phone displayed as "Not yet verified" on floor UI | `sessions.service.ts:346,376`; `WaiterFloorPanel.tsx:427` | CP04 MUST #2 | CP04 |
| `CP04-P-02` | P2 | Expiry sweep announces `order.expired` for every row found, not actually updated | `orders.service.ts:154-188` | CP04 MUST #5 | CP04 |
| `CP04-P-03` | P2 | Acceptance reads clock before waiting for visit lock | `orders.service.ts:977` | CP04 MUST #4 (`D-C`) | CP04 |
| `CP04-P-04` | P3 | Reject and withdraw write by ID only; reject has no deadline check | `orders.service.ts:810,1050-1068` | CP04 `D-E` | CP04 (pending owner yes) |
| `CP04-P-05` | P3 | Staff-entered release reason sent in guest `guest.revoked` socket frame | `sessions.service.ts:1471`; `realtime-revocation.service.ts:311-318` | CP04 `D-F` (+ outbox boundary `CP04-ADD-01`) | CP04 (pending owner yes) |

## Inherited Findings & Deferred Milestones
- **`CP03-F-01` (P2, previously reproduced via API):** Legacy-first / claim-second order stranding. **`POST /guest/orders/initial` remains a release blocker.** Mandatory **CP05** closure (retire/disable `404`/`410`, migrate callers preserving assertions, resolve legacy pending orders, prove no stranding path, verify staff UI recovery). CP03 and CP04 remain **non-deployable**.
- **`CP03-F-02` (P3, source-confirmed, not established end-to-end):** Revoked/expired credentials match `own` limiter bypass. Resolve before M3B freeze; `D-G` proposes CP04 (pending owner approval).
- **`CP03-F-03` (P3, source-confirmed):** Transition preflight lacks full schema/migration check. Pair with `prisma migrate status` and constraint verification before cutover.
- **G06 supersession cleanup:** CP05.
- **`R04I-C-02`:** M3D (DB-backed order numbering).
- **`R04I-C-04`:** M3E (visit-scoped carts).
- **`R04F-A13`:** M3F (logout polish).
- **`RAM-UPG-F01` / `M3-G-REG-04`:** M3G (load repeats & full M1/M2 gates).
- **`G05-REQ-11`:** M4.
