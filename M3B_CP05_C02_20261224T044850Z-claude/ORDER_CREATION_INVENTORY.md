# Order creation, inherited

Copied from the sealed C01 package. CP05-C02 changed no product file; the hashes in `evidence/green/product-unchanged.txt` prove it.


Line numbers are those of the CP05 candidate before this correction.

## Creators
| Path | Where | Now |
|---|---|---|
| Guest order, `POST /guest/orders` | `orders.service.ts:304` | `createNumberedOrder` |
| Staff POS, `POST /staff/sessions/:id/pos-orders` | `order-acceptance.service.ts:280` | `createNumberedOrder` |
| First order, `POST /guest/orders/initial` | retired by CP05, creates nothing | – |
| Test fixtures | `src/testing/guest-admission.ts:66`, `tests/e2e/m3b/historical-order.ts`, `scripts/verification/verify-m2f-upgrade.mjs:127` | unchanged; own `OLD-…` or fixed numbers; not part of the product |

Search: every `order.create`, `createMany`, `upsert` and `INSERT INTO orders` in `apps/api/src`, `scripts` and the migrations.

## Readers
All show the number as text; none takes it apart.
- **Guest:** `GuestOrdersView.tsx:135`, `orderSubmission.ts:78` with `EarlierOrderNotice.tsx`.
- **Operations:** `WaiterFloorPanel.tsx:532`, `ReleasePhoneForm.tsx:134`, `WaiterOrderInboxPanel.tsx:99,171,253`, `UnverifiedOrderNotice.tsx:28`, `WaiterPosPanel.tsx:178,211`.
- **API:** kitchen, service and billing pass it on; audit entries store it.
- **Contract:** `displayNumber: string` in `packages/contracts/src/orders/index.ts:163`, unchanged.
