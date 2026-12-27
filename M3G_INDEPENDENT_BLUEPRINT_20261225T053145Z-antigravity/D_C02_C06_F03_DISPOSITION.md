# `D-C02` & `C06-F-03` Independent Recommendations

## `D-C02` — `POST /guest/orders/initial/reconcile`
- **Recommendation: Option A — Keep now; remove in first release >= 24h after separately authorized real cutover (`CP03-F-03`).**
- Current UI only reads legacy entries; send route returns `410`; bootstrap expires in 30 min; cutover requires zero open visits. Keeping now avoids unnecessary R1 churn while protecting any legacy open-visit phone before cutover. `POST /guest/session/recover` remains a separate future decision.

## `C06-F-03` — `verifyGuestCredentialId` & `correlationRef`
- **Confirmed in source:** `packages/contracts/src/orders/index.ts:92-93` (`.strict()` optional fields) and `apps/api/src/modules/orders/orders.service.ts:698` (`hashRequest({ orderId, ...input })`).
- **Recommendation: Option A — Keep now (no contract comment edit to avoid triggering full gate reruns); remove together with `D-C02` post-cutover** once stale tabs are retired (`CP12-L-01`).
