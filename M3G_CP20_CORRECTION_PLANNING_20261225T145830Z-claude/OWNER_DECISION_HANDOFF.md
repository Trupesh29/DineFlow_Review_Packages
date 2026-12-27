# Your decisions

After the independent review. My recommendation comes first in each line.

| No. | Question | Recommended | Other choices |
|---|---|---|---|
| **1** | What goes into the correction? | **A + B + C1 + D** | (b) A + B + D, and C planned apart. W8 will then very likely still show errors. (c) Only B + D |
| **2** | Weight of M3G-N-15 | **P2** | P3 as now |
| **3** | Answer while a visit is locked | **503 `VISIT_BUSY` after 2 s**; phone and POS check first, then send again | 409 with a simpler message; or leave the 500 |
| **4** | How do staff reach old bills? | **"Load older bills", 50 at a time, newest first** | Also a search by date or receipt number: more work, new screen part |
| **5** | The old call without a view | **Newest 50 settled bills, with a visible mark that there are more** | Unchanged and unlimited; or remove it |
| **6** | Database index | **None now; measure with 10,000 and 50,000 bills, ask you if over 50 ms** | Add it now: needs a migration |
| **7** | Pass limits | **The list below** | Your own numbers |
| **8** | W1's short last minute, W9's heap limit | **Accept both for CP20; do the full minute next time, and limit the whole process in W9 if Windows allows it** | Repeat them on the old version: about 45 min without use |
| **9** | Commit in the throw-away copy for the gates; four cores for M1 stage 2 only | **Yes, both, as in CP19** | No: the M2 gate cannot run |
| **10** | Contract document | **Add the new lines in the same change** | Later |

## Proposed pass limits (new, need your approval)

| Part | Limit |
|---|---|
| A | W2 unchanged, all five rounds: every answer within 10 s, on **every** screen. At most 100 list loads for each bill screen in a round (now 225 to 249). Last state on a real page within 2 s after the last event |
| B | With 9,000 old bills: list of open bills at most 100 KiB and p95 under 200 ms; every settled bill found exactly once; memory of the API at most 50 MiB higher after 100 loads |
| C | W8, five rounds: no failure for requests that do not touch the locked visit; on it, only success or `VISIT_BUSY`; normal within 10 s |
| D | Every 5xx has exactly one cause line; no planted secret in the log |

The limits of W1 to W9 stay as they are.

## For CP21, still open

Devices, network, permission for HTTPS and ports, your time. CP21 begins only with the corrected and accepted version.
