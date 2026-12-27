# IA03 — Financial Reconciliation, T3 & T12 Review

- **T12 Oracle (`C04/evidence/finance/t12-oracle.json`):** `ok: true`, `bad: []`, commit `6795f6fa6ed4837d9c455ed21f38303cc2e14b8a`, `7` simultaneous active dining sessions, parties `T1..T8` (`T4-A/B`, `T6-A/B`).
  - Gross `301,500` | Adjustments `57,000` | Net `244,500` | CGST `6,113` | SGST `6,113` | Payable/Paid `256,726` | Receipts `9` | Tender `125,000` | Change `14,750`
  - `+1 paisa` negative control caught: `T5 paid: 65101, worked out 65100`.
- **M1 embedded manifest (`20261225T094233Z-b2a52c09`):** Stages `1, 2, 3, 4, 5, 7` all `PASS` (`stage 6` is historically non-stage in the M1 script).
- **T3 (`M3G_CP19_20261225T053936Z-claude/evidence/t3/sweep.json`):** `24`-entry sweep confirms `keep: 5` (5s gateway idle cutoff) + blocked event loop deterministically yields `fetch failed: ECONNRESET, arrived at the server: 0`. Properly qualified as **causal hypothesis**, not claiming historical certainty for the original single failure.
- **Evidence tiers:** Full M2/M1/M3/T3 are **`AUTHOR_VERIFIED`** (not relabeled as fresh independent runs); IA01/IA02/IA04/IA05 provenance, tree hash, DB fingerprint, and artifact audits are **`FRESH_INDEPENDENT`**.
