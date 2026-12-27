# Owner Decision Handoff (Proposed — No Implementation Authorized)

| ID | Decision | Options | Independent Recommendation |
|---|---|---|---|
| **OD-M3F-01** | Scope & grouping | (a) All 9 registry requirements as CP15–18, one session; (b) Four topics only | **(a)** CP15–18 |
| **OD-M3F-02** | Live prices (`M3-SYNC-02` / `CP14-F-01`) | A defer; B 7 server outbox events; C data in events | **B** (server-only hint events, station IDs only) |
| **OD-M3F-03** | Unconfirmed logout (`M3F-N-02`) | (a) Hide workspace + durable local lock + Retry; (b) Login page; (c) Stay in workspace | **(a)** with durable origin-scoped lock marker (no credentials) |
| **OD-M3F-04** | Logout during submission | (a) Lock immediately, keep unanswered intent; (b) Wait; (c) Prompt | **(a)** |
| **OD-M3F-05** | Receipt numbering (`F-NEW-08`) | (1) `ON CONFLICT` + 5x retry; (2) More random bits; (3) Sequence; (4) Counter row | **(1)** parameterized `$queryRaw`, zero migration, UTC date stays P4 |
| **OD-M3F-06** | Role colours (`M3-REG-02` / `Q-01`) | (a) Colour-only in M3F with separate fill & text tokens; (b) Defer | **(a)** |
| **OD-M3F-07** | Floor label (`C06-F-06`) | `"No phone yet"` vs `"No phone"` | **`"No phone yet"`** |
| **OD-M3F-08** | Full M1/M2 regression gates | Keep in **M3G** (later approved protocol) vs pull into M3F | **Keep in M3G** (confirm explicitly) |

## Ready-to-Use Owner Approval Text
> I approve OD-M3F-01 (a) as CP15–CP18, OD-M3F-02 B, OD-M3F-03 (a) with durable local logout-lock marker, OD-M3F-04 (a), OD-M3F-05 (1) using parameterized INSERT ... ON CONFLICT on (restaurant_id, receipt_number) with 5 retries, OD-M3F-06 (a) colour-only with separate accessible text tokens, OD-M3F-07 "No phone yet", and OD-M3F-08 keeping full M1/M2 gates in M3G. I authorize implementation to begin on CP15–CP18.
