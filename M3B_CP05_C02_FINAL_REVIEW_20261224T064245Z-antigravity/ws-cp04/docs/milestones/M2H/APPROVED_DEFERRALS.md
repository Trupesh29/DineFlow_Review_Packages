# M2H — Approved Deferrals

No mandatory requirement is deferred. The following approved non-blocking items remain explicitly tracked:

| ID / Area | Disposition | Owner / Target | Description |
|---|---|---|---|
| `G05-REQ-11` | `DEFERRED_APPROVED` (`mandatory: false`) | M4 policy | Policy handling for closing/resolving an open `UNPAID_DEPARTURE` record beyond the M2F/M2G controlled `UNPAID_EXCEPTION` closure and Manager historical recovery flow. |
| `M2-UX-02` | `MANUAL_PENDING` (`mandatory: false`) | Pre-presentation manual gate | Physical phone QR scanning & real LAN rehearsal (not claimed completed by headless Playwright). |
| Single-instance realtime | Architectural boundary | Post-M2 / production scaling | Socket.IO admission/revocation fencing (`RT-01` & station-scope) is guaranteed within the approved single-instance API deployment topology; multi-replica adapter coordination is out of M2 scope. |
| External payment gateway | Approved M2 boundary | Post-M2 | Payment recording (`CASH`, `UPI_EXTERNAL`, `CARD_EXTERNAL`) is non-gateway operational recording; demo GST is non-fiscal. |
| Pre-existing `operations` chunk size | Known non-blocking | Optional future optimization | Vite reports `dist/assets/index-B5_1oslr.js` `592.69 kB` (`> 500 kB` advisory warning); no functional regression. |
