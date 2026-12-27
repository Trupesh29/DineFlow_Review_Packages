# Independent acceptance handoff (Codex)

**Candidate:** `72d1af49202b814451f3815f0b3b934964ded3cd`, local branch `fix/r04-h-correction`
(F:\DineFlow). Base of comparison: `9ce0f7c`. Do not push, tag or merge.

**Read:** this package, then the previous one
(`R04_H_20261222T142458Z-r04h-claude`: findings, financials, incident, TLS proposal).

**Please verify independently**
1. `git diff 9ce0f7c 72d1af4`, in three groups: product (`apps/`), tests (`tests/`, `*.test.*`),
   harness (`scripts/verification/`, README).
2. TLS harness (`595dec4`): no bypass of trust, SPKI pinning, hostname, key or validity checks;
   private key never logged; missing OpenSSL fails closed.
3. Spec changes (`72d1af4`): each is a wait on a real condition; no assertion weakened. Re-run the
   forced-race red/green using `evidence/repro/{red,green}` (copy under `.verification-cache/`, run
   with `tools/diag-m2f.mjs <label> --testdir <folder> --grep "Waiter queued cancel"`; the tools have
   this package's path hard-coded).
4. L01 invariant: an active BILL request blocks finalize; begin-checkout is the only completion path.
5. Judge F-CART and F-REQ severity and whether either blocks R04.
6. Your own `pnpm verify:m2` on `72d1af4`.

**Do not** recreate or present new data as the deleted original R04 audit DB.

**Host notes:** Docker containers' network to the Alpine CDN was unreliable today (the harness no
longer needs it). The login limiter returns 429 after many quick sign-ins.
