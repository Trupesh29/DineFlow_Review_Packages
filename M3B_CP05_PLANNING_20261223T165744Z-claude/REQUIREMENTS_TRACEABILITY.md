# Requirements and precedence

Packages under `F:\DineFlow-Review-Packages`: **FZ** `M3A_FREEZE_20261223T110544Z-antigravity`, **M3A** `M3A_20261223T093930Z-claude`, **C3** `M3B_CP03_FREEZE_20261223T152704Z-antigravity`, **C4** `M3B_CP04_FREEZE_20261223T165026Z-antigravity`.

## Obligations, word for word

| Source | Text | Workstream | Checks |
|---|---|---|---|
| C4 `CP05_HANDOFF.md:6` | "Retire/disable `POST /guest/orders/initial` (`404`/`410`), migrate legacy test callers while preserving assertions, resolve outstanding legacy pending-order lifecycle safely, verify actual staff UI recovery, and confirm zero unverified-order stranding path remains." | WS1, 2, 3 | LEG, PEND, MIG |
| C4 `CP05_HANDOFF.md:7` | "Verify both suite execution orders and standalone execution, and demonstrate full relevant integration suite green before M3B freeze." | WS4 | R01 |
| C4 `CP05_HANDOFF.md:8` | "Copy `G06` into repository (do not edit `G03`) and replace older admission assertions per approved mapping." | WS5 | G06 |
| FZ `M3B_AUTHORIZATION_HANDOFF.md:10` | "Copy `G06` into repo (do not edit `G03`), update M2 admission assertions per replacement table, run M3B targeted gate (`M3-G-RES-01/02` against 95-table baseline), and stop for independent review." | WS5, 6 | GATE, RES |
| C3 `OWNER_DECISION.md:16` | "verify no unverified-order stranding path remains before M3B release" | WS2 | PEND-04 |
| M3A `REQUIREMENTS_REGISTRY.json`, M3-RES-02 | "M3 extends the M2 harness; missing, stale or skipped evidence fails the run" (P1, mandatory, M3B) | WS6 | GATE-01, 02 |
| M3A `M3A_VERIFICATION_PLAN.md` | "Assertions about CSRF, stale visits, old cookies, hijack, token secrecy, staff and guest separation, and row counts are carried over unchanged." | WS3 | MIG-01, G06-02 |
| Same | "The M2 gate uses these files, so its admission stages must be updated in the same milestone that changes the behaviour." | WS3 | MIG-02 |
| Same | "An open P0 or P1, any P2 the owner has not explicitly accepted, or a missing mandatory test blocks the freeze." | WS6 | all |

## Contradictions

| Subject | Text 1 | Text 2 | Precedence |
|---|---|---|---|
| Retired route | M3-I-ACC-06: "New first orders get 409 CLAIM_REQUIRED; a stored key still replays; reconcile still works". G06: "The first-order route serves only attempts already in flight" | C3 and C4: "`404`/`410`" | The later owner record. But it does not mention the test or G06, so **D5-1** settles it openly |
| Meaning of G06 | D-10 and FZ: the direct-claim record | `docs/blueprint/v0.2/DECISIONS.md`: open gate on hosting and versions | Both valid; **D5-7** |
| G06's status | Its text: "approved in principle", "PROPOSED TEXT" | FZ D-10: frozen; FZ `M3A_SUPERSESSION_MAP.md:11`: "Superseded by G06 (copied into repo during M3B…)" | Approved policy, final wording still to confirm: **D5-7** |
| M3 gate | Mandatory in M3B | Not in C4's three obligations and never built | The requirement stands until superseded: **D5-9** |
| Physical checks | Listed with M3B requirements (PH01 to 05) | Their own milestone is M3G | M3G |

No requirement text was missing. All quotations were compared with their sources by script.

## CP04 facts carried forward, not merged

Author: full API 166 of 166. Independent: **157 of 166, exit 1**. Red first, independent: 22 failed, 31 passed. Standalone 53 of 53. Race runs, independent: 460 of 460. Adapted T1 to T8: 8 of 8, **adapted**, not unmodified. QR and POS browser: author only.
