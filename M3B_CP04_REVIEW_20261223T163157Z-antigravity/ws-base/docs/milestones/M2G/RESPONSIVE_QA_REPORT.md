# M2G Responsive QA Report — Final

**Accepted source SHA:** `6a4a8da890d3a818154bc6830bd54cfe97249bd4`
**Run:** `20261218T100224Z-dfcdad96`
**Result:** PASS, 24/24.

The exact-source runner checked all approved role/viewport combinations: Guest 320/390/768; Waiter 320/390/768/1024/1440; Kitchen 768/1024/1440/1920; Cashier 390/768/1024/1440; Manager 390/768/1440; Owner 390/768/1024/1440/1920. All combinations passed overflow and focus checks.

Representative actions passed: Guest Orders-to-Menu navigation, Waiter occupied-table selection, Kitchen station selection, and Cashier transactions-to-checkout queue navigation. The report recorded zero page errors, unexpected console errors, and HTTP 5xx responses. The validated runner manifest reports cleanup of its owned API, Nginx container and database.

The accepted-source `responsive-qa-results.json` and manifest are copied under `docs/milestones/M2G_FINAL_CONSOLIDATED_ACCEPTANCE/20261217T191153Z-codex/machine-evidence/`. Eleven representative screenshots are committed under that directory's `screenshots/`. The complete original report and run artifacts remain under `docs/evidence/verification-runs/M2G_RAMANAM/20261218T100224Z-dfcdad96/`.

This is software browser coverage, not a complete accessibility audit and not a physical phone QR/LAN rehearsal. The latter remains the manual live-presentation prerequisite.
