# DineFlow — M2G Independent Verifier Handoff

**Repository:** `F:\DineFlow`  
**Branch:** `feat/m2f-exceptions-closure`  
**Immutable Application/Test/Demo Candidate SHA:** `3a434b097b3581638b7743f019f360c9eda8f7e0`  
**Documentation Commit:** Commit immediately following `3a434b0` touching only `docs/milestones/M2G/**`

---

## Quick Verification Commands for Independent Review

Run against candidate commit `3a434b097b3581638b7743f019f360c9eda8f7e0` (all disposable verification DBs run on `127.0.0.1:5435` and clean up automatically):

1. Static & build gate:
   - `pnpm typecheck`
   - `pnpm lint`
   - `pnpm test`
   - `pnpm test:dev-config`
   - `pnpm build`
2. Safety & cryptographic ownership guards:
   - `node --test scripts/verification/harness-safety.test.mjs`
   - `node --test scripts/verification/m2g/verify-m2g-ownership.test.mjs`
3. PostgreSQL integration & upgrade suites:
   - `pnpm test:int`
   - `node scripts/verification/run-int-tests-altorder.mjs`
   - `node scripts/verification/verify-m2f-upgrade.mjs`
4. Ramanam browser E2E suites:
   - `pnpm verify:m2d:ramanam`
   - `pnpm verify:m2e:ramanam`
   - `pnpm verify:m2f:ramanam`
   - `pnpm verify:m2g:ramanam` (8-table concurrent Master Simulation `CP01`–`CP09`, `256726` paise across `9` receipts)
   - `pnpm verify:m2g:responsive` (24 cross-role viewports `320px`–`1920px`)
   - Individual isolated scenarios if desired: `pnpm verify:m2g:scenario -- T1` (through `T8`)
5. Foundation & interactive demo checks:
   - `pnpm verify:m1` (or isolated stages `--stage 1`, `--stage 2`, `--stage 4`, `--stage 5`, `--stage 7`)
   - `pnpm demo:ramanam:start` / `pnpm demo:ramanam:stop`

Note: Protected databases (`dineflow_ramanam`, `dineflow_dev`, `dineflow_test`, `dineflow_m1a_spike`), historical milestone evidence directories, `Ramanam_Menu.pdf`, and all 7 prior verified Git tags remain untouched.
