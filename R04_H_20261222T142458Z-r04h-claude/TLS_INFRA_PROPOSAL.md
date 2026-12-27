# Proposal: remove the per-run OpenSSL download from the M1 HTTPS stage (infrastructure only)

**Status: PROPOSAL, NOT IMPLEMENTED.** Awaiting owner approval. Commit `4aba0be` and all protected
resources are untouched.

## 1. Problem

In `scripts/verification/verify-m1.mjs`, stage 5 (lines 526–535) creates the disposable HTTPS
certificate like this:

```
docker run --rm -v "<runtime>/tls:/tls" nginx:alpine sh -lc "apk add --no-cache openssl … && openssl req -x509 … && openssl … | base64"
```

`nginx:alpine` has `libssl` but **not** the `openssl` CLI, so every run downloads it from
`dl-cdn.alpinelinux.org`. Under the current degraded container network, this step alone failed the
M2 gate after the 3/3 HTTP E2E tests had passed.

The certificate material is consumed in three places, and none of them changes under this proposal:
- Nginx `:8443` (`ssl_certificate`, `ssl_certificate_key`).
- Chromium, via `--ignore-certificate-errors-spki-list=<sha256 SPKI pin>`. This pins only this one key; it does not ignore all errors.
- Node / Playwright, via `NODE_EXTRA_CA_CERTS=<cert.pem>`.

Then `tests/e2e/https-m1fc.spec.ts` asserts Secure+HttpOnly cookies, refresh persistence, CSRF
logout, cookie clearing and unauthorized rejection over real TLS.

## 2. Options considered

| Option | Network per run | New deps | Change size | Verdict |
|---|---|---|---|---|
| **A. Host OpenSSL, same commands, plus an independent Node validation of the result** | none | none (OpenSSL 3.5.5 ships with Git for Windows, already required for this Windows toolchain) | about 40 lines in one function | **Recommended** |
| B. Prebuilt local verification image (`nginx:alpine@digest` + `openssl`) | none after the first build | new Dockerfile, image lifecycle and digest pinning | larger | Not now: the first build needs the same failing download, and Alpine repos drop old package versions, so it isn't truly reproducible |
| C. Generate X.509 in pure Node | none | none | about 120 lines of hand-written ASN.1/DER | Rejected: Node 24 has no certificate-creation API (`crypto.createCertificate` doesn't exist); custom DER encoding is avoidable crypto risk |
| D. Commit a long-lived test cert and key | none | none | small | Rejected: it weakens the control (static key in Git, long validity, no per-run freshness) |

## 3. Recommended solution (Option A)

**One function change, in `scripts/verification/verify-m1.mjs` only.** It replaces the
`docker run … apk add openssl …` call with `generateVerificationTls(tlsDir)`:

1. **Locate OpenSSL, failing closed.** Use `DINEFLOW_VERIFY_OPENSSL` if set, else `openssl` on `PATH`,
   else `C:\Program Files\Git\usr\bin\openssl.exe`. Require major version 3 or later. If none is
   found, stop the stage with a clear error. There is **no silent fallback** to the download path,
   and nothing is skipped.
2. **Generate, with identical parameters to today:** `req -x509 -newkey rsa:2048 -nodes -days 1
   -subj /CN=127.0.0.1 -addext subjectAltName=IP:127.0.0.1,DNS:localhost`. Call it via
   `execFileSync` with an argument array (no shell, no MSYS path mangling) and write into the same
   run-scoped `tlsDir`.
3. **Validate independently in Node** (new assertions; this strengthens the step). Use
   `X509Certificate` to require all of the following, or fail:
   - RSA, 2048 bits or more.
   - Self-signed, and the signature verifies.
   - The private key matches the certificate.
   - `checkIP('127.0.0.1')` and `checkHost('localhost')`.
   - Validity of 24 h or less, and currently valid.
4. **Compute the pin twice and require equality:** the OpenSSL pipeline result, and the SHA-256 of
   `cert.publicKey.export({type:'spki',format:'der'})` in Node.
5. **Record provenance in the M1 manifest:** the OpenSSL path, version string and binary sha256; the
   cert fingerprint, validity window and pin. **Never the private key.**
6. Everything downstream (Nginx config, SPKI pin flag, `NODE_EXTRA_CA_CERTS`, HTTPS spec, cleanup
   of `tlsDir`) stays **byte-for-byte unchanged**.

**Feasibility, proven in scratch (outside the repo, then deleted), no network, 287 ms:** OpenSSL 3.5.5
produced `CN=127.0.0.1`, SAN `IP Address:127.0.0.1, DNS:localhost`, RSA 2048, self-signed and
verified, key matching, 24 h validity, `checkIP`/`checkHost` OK, and **identical pins** from OpenSSL
and Node.

## 4. Git and provenance handling

- The gate requires a clean tracked tree and builds the API from committed `HEAD`, so the change must
  be a **separate infrastructure commit** on top of `4aba0be` (proposed: on `fix/r04-h-correction`,
  or on a sibling branch if you prefer to keep that branch product-only).
- **Proof of no product change:** `git diff --stat 4aba0be <new> -- apps packages tests infrastructure`
  must be empty. Only `scripts/verification/**` may change.
- Commit `4aba0be` stays the R04-H correction candidate. The gate result is reported as
  "harness `<new>` verifying product tree identical to `4aba0be`".
- No push, no tag movement, no dependency or lockfile change.

## 5. Risks

| Risk | Mitigation |
|---|---|
| Host dependency on OpenSSL (portability to a machine without Git for Windows) | Fail-closed discovery with an explicit override variable; provenance records which binary was used. Option B can be added later for CI. |
| Different OpenSSL build (host 3.5.5 vs Alpine's) | Same commands and parameters; the Node validation asserts the properties that matter, whatever the build. |
| Windows path or argument quoting (`-subj /CN=…` mangled by MSYS) | `execFileSync` with an argument array, never a shell; proven in scratch. |
| Harness change perceived as weakening verification | No assertion is removed or loosened; Node-side checks are added; the HTTPS E2E spec, Nginx TLS config and SPKI pinning are unchanged. Negative-control tests prove fail-closed behaviour (§6). |
| Residual network dependency elsewhere | Stage 2 and the M2G API runtime run `corepack prepare pnpm@…` without a persistent `COREPACK_HOME`, so they may still download pnpm. They passed in the failed run; flagged only, not changed in this proposal. |
| Previous M1/M2 evidence comparability | Historical evidence stays immutable; new runs record the new provenance fields. |

## 6. Verification requirements (all must pass before the gate rerun counts)

1. **Unit / negative controls** (new `scripts/verification/m1-tls.test.mjs`, run in the existing
   `m2_unit_and_negative_controls` stage):
   - happy path: cert properties and pin equality;
   - missing OpenSSL → throws (fail closed);
   - OpenSSL major version below 3 → throws;
   - a tampered cert (wrong SAN, key mismatch, validity over 24 h) → each throws;
   - a pin mismatch → throws;
   - the private key never appears in the manifest or log output.
2. **Static:** `pnpm typecheck`, `pnpm lint`, `node --test scripts/verification/**/*.test.mjs`.
3. **Diff guard:** product tree identical to `4aba0be`; only `scripts/verification/**` changed.
4. **Full official gate:** `pnpm verify:m2` on the new commit, unchanged profile (`acceptance`), all
   stages:
   - M1 stage 5 must show HTTP 3/3 and HTTPS `https-m1fc.spec.ts` passing over the pinned TLS;
   - all M2 stages run (altorder, m2g concurrent master, responsive/a11y, m2f upgrade, m2d/e/f
     browser, m2g isolated scenarios);
   - `post_run_reconciliation` PASS.
5. **Post-run:** dist restored and verified against `dist-before.sha256`; protected fingerprints
   identical; tags, original branch and untracked inventory unchanged; no TLS key left outside the
   run-scoped cache directory.

## 7. Decision requested

Approve Option A as specified: one harness function plus its negative-control tests, in a separate
infrastructure commit on top of `4aba0be`, followed by the full official M2 gate.
