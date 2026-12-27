# 04 — Frontend State Reconciliation (F03 / V05)

- **Contract & API:** `CancelOrderItemResponseDto` (`packages/contracts/src/exceptions/index.ts`) and `OrdersService.cancelOrderItem` return `kitchenTaskVersion`.
- **Cache Reconciliation & Stale-Response Protection:**
  - `WaiterFloorPanel.cancelItemMutation` cancels in-flight `['staff', 'orders']` queries in `onMutate`, reconciles `kitchenTaskStatus: 'CANCELLED'` and `kitchenTaskVersion` into `['staff', 'orders']` in `onSuccess` before showing feedback, and `sessionOrdersQuery` rejects incoming items with lower `kitchenTaskVersion`.
  - `CashierBillingFeature.cancelItemMut` and `detailQuery` apply the same cancellation and monotonic version protection on `['billing', 'bill', id]`.
  - `WaiterOrderInboxPanel.acceptMutation` cancels in-flight `['staff', 'orders']` queries and reconciles accepted orders immediately (fixing the M2E 3-button flake).
- **Browser Proof:** `m2f-exceptions-recovery-closure.spec.ts` asserts `Cancel item` count drops `2 -> 1` immediately upon success, injects a delayed stale `GET /api/v1/staff/orders` response, and verifies `Cancel item` remains `1`.
