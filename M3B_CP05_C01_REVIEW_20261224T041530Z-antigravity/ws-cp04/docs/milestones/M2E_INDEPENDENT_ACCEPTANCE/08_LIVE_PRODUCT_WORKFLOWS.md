# Live Product Workflows

## M2E committed Ramanam browser run

Run 20261215T052655Z-77ce5b73 passed the committed pnpm verify:m2e:ramanam command. It used a unique disposable database and a proxied local application. The browser exercised cashier bill review/finalization/payment and guest receipt display, including CASH, UPI_EXTERNAL and CARD_EXTERNAL. It captured 15 original browser screenshots.

Database proof after the workflow: three bills SETTLED, three current revisions, three EFFECTIVE payments, three receipts, and separate T1/T2 totals. T1 cash settlement was 74,550 minor units against 80,000 tender, with 5,450 change. T2 UPI was 17,850. The T1+T2 collection summary was 92,400. The harness removed one API process, its unique Nginx container and the owned database; finalStatus was PASS.

## Other required regressions

- M1 workflow and M1A realtime/browser run: pnpm verify:m1 passed, including patched Node 24.24.0, browser HTTP/HTTPS checks and guest-to-operations realtime/reconnect persistence.
- Populated migration upgrade: all eight committed migrations applied to a disposable database; baseline seed data and migration history checks passed.
- Ramanam seed verification: rerun passed with 106 menu items and 16 categories.
- M2C Ramanam flow: rerun passed with three orders and four service tasks.
- M2D Ramanam connected operations: rerun passed with four orders, five ready/served tasks, two open bills and cleanup.
- M2A/M2B/M2C browser regression: rerun passed 4/4 tests.
- R03 owner responsive check: rerun passed at seven viewport widths.

Failed first attempts and their successful reruns are retained in the logs. They were caused by timeouts/readiness races and did not produce persistent mutations. The one direct full integration suite run also failed; details are in 09_TEST_EXECUTION_AND_COVERAGE.md.

## Zero-total workflow

The separate disposable probe is intentionally outside the happy-path committed E2E. It demonstrated the unsafe terminal state and is recorded in evidence/independent-20261214T1957Z/probes/zero-total-20261215T061510Z-ede61028.json.
