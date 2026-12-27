# Codex Final Acceptance Instructions

**Working Directory:** `F:\DineFlow`  
**Prerequisites:** Docker Desktop running (`desktop-linux` context), Node.js `>=24.13.1 <25`, `pnpm@11.29.1`, authorized access to Docker pipe and localhost ports (`3000, 3011, 3012, 5174, 5175, 5433, 5434, 5435, 8080, 8443`).

## Execution

```powershell
pnpm install --frozen-lockfile
pnpm verify:m1
```

- All 8 stages run automatically and propagate non-zero exit codes on any failure.
- Reusable `.verification-cache/pnpm-store` and `pnpm-cache` allow Stage 2 (`node:24.24.0-alpine`) to reuse cached tarballs without slow registry downloads.
- To rerun a single stage after an interruption: `pnpm verify:m1 -- --stage <1|2|3|4|5|7>`.
- Evidence log is written to `docs/milestones/M1_FINAL_CLOSURE/evidence/verify-m1-latest.log` and screenshots to `docs/milestones/M1_FINAL_CLOSURE/screenshots/`.
