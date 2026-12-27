# M3C Combined Independent Acceptance — Findings & Decisions

No P0, P1, or P2 defects remain open.

| ID | Severity | Finding | Disposition |
|---|---|---|---|
| IND-01 | Info | Initial `int-r1` run showed 6 `TestTimeoutError` (5000ms) in `guest-revoked-sync.int.test.ts` at `0.96 GiB` free RAM (0 assertion failures). Standalone rerun `int-grs-rerun` at `1.81 GiB` free RAM passed `16/16` in `23s` with unchanged 5s timeouts. | Both runs preserved verbatim (`int-r1.json` + `int-grs-rerun.json`). Resource-contention artifact only, not a product defect. |
| C07-F-01 | P2 | Raw staff revoke text previously written into `operational_events.payload`. | Fixed for new events (`'released'`). Historical rows retained unchanged; projected clean via strict 8-key allowlist (`FRESH_INDEPENDENT`). |
| C07-F-02 | P2 | `guest.revoked` dropped by gateway (`M3-SYNC-04`). | Fixed — routed to `WAITER`/`CASHIER`/`MANAGER`/`OWNER` only (`FRESH_INDEPENDENT`). |
| C07-F-03 | P4 | Open `ReleasePhoneForm` does not show live conflict hint until Confirm is pressed. | Safe by design (`staleTime: Infinity`); conflict prevents wrong-phone release (`@snapshot` & `@stale` PASS). Accept as P4. |
| C06-F-02 | P3 | Two G06 wording sentences updated (lines 42 & 47). | Approved by owner; verified exact 2-line diff and zero code/test consumers. |
| C06-F-03 | P4 | Two optional ignored fields on accept request schema (`packages/contracts/src/orders/index.ts:75`). | Retain until M3G. |
| C06-F-04 | P4 | Unused `guest.promotion.ready` rule in `realtime.gateway.ts:491`. | Safe cleanup candidate in future milestone. |
| C06-F-05 | P4 | Outdated test group label `"stays until M3C"` in `legacy-first-order.int.test.ts:250`. | Cosmetic; leave untouched to preserve gate matcher. |
| C06-F-06 | P4 | Floor label `"Not yet verified"` in `WaiterFloorPanel.tsx:13`. | Optional copy polish (owner decision; `"No phone yet"` would be clearer). |

## Open Owner Decisions
1. **Commit & freeze authorization:** Authorize single local commit of the exact 29 candidate files (`58135f3dbfef3f6053fbab9c4f0dd2fcf1d56c187edb3ae173223046f1f2170c`) on `Trupesh2` and internal M3C freeze (NON-DEPLOYABLE).
2. **Optional P4 copy (`C06-F-06`):** Keep `"Not yet verified"` for now or schedule rename to `"No phone yet"` in M3F.
