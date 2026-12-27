# 09 — Frontend & Responsive Verification

- **M2F Ramanam Browser Workflow (`20261216T121751Z-532b88ae`, PASS):**
  - Desktop (`1440x900`) and mobile (`390x844`) verified for Waiter queued cancel (`V05` delayed stale GET), Kitchen blocked `Start preparing` (`toBeDisabled()` + unblock), Cashier recovery (`UNCERTAIN -> FAILED -> CONFIRMED -> Reverse -> Re-settle`), `T1` closure + delayed stale floor GET + `Mark clean` (`V03`), Manager post-start cancel (`T2` `NO_CHARGE`), and Manager `T3` `UNPAID_EXCEPTION` closure + historical settlement (`₹136.50`).
- **M2E 7-Viewport Responsive (`20261216T115732Z-04801748`, PASS):** T1 `₹745.50` (Cash `₹800`, change `₹54.50`), T2 `₹178.50` (`UPI_EXTERNAL`), T3 `₹178.50` (`CARD_EXTERNAL`), 7-viewport responsiveness.
- **R03 Owner Responsive (`20261216T122026Z-1f7cfba4`, PASS):** 7 viewport widths verified.
