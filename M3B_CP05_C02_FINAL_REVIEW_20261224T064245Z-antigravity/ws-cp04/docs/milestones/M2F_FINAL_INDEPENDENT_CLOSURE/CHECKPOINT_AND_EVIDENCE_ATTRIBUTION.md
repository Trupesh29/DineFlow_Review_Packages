# Checkpoint and Evidence Attribution

## Git checkpoint

| Role | Commit |
|---|---|
| Frozen M2E foundation | `cd5ba1a3816d53c452b88ef05b960cc1f9656fdb` |
| Previous independent application/test checkpoint | `775a525402915b85fab1b1454509f747c7dbfbf2` |
| Latest corrected application/test/harness checkpoint | `b51d657526fa02198cdfe194fee37638aba5ebcc` |
| Correction evidence/docs checkpoint at audit execution | `efed3255781a48756105a2f8714785ba6f578c63` |

Branch: `feat/m2f-exceptions-closure`.

The `b51d657..efed325` tracked diff contains `docs/milestones/M2F_FINAL_CORRECTION/` only. Application code, tests, verification harness, migrations, `package.json`, `pnpm-lock.yaml` and `pnpm-workspace.yaml` are unchanged in that interval. Audit probes are under this new acceptance directory.

## Source attribution ledger

| Verification | Run | Result | Attribution |
|---|---|---|---|
| typecheck, lint, build, unit tests, dev-config tests, harness safety | fresh local commands; logs in `evidence/` | PASS: typecheck, lint, build, 36/36 unit tests, 7/7 dev-config, 12/12 harness safety | Executed on `efed325`; source tree was unchanged during the run sequence. |
| `pnpm test:int` | `20261216T130028Z-9d7d902e` | FAIL: M2A `beforeAll` timeout at 30 seconds; 7/8 files passed, 41 passed, 5 skipped | Fresh current-tree run. Runner manifest does not include a Git SHA; HEAD was `efed325` during execution. |
| Alternative-order integration | `20261216T130726Z-b8bfeb02` | FAIL: M2B test timeout at 5 seconds. M2F 5/5, M2E 5/5, M2D 4/4 and M2C 5/5 passed before it. | Fresh current-tree run; manifest omits SHA. Cleanup passed. |
| Populated M2E-to-M2F upgrade | `20261216T131303Z-d2debdc9` | PASS: populated records preserved, M2F migrations applied, cross-bill FK rejected | Fresh current-tree run; manifest omits SHA. Cleanup passed. |
| `pnpm verify:m2e:ramanam` | `20261216T131659Z-860f6595` | PASS: browser workflow and 3 settled bills/payments/receipts | Fresh current-tree run; manifest omits SHA. Cleanup passed. |
| `pnpm verify:m2f:ramanam` | `20261216T132117Z-a4895741` | PASS: browser workflow and expected T1/T2/T3 lifecycle totals | Fresh current-tree run; manifest omits SHA. Cleanup passed. |
| `pnpm verify:m1 --stage 7` | `20261216T132320Z-ecda4f4b` | PASS, manifest SHA `efed3255781a48756105a2f8714785ba6f578c63` | Exact current evidence checkpoint. Cleanup passed. |
| Complete `pnpm verify:m1` | `20261216T132925Z-82f8d2d8` | FAIL at Stage 2; manifest SHA `efed3255781a48756105a2f8714785ba6f578c63` | Exact current evidence checkpoint. Stage 2 did not finish its clean Node 24.24.0 install. Cleanup passed. |
| Prior complete M1 run | `20261216T122857Z-bf9e5220` | PASS, all required stages, SHA `b51d657526fa02198cdfe194fee37638aba5ebcc` | Earlier implementation run. Application/test/harness source is unchanged from `b51d657` to `efed325`, but this is not a fresh exact-SHA current run. |
| Prior M1 Stage 7 | `20261216T122513Z-b1cd2d10` | PASS, SHA `b51d657526fa02198cdfe194fee37638aba5ebcc` | Earlier implementation run; separate from the fresh exact-SHA Stage 7 PASS above. |
| F05 forged M1A contexts | `20261216T150104Z-3499a43e` | Both fabricated-proof cases passed all three tests | Fresh focused probe at `efed325`; unique disposable database, cleanup passed. |
| F04 delayed close response and historical UI | `20261216T144804Z-f864f630` | 2/2 browser probes passed as reproductions; row-level T3 proof captured | Fresh focused probe at `efed325`; manifest records exact SHA. Cleanup passed. |

The copied manifests are in [`evidence/manifests/`](evidence/manifests/). Logs and focused probe JSON are under `evidence/`. No result lacking a manifest SHA is described as SHA-attested.

## Preserved repository state

The six existing verified tags remain: `m1-foundation-verified`, `m2b-verified`, `m2c-verified`, `m2d-verified`, `m2e-verified` and `r03-verified`. No `m2f-verified` tag was created. The separate GitHub Actions storage branch was not changed. No remote push or hosted CI was performed.
