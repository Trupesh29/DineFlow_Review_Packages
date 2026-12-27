/**
 * What M3B has to prove (M3-RES-02): every test the frozen M3A registry assigns to M3B, plus M3-I-SYNC-03, which the freeze
 * moved here, each bound to the exact checks that prove it. The counts are part of the contract: a check that disappears,
 * is renamed or is skipped makes the gate fail. This is only the M3B part; it replaces neither the M1 and M2 gates nor M3G.
 */

const API = 'apps/api/src/modules/';
const E2E = 'tests/e2e/m3b/';
const GUEST_SITE = 'https://guest.example.test';

/** Every file is run completely, and must contain exactly this many checks. */
export const SUITES = Object.freeze([
  { id: 'static', kind: 'static', files: { dependency: 5 } },
  { id: 'preflight', kind: 'node', files: { 'scripts/verification/m3/claim-transition-preflight.test.mjs': 9 } },
  { id: 'controls', kind: 'node', files: { 'scripts/verification/m3/verify-m3b.test.mjs': 10 } },
  {
    id: 'api-unit', kind: 'vitest', cwd: 'apps/api',
    files: { 'apps/api/src/config/guest-address.unit.test.ts': 17, 'apps/api/src/config/guest-claim-limits.unit.test.ts': 7 },
  },
  {
    id: 'guest', kind: 'vitest', cwd: 'apps/guest',
    files: {
      'apps/guest/src/lib/startOrdering.test.tsx': 22,
      'apps/guest/src/features/cart/GuestOrderRetry.test.tsx': 6,
      'apps/guest/src/features/cart/GuestOrderSettlement.test.tsx': 22,
    },
  },
  {
    id: 'operations', kind: 'vitest', cwd: 'apps/operations',
    files: {
      'apps/operations/src/features/waiter-pos/WaiterPosPanel.draftVisit.test.tsx': 19,
      'apps/operations/src/features/waiter-pos/WaiterPosPanel.lostAnswer.test.tsx': 7,
      'apps/operations/src/features/owner-config/TablesAndAreasPanel.test.tsx': 9,
      'apps/operations/src/features/waiter-floor/ReleasePhoneForm.test.tsx': 15,
      'apps/operations/src/features/waiter-orders/WaiterOrderInboxPanel.unverified.test.tsx': 8,
    },
  },
  {
    id: 'api', kind: 'vitest', cwd: 'apps/api', database: true,
    files: {
      [`${API}sessions/tests/guest-claim.int.test.ts`]: 28,
      [`${API}sessions/tests/retired-admission.int.test.ts`]: 18,
      [`${API}orders/tests/release-pending-orders.int.test.ts`]: 53,
      [`${API}orders/tests/legacy-first-order.int.test.ts`]: 20,
      [`${API}orders/tests/order-number.int.test.ts`]: 13,
      [`${API}restaurant/tests/qr-management.int.test.ts`]: 16,
      [`${API}orders/tests/reconciliation.int.test.ts`]: 6,
      [`${API}orders/tests/idempotency.int.test.ts`]: 3,
      [`${API}orders/tests/m2c.int.test.ts`]: 5,
    },
  },
  {
    // One browser test at a time, each with its own database and application.
    id: 'browser', kind: 'playwright',
    files: {
      [`${E2E}guest-claim.spec.ts`]: 9,
      [`${E2E}release-phone.spec.ts`]: 6,
      [`${E2E}legacy-first-order.spec.ts`]: 6,
      [`${E2E}qr-management.spec.ts`]: 7,
      [`${E2E}pos-draft-visit.spec.ts`]: 9,
      [`${E2E}visit-journey.spec.ts`]: 1,
    },
    tags: {
      [`${E2E}guest-claim.spec.ts`]: ['claim', 'race', 'tabs', 'nolocks', 'lost', 'r04', 'turnover', 'expired', 'widths'],
      [`${E2E}release-phone.spec.ts`]: ['swap', 'decide', 'expired', 'stale', 'checkout', 'keyboard'],
      [`${E2E}legacy-first-order.spec.ts`]: ['waiter', 'manager', 'owner', 'expired', 'lost', 'widths'],
      [`${E2E}qr-management.spec.ts`]: ['test', 'permanent', 'print', 'rotate', 'states', 'missing', 'reach'],
      [`${E2E}pos-draft-visit.spec.ts`]: ['path1', 'path2', 'path3', 'path3b', 'stale', 'lost', 'discard', 'widths', 'access'],
      [`${E2E}visit-journey.spec.ts`]: ['journey'],
    },
    /** Guest site address per QR test; the others use the address under test itself. */
    guestSite: { test: GUEST_SITE, permanent: GUEST_SITE, missing: null },
  },
  { id: 'resources', kind: 'resources', files: { reconciliation: 2 } },
]);

const claim = (text, checks) => ({ suite: 'api', file: `${API}sessions/tests/guest-claim.int.test.ts`, text, checks });
const release = (text, checks) => ({ suite: 'api', file: `${API}orders/tests/release-pending-orders.int.test.ts`, text, checks });
const legacy = (text, checks) => ({ suite: 'api', file: `${API}orders/tests/legacy-first-order.int.test.ts`, text, checks });
const qr = (text, checks) => ({ suite: 'api', file: `${API}restaurant/tests/qr-management.int.test.ts`, text, checks });
const browser = (spec, text, checks = 1) => ({ suite: 'browser', file: `${E2E}${spec}.spec.ts`, text, checks });
const all = (suite, file, checks) => ({ suite, file, text: '', checks });

/** `text` has to occur in the full name of exactly `checks` checks of that file. */
export const REQUIRED = Object.freeze({
  'M3-T01': [browser('visit-journey', '@journey '), browser('guest-claim', '@claim '), browser('guest-claim', '@turnover ')],
  'M3-T03': [browser('release-phone', '@swap M3-T03:')],
  'M3-S03': [claim('M3-S03:', 4), browser('guest-claim', '@race ')],
  'M3-S04': [claim('M3-S04:', 2)],
  'M3-S05': [release('M3-S05:', 2)],
  'M3-I-QR-01': [qr('M3-I-QR-01:', 4)],
  'M3-I-QR-02': [qr('M3-I-QR-02:', 3), browser('qr-management', '@rotate ')],
  'M3-I-QR-03': [qr('M3-I-QR-03:', 3)],
  'M3-I-QR-04': [qr('M3-I-QR-04:', 1)],
  'M3-E-QR-05': [browser('qr-management', 'copy, PNG and SVG all carry the same address', 2)],
  'M3-U-QR-06': [all('api-unit', 'apps/api/src/config/guest-address.unit.test.ts', 17)],
  'M3-E-QR-07': [browser('qr-management', '@print ')],
  'M3-E-QR-08': [browser('qr-management', '@states ')],
  'M3-I-ACC-01': [claim('M3-I-ACC-01:', 1)],
  'M3-I-ACC-02': [claim('M3-I-ACC-02:', 1), browser('guest-claim', '@lost ')],
  'M3-I-ACC-03': [claim('M3-I-ACC-03:', 3)],
  'M3-I-ACC-04': [claim('M3-I-ACC-04:', 2)],
  'M3-I-ACC-05': [claim('never turns an unverified credential into access', 1)],
  'M3-I-ACC-06': [claim('is closed for every visit, claimed or not', 1), legacy('the retired route', 4), legacy('the recovery check that stays until M3C', 2)],
  'M3-I-ACC-07': [claim('M3-I-ACC-07:', 2), release('M3-I-ACC-07:', 2)],
  'M3-I-ACC-08': [release('M3-I-ACC-08:', 1)],
  'M3-I-ACC-09': [release('M3-I-ACC-09 (F-NEW-03):', 12), legacy('CP03-F-01:', 14), browser('legacy-first-order', '@', 6)],
  'M3-E-ACC-10': [browser('guest-claim', 'two tabs of one phone pressing together', 2)],
  'M3-I-ACC-11': [claim('M3-I-ACC-11:', 4)],
  'M3-E-POS-06': [browser('pos-draft-visit', '@', 9)],
  'M3-U-POS-07': [{ suite: 'operations', file: 'apps/operations/src/features/waiter-pos/WaiterPosPanel.draftVisit.test.tsx', text: 'F-NEW-01 reproduction:', checks: 8 }],
  'M3-I-SYNC-03': [release('M3-I-SYNC-03 (F-NEW-07):', 21)],
  'M3-I-MIG-04': [all('preflight', 'scripts/verification/m3/claim-transition-preflight.test.mjs', 9)],
  'M3-G-DEP-01': [all('static', 'dependency', 5)],
  'M3-G-RES-01': [all('resources', 'reconciliation', 2)],
  'M3-G-RES-02': [all('controls', 'scripts/verification/m3/verify-m3b.test.mjs', 10)],
});
