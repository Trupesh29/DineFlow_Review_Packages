# Frontend and Version Verification

## F03 / V05 cancellation

The fresh M2F Ramanam workflow passed. The committed browser scenario creates two Masala Dosas and Filter Coffee, cancels the ₹340 Dosa line and verifies the remaining ₹84 bill. It observes the cancelled line and confirms the obsolete Cancel item control is absent. The same scenario verifies the Kitchen Start preparing control is natively disabled while blocked and enabled after unblock.

The test captures a real pre-cancellation orders GET body, then supplies that body in a later GET after the cancellation mutation reconciles. This checks stale data merging, but it does not keep the original in-flight HTTP response pending and release that same response afterward. The complete delayed-network-response requirement is therefore only partially verified. A per-projection `kitchenTaskVersion` ledger and rapid repeated-interaction test were not recorded in this fresh run.

## F04 / V03 delayed close response — reproduced

The focused browser run `20261216T144804Z-f864f630` used a fresh seeded Ramanam database and four independently authenticated staff contexts. Family A completed a served, settled T1 visit. The first close call returned `409 STALE_VERSION` with expected session version 1. After refresh, the close retry used version 2 and returned 200 with a committed session version 3 and table version 3.

While that genuine successful close response was held before the Waiter browser received it, another Waiter workspace marked T1 clean and opened Family B. The actual floor response and database showed T1 OCCUPIED at table version 5 with Family B OPEN at session version 1.

After releasing the old response, the first browser rendered T1 CLEANING, cleared its active session and showed zero occupied tables, even though it retained table version 5. The server remained Family B OPEN and OCCUPIED. A held subsequent floor response proved the mismatch; releasing it restored OCCUPIED. [Screenshot of the incorrect intermediate state](screenshots/stale-close-family-b-overwritten-20261216T144804Z-f864f630.png).

Source: `apps/operations/src/features/waiter-floor/WaiterFloorPanel.tsx:163–165`. The success handler unconditionally sets CLEANING and clears `activeSession`, then assigns `Math.max(t.version, res.tableVersion)`. A stale mutation response can therefore pair newer entity version 5 with older business state from response version 3.

The handler must preserve a newer table entity and compare active-session identity before applying a close response. Eventual refetch does not make the intermediate state safe because the UI offers the mark-clean action while Family B is active.

## Historical UI and responsive scope

The focused Manager UI proof and screenshots are linked in [the financial report](FINANCIAL_AND_LIFECYCLE_VERIFICATION.md). Existing current M2F screenshots include 390px cashier and waiter turnover views. This independent run did not exercise every required action at 390px or 320px; the desktop state and the 390px screenshot are not presented as full mobile interaction acceptance.
