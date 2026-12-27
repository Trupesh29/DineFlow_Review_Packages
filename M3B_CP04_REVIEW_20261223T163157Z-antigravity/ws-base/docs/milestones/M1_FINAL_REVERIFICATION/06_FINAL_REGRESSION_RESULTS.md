# Final regression results

All results below are independent runs at HEAD `534d7911aa46fd3f15a64bbf56f6b08c4189d8b6` on 2026-12-13. See [sanitized command evidence](evidence/command-results.md).

| Command | Runtime | Exit | Result |
| --- | --- | ---: | --- |
| `pnpm typecheck` | Host Node 24.13.1 | 0 | Workspace typechecks passed |
| `pnpm lint` | Host Node 24.13.1 | 0 | No errors |
| `pnpm build` | Host Node 24.13.1 | 0 | Shared/API and independent Guest/Operations builds passed |
| `pnpm test` | Host Node 24.13.1 | 0 | API 15, Guest 1, Operations 1; **17 passed** |
| `pnpm test:int` | Host Node 24.13.1, test DB 5435 | 0 | Health 3 and auth 13; **16 passed**, none skipped |
| M1A `pnpm test` | Host Node 24.13.1 | 0 | API 2, Guest 1, Operations 1; **4 passed** |
| M1A API `test:int` | Host Node 24.13.1, spike DB 5433 | 0 | **3 passed**, including real REST write/read |
| Frozen install | Isolated Node 24.24.0 | Interrupted | Lockfile current; only 7/517 packages downloaded; no app run |
| Four Playwright specs | — | NOT RUN | No independently started browser/proxy harness |
| Empty-DB migrations, HTTPS, restart | — | NOT RUN | No verified disposable DB/harness |
| Remote CI | — | NOT RUN | No remote push or CI execution |

The M1A integration suite does not test Socket.IO notification, failed-write suppression, reconnect/refetch or restart persistence. Those remain historical claims, not new execution evidence.
