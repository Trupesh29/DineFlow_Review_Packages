# Public Exposure, Privacy, and License Review

## Scan Scope & Limitations
- Inspected `git ls-files` (`0` `.env` files tracked; only `.env.example` in root and `engineering/spikes/m1a/`), `git grep` across tracked/reachable blobs, `1,926` reachable text blobs (`<=2 MiB`), `docs/design/visual-atlas.html` (`7.61 MiB`), and `181` commit/tag messages + author metadata.
- **Limitations:** No external scanner installed; `421` binary PNG/font blobs were not OCR-scanned.

## Redacted Findings Summary
| ID | Classification | Path / Scope | Details & Remediation |
| --- | --- | --- | --- |
| **EXP-01** | **Confirmed Safe** | `.env*` | Only `.env.example` tracked; `.env` is gitignored and untracked. |
| **EXP-02** | **Synthetic Placeholder** | `apps/api/src/modules/auth/tests/auth.int.test.ts` (and earlier `src/auth/`), `health.unit.test.ts`, `scripts/dev/load-local-env.test.mjs` (`14` historical blob hits) | Forged test cookie strings (`df_staff_session=invalid_token_value...`) and fake `postgresql://user:pass@host/db` / `127.0.0.1:5435` test fixtures. Safe. |
| **EXP-03** | **Low Privacy Risk** | Commit metadata + `README.md` / `docs/` | Reachable commits include author email (`trupeshhingrajiya599@gmail.com`) and Windows local paths (`F:\DineFlow\...`). Disclose and confirm owner consent for public repo. |
| **EXP-04** | **Licensing Gap** | Root directory (`LICENSE` absent) | No `LICENSE` file exists in root. Public GitHub repo without a license defaults to all-rights-reserved; confirm team/university permission before push. |
| **EXP-05** | **Untracked Business Asset** | `Ramanam_Menu.pdf` (`9.79 MiB`, untracked) | Not imported by code/tests/seed; keep **excluded/local** unless redistribution permission is confirmed. |
| **EXP-06** | **Tracked Historical Evidence** | `docs/milestones/M2F_FINAL_ACCEPTANCE/evidence/.../error-context.md` (already committed) | Contains Playwright DOM snapshots and test source snippets; no real credentials/keys detected. |
