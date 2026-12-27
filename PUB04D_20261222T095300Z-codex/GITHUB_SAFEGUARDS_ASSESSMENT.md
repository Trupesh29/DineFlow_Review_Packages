# GitHub safeguards and cost assessment

Independently observed: public repository identity, default main and exact remote main SHA. The public Actions workflow-list API returned 200 and zero workflows on remote main, consistent with its tree containing no workflow file. The candidate has one workflow, ci.yml, triggered by main push and pull requests. Direct feature-branch and tag publication would not match its push branch filter or create a PR. This does not prove administrative Actions disablement or guarantee zero future runs.

Public API returned 401 for Actions permissions, branch protection and vulnerability-alert endpoints. Main force-push/deletion protection, secret/push protection, read-only workflow permissions, external contributor approval, seven-day retention, zero paid budgets and exhausted Actions storage remain owner-reported, not independently verified.

The candidate workflow calls pnpm test:int. Its integration runner expects a named Docker test container that the workflow's PostgreSQL service setup does not create. Hosted CI compatibility is deferred before later main or PR use. No workflow executed in this review.

Unique reachable blob payload: 60.17 MiB, largest 7.61 MiB, zero blobs 50 MiB or larger, zero LFS pointers. Ordinary Git publication and Actions artifact storage/billing are distinct. Atomic support is unverified and must be checked in separately authorized PUB-05.
