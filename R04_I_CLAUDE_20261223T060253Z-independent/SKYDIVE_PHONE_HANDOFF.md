# Focused manual retest: Skydive and owner physical phone/LAN checklist

Candidate `469ebadd5271a622ea0c83f8c7517f015b1380f7` (`fix/r04-h-correction`). Dataset: Ramanam only.
This is a checklist, not authorization. **A fresh isolated runtime for phone/LAN use needs separate owner approval
and an explicit network scope** (which LAN interface/IP and which ports). Never expose the protected databases
(`dineflow_ramanam`, `dineflow_dev` on 5434, `dineflow_test` on 5435, `dineflow_m1a_spike` on 5433). Use a new,
uniquely labelled disposable Postgres with a non-superuser role and a fresh `pnpm build` of this exact SHA. Lifecycle:
back up the build output first, then stop-only at the end. Remove only resources that carry this run's own label,
after its evidence is copied out. Keep traces, cookies and screenshots with tokens local.

## Setup (owner)
1. Confirm `git rev-parse HEAD` = `469ebadd…` and that the tracked tree is clean. Run `pnpm build`.
2. Provision the disposable runtime and record its label, ports and PIDs. Note that the LAN address is plain HTTP, so
   Web Locks are unavailable on the phone; the shared storage record is what protects two tabs there.
3. Print or display the **permanent table QR** for two tables, for example T3 and T4.

## Guest phone (real device on the LAN)
| # | Step | Pass when |
|---|---|---|
| 1 | Scan the permanent QR for T3 | The menu loads, shows 16 categories, and nothing overflows horizontally |
| 2 | Add 1 Plain Dosa, submit (first visit) | "Order received / awaiting confirmation" is shown |
| 3 | Waiter confirms on tablet | The phone shows "Verified table access active" without a reload |
| 4 | Add 1 Plain Dosa, then turn **airplane mode on** just after pressing Submit, and back on after about 5 s | A warning reads "We could not confirm your earlier order (1 × Plain Dosa)…" |
| 5 | Increase the cart to 2 | There is **no Submit button**. "Check earlier order" is shown with "Your cart has changed since…" |
| 6 | Press **Check earlier order** | The order is reported as received (or not received) with its number. If received: "What is still in your cart has not been sent. Do you want to order it as well?" |
| 7 | Press **Yes, order these too**, then Submit | The waiter sees exactly one new order of 1 Plain Dosa. The bill then shows 3 Dosas = ₹390.00 subtotal, never 4 or ₹520.00 |
| 8 | Repeat 4–6 but press **Remove them** | The cart is empty and no further order is created |
| 9 | Close the browser during step 5 and reopen it from the QR | The same notice is still shown and nothing was resent |
| 10 | Request water and bill from the phone | Both appear in the tablet's **Requests** tab with the badge count |

## Staff (tablet 768/1024 and desktop 1440)
| # | Step | Pass when |
|---|---|---|
| 11 | Waiter: five navigation entries at tablet width (Live floor, Orders, POS, Serving, Requests) | All reachable by touch and keyboard |
| 12 | Kitchen (Dosa station): start, then ready, the Dosa tasks | Only Dosa-station tasks are visible. No "Denied" flash while loading |
| 13 | Waiter: mark served | The lines show as served |
| 14 | Staff POS on T4: add 1 Plain Dosa, put the tablet offline at Confirm, back online | A "not confirmed" warning appears. **Note R04I-C-01:** scroll to the top if it is not visible |
| 15 | Switch table and back, re-enter 2 Dosas | Confirm is disabled until "Check earlier order". Then "Send these too" / "Remove them" |
| 16 | Cashier: begin checkout on T3 | Any open BILL request is completed by checkout. Finalize, then record a **simulated** cash settlement once |
| 17 | Settle again or double-tap | Rejected (already settled), and only one receipt exists |
| 18 | Close the visit (departure confirmed), then mark clean | The table moves CLEANING -> AVAILABLE. The old phone's bill link is refused (401) |
| 19 | Rescan the T3 QR on the same phone (turnover) | It is a new visit: an empty cart and no earlier-order notice |
| 20 | Manager login | The title reads "Manager workspace". Configuration is not available (owner only) |

Record for each step: device model, browser, time, pass/fail, and a photo or screenshot without tokens.
M2-UX-02 remains MANUAL_PENDING until this owner phone test is done.
