# R04 physical verification: owner phone test (2026-12-23)

**Environment**
- Isolated fixture DB `dineflow_verify_r04env_0656`.
- Candidate `469ebadd5271a622ea0c83f8c7517f015b1380f7`.
- Served over LAN HTTPS at `https://10.214.128.35:8463` with a self-signed local certificate.
- The Android phone connected through its own hotspot.

**Source records**
- `F:\DineFlow-Review-Packages\R04_HANDOFF_ENV_20261223T065624Z-claude`
  - `R04_PHYSICAL_VERIFICATION_REPORT.md`
  - `evidence\physical-closeout\`
- The environment is stopped. Its container, volume, logs and four backups are retained.

**Evidence classes**
- **DB:** corroborated by a read-only database query.
- **OWN:** attested by the owner.
- **SCR:** screenshot seen by ChatGPT. Not stored locally; no copy was made.
- **NT:** not tested.

## Table T3 lifecycle

| Step | Class | Record |
|---|---|---|
| QR scan, menu over LAN HTTPS, ordering blocked while the table is inactive | OWN | Consistent with the T3 visit opening at 08:00:01Z |
| Activation (2 guests), 1 Plain Dosa, waiter confirmation, guest auto-promotion | DB + OWN | Visit `fb7c14db-72fd-4cef-97da-31d0118adc24`, `ORD-080050-250`, promoted 08:01:20.741Z |
| WATER service request | DB + OWN | `a4879c58-…`, COMPLETED 08:02:10.318Z |
| Dosa station prepared and ready, then served | DB + OWN | Task `97eceaa0-…`, served 08:05:14.471Z |
| Bill request; ₹130.00 + CGST ₹3.25 + SGST ₹3.25 = ₹136.50 | DB + SCR | `75abcf07-…` COMPLETED 08:07:22.902Z; bill finalized 08:08:08.769Z |
| Cash settlement 13650, tender 15000, change 1350; receipt `RCP-20261223-9E154B` | DB + SCR | Payment `eb889a75-…` EFFECTIVE |
| Closure, CLEANING → AVAILABLE, QR rescan, old guest denied, new visit with an empty cart | DB (partial) + OWN | Guest revoked `SESSION_CLOSED_SETTLED` at 08:12:31.443Z. New OPEN visit `7a41c2e7-ffaf-4ae3-ae6e-8648f90c45a2` at 08:14:34.176Z, with 0 orders and 0 credentials (kept as-is) |
| Lost-response recovery, browser close/reopen during the warning, residual-cart branches, duplicate-settlement refusal | **NT (phone)** | Verified in desktop Chromium only. **Not marked as passed physically.** |

Notes on the last row:
- The AVAILABLE state is inferred from the new visit opening.
- "Old guest denied" and "empty cart" are owner-attested only.

The aggregate counts in `post-phone.dump` (sha256 `29bad957…`, TOC 309) are consistent with these rows: orders 4,
sessions 6, payments 2, receipts 2.

## M2-UX-02 disposition: PARTIALLY SATISFIED (owner-accepted 2026-12-23)

**Scope**
- One Android phone on a hotspot, using a self-signed local HTTPS certificate.
- One table (T3), one QR guest and one item.
- The full core lifecycle: order, service request, kitchen, serving, bill, cash settlement, closure and turnover.

**Limitations**
- The lost-response, close/reopen, residual-cart and duplicate-settlement branches were not exercised on the phone.
- Screenshots were not retained locally.
- Some steps are owner-attested only.
- No accessibility, screen-reader or contrast certification.
- No claim about a production network or a production certificate.

The owner did not require a further phone retest for the R04 freeze.

## Credentials

The temporary demo credentials shared during the phone test are treated as compromised. They must not be reused or
published.
