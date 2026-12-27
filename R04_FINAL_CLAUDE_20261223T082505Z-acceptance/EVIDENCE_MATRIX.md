# R04 evidence matrix

Candidate `469ebadd5271a622ea0c83f8c7517f015b1380f7` / tree `284ee972d84b48176e9d109fd016647cebba7f14`.
Classes:
- **IND**: independently executed by Claude.
- **IMPL**: implementer-only.
- **DB**: DB-corroborated, read-only.
- **OWN**: owner-attested.
- **SCR**: screenshot observed by ChatGPT; not stored locally, no copy made.
- **NT**: not tested.

## Technical acceptance (R04_I_CLAUDE_20261223T060253Z-independent)

| Item | Class | Evidence |
|---|---|---|
| typecheck / lint / unit (API 34, ops 13, guest 69) | IND | R04_I_CLAUDE logs, exit 0 |
| test:int 69/69; build; TLS 18/18 | IND | R04_I_CLAUDE logs |
| Decisive Dosa reconcile: 2→3 orders, 26000→39000 paise, one Dosa line added, zero delta over 14 tables during the check | IND | `evidence/decisive-independent*`, 15/15 |
| No-Web-Locks fallback; late original refused 409 `SUBMISSION_VOIDED` | IND | nolocks 3/3 |
| POS table switch; notices responsive | IND | pos-switch 5/5, notices 6/6 |
| Prior-review section groups g1–g4 | IND | 48/48 |
| R04-H data/UI/realtime/financial re-checks | IND | verify-* PASS; L01 19950; FIN-01 NO_CHARGE |
| `pnpm verify:m2` run `20261223T062045Z-6d4ad1f4` | IND | exit 0; 49 fresh / 1 mixed / 1 deferred / 1 manual; `acceptanceEligible:true`; 0 gaps |
| Financial reconciliation in gate | IND | 301500 / 57000 / 244500 / 6113 / 6113 / 256726 paid, 9 receipts, discrepancy 0 |
| m2f_upgrade REUSED_VALID | IND (justified) | no prisma/migration change since 3a434b0 |
| 8-run injected-latency M2F stress | **IMPL only** | Not executed by any independent reviewer. Not claimed. |
| Implementer gate manifests on 469ebad and 08d8c29 | IMPL | Both PASS, so the gate alone does not discriminate the fix; the decisive browser probe does |

## A13 (this package)

| Item | Class | Evidence |
|---|---|---|
| Mechanism and classification of the sign-out 401s | IND | `A13_DIAGNOSIS.md`, `evidence/a13-probe.json` (run 2), `evidence/a13-deeplink.json` |
| Same shape in Skydive for every role | IND (log read) | `R04_HANDOFF_ENV…/runtime/api.log`: 17 logouts |
| Run 1 probe defect (preserved) | IND | `evidence/a13-probe-run1-failed-probe-defect.json` |

## Owner physical phone test, T3 over LAN HTTPS 10.214.128.35:8463 (R04_HANDOFF_ENV)

| Step | Class | Evidence |
|---|---|---|
| QR scan; ordering blocked while the table is inactive | OWN | owner-attestation.md (consistent with T3 opening at 08:00:01Z) |
| Activation; 1 Plain Dosa; waiter confirm; auto-promote | DB + OWN | visit fb7c14db…, ORD-080050-250, promoted 08:01:20.741Z |
| WATER request | DB + OWN | a4879c58…, COMPLETED 08:02:10.318Z |
| Dosa station; ready; served | DB + OWN | task 97eceaa0…, served 08:05:14.471Z |
| Bill request; totals ₹130 + 3.25 + 3.25 = ₹136.50 | DB + SCR | 75abcf07… COMPLETED 08:07:22.902Z; finalized 08:08:08.769Z |
| Cash settlement 13650 / tender 15000 / change 1350; receipt RCP-20261223-9E154B | DB + SCR | payment eb889a75…, receipt 7b24b834… |
| Close; CLEANING→AVAILABLE; rescan; old guest denied; new visit is empty | DB (partial) + OWN | revoked SESSION_CLOSED_SETTLED 08:12:31.443Z. New OPEN 7a41c2e7… at 08:14:34.176Z with 0 orders and 0 credentials. The AVAILABLE state is inferred. "Old guest denied" and "empty cart" are owner-attested only |
| Lost-response recovery, browser close/reopen during the warning, residual-cart branches, duplicate-settlement refusal | **NT (phone)** | Covered only by the IND browser probes above |

Notes:
- I did not re-query `dineflow_verify_r04env_0656`. The container is stopped, and restarting it was not needed.
- The DB facts above are Antigravity's read-only extract (`t3-db-corroboration.json`).
- Its aggregates agree with `post-phone.dump`'s independently hashed TOC counts: orders 4, sessions 6, payments 2, receipts 2.

## Manual disposition: M2-UX-02 (proposed wording)

> M2-UX-02 is **PARTIALLY SATISFIED by owner physical test on 2026-12-23**.
>
> **Scope:**
> - One Android phone on a phone hotspot, using a self-signed local HTTPS certificate.
> - One table (T3), one QR guest and one item.
> - The full core lifecycle: order, service request, kitchen, serving, bill, cash settlement, closure, turnover.
>
> **Limitations:**
> - Lost-response, close/reopen, residual-cart and duplicate-settlement branches were not exercised on the phone (verified in desktop Chromium only).
> - Screenshots were not retained locally.
> - Some steps are owner-attested only.
> - No accessibility, screen-reader or contrast certification.
> - No production-network or production-certificate claim.

## Still open, not claimed

- Formal screen-reader pass and full-palette contrast audit: MANUAL_PENDING.
- G05-REQ-11: `DEFERRED_APPROVED` to M4 (`docs/milestones/M2H/APPROVED_DEFERRALS.md`). M2E-F03 is CLOSED (M2E_FINAL_ACCEPTANCE).
- Full visual polish and production readiness: out of scope. Not claimed.
