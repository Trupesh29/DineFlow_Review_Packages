# Handoff for independent acceptance

Nothing is committed or staged. Base d4c46dd; candidate `b8d60133a0a20c7d8c6403b2563bbf989e7817da106e4f5aa3e45c221d28b68e` (39 modified, 15 added). Verify: `node tools/candidate.mjs`. Patch: `evidence/candidate-complete.patch`.

## Reproduce
Work in a fresh copy with a frozen install. Never point anything at a protected database.

| What | Command |
|---|---|
| Suite, repository runner | `node scripts/verification/run-int-tests.mjs` |
| Enforced order | `node tools/int-order.mjs <copy> <out> all` or `all-reversed`, or file names |
| Pairs, alone, planted faults, races | `bash tools/final-int.sh <copy> <scratch copy>` |
| Gate | `M3B_QR_DECODER=… node scripts/verification/m3/verify-m3b.mjs --out <dir> --repository F:/DineFlow` |
| One planted gate fault | `… verify-m3b.mjs --plant=leftover` |
| M2 specs, T1 to T8, stale page, preflight | `bash tools/final-browser.sh <built copy> <guest build of d4c46dd> <decoder>` |
| Matrix, parity, documents | `node tools/matrix.mjs`, `parity.mjs`, `parity-matrix.mjs`, `docs-proof.mjs` |

**Expect random failures** of about one test in some runs of `release-pending-orders`: HTTP 500 from the order-number collision (R04I-C-02). `node tools/classify-collision.mjs <run.json>` tells it apart from a real failure.

## Challenge these

| Workstream | Question |
|---|---|
| Route | Is anything read or stored before the 410? Is the text right for a page that repeats an order which did arrive? |
| Staff recovery | Can any sequence suggest POS while the order could still be accepted? Is it good enough that guidance comes only after Accept? |
| Fixtures | Does the guard compare enough fields? Does restore hide anything a test should notice? |
| Migration | Read the reasons in `ASSERTION_PRESERVATION_MATRIX.csv`, above all the three replaced tests |
| Preflight | Are five database rules enough? Is the listed mixed-line-ending checksum acceptable? |
| G06 | Is the added section "Orders left from before" within D5-4 and D5-7? |
| Gate | Can bad evidence get through? Are the bindings in the registry the right checks for each frozen test? |

## Must be run by you
C5-IND-01 (CP03 tests on a30c4a6: expect 26 of 28 to fail) and C5-IND-02 (QR 7, POS 9). My runs do not count for these. All 57 checks need your fresh run.

## Twelve decisions
All implemented as approved; see `OWNER_SCOPE_RECORD.md`. Seven author choices are in `IMPLEMENTATION_REPORT.md`.

## Ambiguities I resolved
1. C5-LEG-02 expects 410 or 403 for "malformed, oversized" bodies. Valid JSON of any shape or length gives 410. Text that is not JSON gives 400 and bodies over the size limit give 413, from the web framework, before any route. Nothing is written and there is no 5xx. I counted the check as passed and say so in its row.
2. C5-RED-03 predicted a failure that does not happen. I report the prediction as wrong and count the check as done, because it asks for "confirmed or reported as wrong".
3. "Repeat after failure": I allowed it only for collisions proven by the database log. If you disagree, C5-R01-01, 03 and 07 are failed.
