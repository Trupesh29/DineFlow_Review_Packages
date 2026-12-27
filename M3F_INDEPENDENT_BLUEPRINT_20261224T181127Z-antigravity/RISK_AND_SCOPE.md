# Risk, Scope & Limitations

- **Risk classification:** CP15 `R1`, CP16 `R1/R2`, CP17 `R1`, CP18 `R3`.
- **Independent adjustments vs Claude draft:**
  1. Upgraded `M3F-N-02` from P2 → **P1** (shared-device session exposure on failed sign-out).
  2. Added **durable local logout-lock marker** (origin-scoped, no credentials) to CP17 state machine for reload-while-offline safety.
  3. Specified explicit `crypto.randomUUID()` + parameterized `$queryRaw` for `INSERT ... ON CONFLICT (restaurant_id, receipt_number) DO NOTHING`.
- **Out of scope:** Migrations, contract changes, dependency changes, backend logout changes, receipt format changes, hosting, cutover, load testing, full M1/M2 gates (retained in M3G).
- **Limitations:** Strictly read-only source review. **No runtime tests, no DB connections (`db fingerprints: NOT_RUN`).** `Software Engineering Intelligence` skill is not installed in this environment.
