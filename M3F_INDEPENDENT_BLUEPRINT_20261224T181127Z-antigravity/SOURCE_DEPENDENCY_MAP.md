# Source & Dependency Map (Frozen Commit `29a261535d981439c787ab9e976a36fe10792052`)

| Checkpoint | File / Area | Lines | Notes |
|---|---|---|---|
| **CP15** | `apps/api/src/modules/billing/billing.service.ts` | `46-63`, `1271`, `1961` | `generateReceiptNumber` (24-bit UTC), `settleBill`, `resolveUncertainty` |
| **CP15** | `apps/api/prisma/schema.prisma` | `918-930` | `@@unique([restaurantId, receiptNumber])`, `paymentId @unique`, `@@unique([paymentId, billId, restaurantId])` |
| **CP16** | `apps/api/src/modules/menu/menu.service.ts` | `134, 180, 254, 340-425, 480, 542, 633` | 7 missing outbox events; only line `633` emits `menu.item.availability_updated` |
| **CP16** | `apps/guest/src/features/guest-access/pages/GuestTablePage.tsx` | `118-123` | `tableQuery` lacks refetch for waiting phones without open visit |
| **CP16/CP17** | `apps/operations/src/lib/realtime.ts` | `58-63` | Shared file — CP16 and CP17 must run sequentially |
| **CP17** | `apps/operations/src/workspaces/owner/OwnerWorkspace.tsx` | `28` | `useOpsRealtime(Boolean(user) && activeTab === 'billing')` (`M3F-N-01`) |
| **CP17** | `apps/operations/src/features/auth/context/AuthContext.tsx` | `49-57` | `logout()` clears client state in `finally` even on failure (`M3F-N-02`) |
| **CP17** | `packages/api-client/src/client/api-client.ts` | `178-184` | `logoutStaff()` drops `csrfToken` in `finally` even on failure (`M3F-N-03`) |
| **CP18** | `apps/operations/src/features/waiter-floor/WaiterFloorPanel.tsx` | `13` | `NONE: 'Not yet verified'` → `'No phone yet'` (`C06-F-06`) |
| **CP18** | `packages/design-tokens/tokens.css` | `1-84` | Single `--df-brand-primary: #7a2e2e`; `63` defined, `6` missing bare `var(--df-*)` (plus 1 with fallback reported by Claude = 7) |
