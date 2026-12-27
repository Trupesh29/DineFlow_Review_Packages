# What changed

39 files modified, 15 added, none deleted. Exact list and hashes: `SOURCE_CHANGE_MANIFEST.json`; complete patch: `evidence/candidate-complete.patch`.

| Area | Change |
|---|---|
| API | The first-order route answers only 410. Its service code, contract types and client method are removed |
| Guest page | Never sends a first order. An old unanswered one can only be checked. A phone still unverified from before gets access by pressing Start Ordering in the cart |
| Operations | Notice for orders that cannot be accepted; Refresh also refreshes it |
| Preflight | Waiting orders, live phones, migrations, database rules |
| Gate | Registry, runner, planted faults |
| Documents | G06 record, pointers, storyboard |
| Tests | 63 affected tests migrated; 20 API, 8 component, 4 preflight, 10 gate and 7 browser tests added |

**Test code stays out of the product.** Fixtures for old orders are in `apps/api/src/testing/`, which the build excludes, and refuse any database that is not marked as disposable. The browser fixture writes only to the suite's own database.

**Order of work.** Fixture isolation and m2e; tests migrated while the route was still open (all green except the two that expect the new answer); route closed; staff notice; preflight; G06; gate.

## Author choices to challenge
1. The 410 text: "This page is out of date and cannot send orders any more. Please reload this page and press Start Ordering." It does not claim that nothing was sent, because the page may be repeating an order that did arrive.
2. Staff guidance appears after Accept is refused, not before.
3. An unverified phone may press Start Ordering itself. Its old order then needs the staff recovery.
4. The preflight counts a phone as live only until its access runs out.
5. A withdrawn order is not suggested for POS.
6. The one known checksum with mixed line endings is listed in the preflight.
7. The gate compares four protected databases (95 tables), Docker and Git itself, read-only.
