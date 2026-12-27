# Infrastructure and Reproducibility

## Environment and ownership

Verification used authorized local Docker and PostgreSQL resources. Every M2E-specific probe provisioned a uniquely named run-owned disposable database. The successful browser runner also owned its API process and unique Nginx container. The zero-total and manager probe manifests show successful cleanup of all owned resources.

The interrupted earlier M2E attempt was checked by its run ownership marker and only that run-owned database/container/process was removed. Existing pre-existing disposable databases were preserved. Persistent development databases were not mutated. The Ramanam menu PDF and historical R03 evidence were left untouched.

## Reproduction identifiers

- M2E happy path: 20261215T052655Z-77ce5b73
- Focused M2E integration: 20261215T060124Z-fe9ad356
- Zero-total probe: 20261215T061510Z-ede61028
- Manager workspace: 20261215T062355Z-3b4cd23a
- M1 baseline: 20261215T052854Z-ab20c3dc

## Evidence

The M2E and M1 run manifests are copied to evidence/manifests/. Command logs, probe source and probe results remain under evidence/independent-20261214T1957Z/. Selected browser screenshots are copied without changing their originals. The M2E successful manifest records finalStatus PASS and cleanup of the process, unique proxy container and owned database.

## Limits

The complete direct pnpm test:int invocation had one failing run before the later passing verification harness; see the captured failure and the passing focused M2E suite. This is a repeatability limitation to monitor, not a reason to reopen previously accepted M2B findings.
