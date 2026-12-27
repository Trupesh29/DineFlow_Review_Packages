# Owner Physical Phone Test Record (23 December 2026)

- **Source:** Owner attestation + ChatGPT-shared screenshots (not stored on local filesystem) + Read-only DB corroboration (`t3-db-corroboration.json`).
- **Network:** Phone connected via its own hotspot to laptop; self-signed local HTTPS (`https://10.214.128.35:8463`).

| Step | Description | Evidence Classification | Corroboration / Notes |
|---|---|---|---|
| 1 | Android phone scanned T3 QR, reached Ramanam Main Hall menu over LAN HTTPS; ordering blocked while inactive | **Owner-attested** | Consistent with T3 session opening at `08:00:01Z` |
| 2 | Waiter activated T3 (2 guests); phone submitted 1 `Plain Dosa`; waiter confirmed; phone auto-updated | **DB-corroborated + Owner-attested** | `fb7c14db`, `ORD-080050-250`, `guest.credential.promoted` at `08:01:20.741Z` |
| 3 | Water request created by phone & completed by waiter | **DB-corroborated + Owner-attested** | `service_requests` `a4879c58` (`WATER`, `COMPLETED` at `08:02:10Z`) |
| 4 | Dosa-only kitchen prepared & marked ready; waiter marked served | **DB-corroborated + Owner-attested** | `kitchen_tasks` `97eceaa0` (`Dosa`, `READY`, `served_at` `08:05:14Z`) |
| 5 | Guest bill request appeared in Cashier; `ORD-080050-250` ₹130 + CGST ₹3.25 + SGST ₹3.25 = ₹136.50 | **DB-corroborated + Screenshot-observed (ChatGPT)** | `75abcf07` (`BILL`, `COMPLETED` at `08:07:22Z`); `bill.finalized` at `08:08:08Z` |
| 6 | Cash settlement ₹136.50, tender ₹150, change ₹13.50, receipt `RCP-20261223-9E154B`; phone showed paid/closed | **DB-corroborated + Screenshot-observed (ChatGPT)** | `eb889a75` (`CASH`, `13650`/`15000`/`1350`), `RCP-20261223-9E154B`; global effective payments `2` (`54600` minor) |
| 7 | Departure/closure, `CLEANING` → `AVAILABLE`, original QR rescan, old guest denied, new visit empty cart / no extra order | **DB-corroborated (partial) + Owner-attested** | `session.closed` + `guest.revoked` (`08:12:31Z`), new `OPEN` session `7a41c2e7` (`08:14:34Z`, `0` orders, `0` creds). Intermediate `AVAILABLE` inferred from `7a41c2e7` opening |
| 8 | Lost-response recovery, browser close/reopen during warning, residual cart branches, duplicate-settlement refusal | **NOT TESTED (Physical Phone)** | Separately verified in technical acceptance (`469ebadd`: 2→3 orders, 26000→39000 paise) |
