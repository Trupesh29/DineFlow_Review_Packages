# Targeted reference ledger (PUB-04E.3)

No raw payment references, table identifiers, display codes, IP addresses, profile names or emails are reproduced here. Indexes refer to the PUB-04D3 owner-decision ledger. "HEAD+tags" means the objects reachable from HEAD `9ce0f7c` plus the 10 annotated tags: 4,361 objects in total.

## 1. Typed external payment references (4 images): **VERIFIED_SYNTHETIC**
Method:
- The four blobs were extracted locally and read at native resolution (1440×900 and 390×844).
- The visible value was transcribed and compared exactly with the literals in `tests/e2e/m2e-billing-settlement.spec.ts`, **at the commit that added each screenshot**.
- Only true/false results were recorded. No provider lookup was made.

| Index | Blob | Path | Visible method / table | Exact match to committed literal | Spec revision checked | Classification |
|---|---|---|---|---|---|---|
| 151 | c88c0a04ee1f | docs/milestones/M2E/screenshots/m2e-cashier-card-payment-1440.png | External Card, T3 | yes, the spec's CARD literal (used only in this spec) | f13b609 | VERIFIED_SYNTHETIC |
| 165 | b9118f4911a0 | docs/milestones/M2E_CORRECTION/screenshots/m2e-cashier-card-payment-1440.png | External Card, T3 | yes, CARD literal | 691bd8a (spec identical to HEAD) | VERIFIED_SYNTHETIC |
| 172 | fc57de61d37e | docs/milestones/M2E_CORRECTION/screenshots/m2e-cashier-upi-payment-390.png | External UPI, T2 | yes, the spec's UPI literal (used only in this spec) | 691bd8a | VERIFIED_SYNTHETIC |
| 183 | 486daaa387f1 | docs/milestones/M2E_FINAL_ACCEPTANCE/screenshots/m2e-card-payment-after-t2-1440.png | External Card, T3; screen shows ₹924.00 collected after T2 | yes, CARD literal | 81140a7 | VERIFIED_SYNTHETIC (value) |

Both literals are descriptive demo strings that contain a scheme label. They first appear in committed tests at `a760cc4` (2026-12-15), and no other tracked file contains them.

**Index 183, capture provenance (inferred, not proven):**
- No committed script in any revision writes this filename.
- The frame shows exactly the state the spec produces at step 14 (T3 External Card, the CARD literal typed, ₹924.00 already collected after T2), with a different order ID. That is consistent with the spec's `m2e-cashier-card-payment-1440.png` output being copied under a new name into the final-acceptance package.
- Because the **value** is an exact committed fixture, the reference is not sensitive, whoever renamed the file.
- **Remaining human question (optional, not blocking):** who renamed the file.

## 2. Guest-table locators (12 images) and text copies
**Source facts** (re-confirmed):
- `generateQrIdentifier()` returns `tbl_` plus 12 random bytes in base64url. `seed.ts` uses the same scheme, and no fixed id is committed.
- `/guest/table/:qrId` grants guest **browse** access to one table. Ordering requires a separately issued PROVISIONAL credential that staff must approve.
- `rotate-qr` replaces the id.

**Capture provenance:** each locator screenshot is produced by a committed E2E spec:
- `tests/e2e/m2a-owner-config.spec.ts` writes `m2a-owner-tables-*`;
- the M2G/M2H responsive specs write `resp-owner-1920`;
- the R03 committed runs ran under the verification harness.

The harness (`scripts/verification/harness-lib.mjs`; `DROP DATABASE … WITH (FORCE)` since `150cb16`, 2026-12-13 11:46) creates a uniquely named, run-owned database on the isolated test Postgres service and drops it at cleanup.

| Index | Run evidence | Invalidation evidence found in committed records |
|---|---|---|
| 97, 98 | M2A (`798be45`, 2026-12-13) | **None specific** |
| 100, 101 | M2A independent acceptance | Yes: report states the `dineflow_verify_m2a_*` audit databases were dropped |
| 110, 111 | M2B independent acceptance | Yes: README says both audit databases were dropped; read-only checks found none remaining |
| 303 | M2G | General statement only (run-owned databases); no drop line for this run |
| 314 | M2G final consolidated (`20261217T191153Z-codex`) | General statement: "unique run-owned databases on the isolated test Postgres service" |
| 325 | M2H | **None specific.** The M2H register also records one *unrelated* orphaned verify database from an interrupted run. |
| 331, 353, 354 | R03 committed runs (`dineflow_verify_m1a/m2w_20261214…`) | R03 readiness verdict says the run-owned review database was removed; there is no per-run drop line for these exact run IDs |

**Classification:**
- **Synthetic origin: demonstrated.** The ids are random per seed and were created in disposable test databases.
- **Invalidation: partially documented.** It is proven for 4 of 12 images (100, 101, 110, 111) and **unproven** for the other 8.
- A **design** property (drop at cleanup) is not proof that each database was actually dropped. No database was queried.

**New text exposure (not covered before):** 15 distinct table ids appear 49 times in **16 committed text files** under `docs/milestones`:

| Folder | Files |
|---|---|
| M2E_FINAL_ACCEPTANCE | 1 |
| M2E_INDEPENDENT_ACCEPTANCE | 1 |
| M2F_FINAL_ACCEPTANCE | 4 |
| M2F_FINAL_INDEPENDENT_CLOSURE | 1 |
| M2F_STATION_SCOPE_TARGETED_CLOSURE | 2 |
| M2G | 4 |
| R03_INTEGRATED_REVIEW | 3 |

Three of those files contain full `/guest/table/` links. These come from the same disposable-run mechanism, and the same classification applies.

**Risk:** low. An id only resolves against the specific database that issued it. That would be a local, isolated test container, and if it still existed it would only allow browsing a test menu. Unproven invalidation stays **open** under the owner's standard. Options: accept it as a documented limitation (strategy A), or exclude or redact these items (strategy B).

## 3. Provisional guest display codes (6 images) and text copies
- `generateCorrelationRef()` produces `DF-` plus 4 characters from a 32-character alphabet (about 1 million values).
- The code is display-only. It is never used in a `where` lookup, and the guest credential is stored as a SHA-256 hash, so **the code has no authentication significance**. Design TTL: PROVISIONAL 15 min, APPROVED 8 h.
- **Producers:** `tests/e2e/m2c-ramanam-acceptance.spec.ts` (M2C: 123, 124, 130, 131; indexes 124 and 131 are history-only versions) and the R03 committed run (362, 363).
- **Text copies:** 6 occurrences in 5 committed docs files.

**Classification:** synthetic, test-generated display codes with no authentication value. Expiry is unproven but immaterial, because the code grants nothing. Recommend accepting; low risk.

## 4. Other reference-like text (counts only; HEAD+tags, 1,928 text blobs)
| Pattern | Occurrences / files / distinct | Assessment |
|---|---|---|
| Non-demo email addresses | 4 / 1 / 1 | A connection-string-style token in `apps/api` (domain `prod.db`), **not a person's email**. Commit metadata emails are covered in the rights and consent matrix. |
| Private IPv4 (non-loopback) | 107 / 36 / 11 | 3 home-LAN style (`192.168.x.x`), 5 Docker bridge range (`172.16–31`), 3 `10.x`. Mostly in `docs/milestones` logs. Low risk; owner decision. |
| Windows user-profile path | 14 / 8 / **1 profile name** | **Corrects PUB-04E**, which reported 0 because of a pattern-escaping error. Files: `M2F_STATION_SCOPE_TARGETED_CLOSURE/evidence/{batch-a,batch-b1-int,batch-b2-e2e,verify-m1}.log`, `M2G/evidence/final-16.log`, `M2H/FINDINGS_MATRIX.md`, `M2H/KNOWN_LIMITATIONS.md`, `engineering/spikes/m1a/docs/M1A_ENVIRONMENT_AUDIT.md`. Exposes the local Windows account name. Owner decision. |
| Any Windows absolute path | 316 / 107 / 6 roots | Mostly `F:\DineFlow` workspace paths. Low risk; owner decision. |
| Indian-mobile-like 10-digit numbers | 76 / 43 / 19 | None is in a phone, mobile, tel or contact context. All appear in ID or number contexts (for example run or order numerics). Classified as not phone numbers by context; not proven individually. |
