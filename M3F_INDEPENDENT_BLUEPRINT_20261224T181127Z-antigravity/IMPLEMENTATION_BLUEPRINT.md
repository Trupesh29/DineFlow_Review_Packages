# Implementation Blueprint (Sequential Gates — One Session)

**Sequence:** `CP15` (R1) → `CP16` (R1/R2) → `CP17` (R1) → `CP18` (R3) → `Final Author Run` (no auto-advance on failed essential checks).

| Checkpoint | Risk | Scope | Key Stop Conditions |
|---|---|---|---|
| **CP15** | R1 | `billing/receipt-number.ts` (parameterized `INSERT ... ON CONFLICT (restaurant_id, receipt_number) DO NOTHING`), `billing.service.ts` (lines 1271, 1961), strengthen `m2e.int.test.ts:1067` | Any migration needed; any changed paisa |
| **CP16** | R1/R2 | `menu.service.ts` (7 missing outbox events, station IDs only), `GuestTablePage.tsx` (waiting-visit refetch) | Any contract change needed |
| **CP17** | R1 | `AuthContext.tsx`, `ProtectedRoute.tsx`, `lib/api.ts`, `OwnerWorkspace.tsx:28`, durable local logout-lock marker | Any lost/duplicate order; any wrong-status route in MF-31 |
| **CP18** | R3 | `WaiterFloorPanel.tsx:13`, `tokens.css` (separate fill/text tokens, fix missing tokens), `Button.tsx`, `WorkspaceShellFrame.tsx` | Any contrast `< 4.5:1` text / `< 3:1` focus |
| **Final** | R1 | Full API suite, all units, M3 gate, M2 browser, fresh **T1–T8** + oracle + `+1 paisa` control, cross-version M3E↔M3F | Any failure or protected DB drift |

**Estimated author duration:** ~1.75–2.75 hours (provisional; excludes independent acceptance review).
**Isolation:** One owned disposable PG17 container at a time, distinct `system_identifier`, writable-session refusal on protected ports `5433/5434/5435`, one heavy lane at a time.
