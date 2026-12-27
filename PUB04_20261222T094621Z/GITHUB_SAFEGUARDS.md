# GitHub Safeguards & Workflow Assessment

- **Observed via GitHub API / `git ls-remote`:** Repository `Trupesh29/DineFlow29` (ID `1494150094`) is `public`, default branch `main` (`4847e4e1...`), not archived/disabled.
- **Owner-Reported Settings (Unverified Locally — `gh` CLI not installed):** `main` deletion/force-push protection, dependency alerts, secret & push protection, Actions disabled, 7-day retention, read-only workflow permissions, external contributor approval, `$0` paid budgets, exhausted Actions storage. Owner must confirm these in GitHub UI before `PUB-05`.
- **`.github/workflows/ci.yml`:** Triggers on `push: [main]` and `pull_request:`. Pushing `feat/m2f-exceptions-closure` + the `10` verified tags triggers **`0` workflows**. If `main` or a PR triggers `ci.yml` later, `pnpm test:int` will fail because `run-int-tests.mjs` calls `docker exec dineflow-postgres-test` (absent on `ubuntu-latest` `services: postgres:`). Do not edit or enable CI now.
- **Limits Note:** Ordinary Git push limits (`50 MiB` warn, `100 MiB` block) are separate from Actions storage; our `60.17 MiB` repo (`7.61 MiB` max blob) is well within Git limits.
