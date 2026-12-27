import { expect, type Page } from '@playwright/test';
import { queryTestDbRaw } from '../actors/actor-harness.ts';
import { computeExpectedMasterTotals, M2G_FROZEN_PLAN } from '../fixtures/ramanam-plan.mjs';

export interface ScenarioReport {
  id: string;
  name: string;
  tableNumber: string;
  status: 'PASS' | 'FAIL';
  durationMs: number;
  positiveControls: string[];
  negativeControls: string[];
  invariantsVerified: string[];
  expectedFinancial?: unknown;
  observedFinancial?: unknown;
  screenshots: string[];
  error?: string;
}

export async function inspectGuestQueryCache(page: Page) {
  return page.evaluate(() => {
    const root = document.getElementById('root') as Record<string, unknown> | null;
    if (!root) return { foundClient: false, queries: [] as Array<{ key: unknown[]; status: string; hasData: boolean }> };
    const fiberKey = Object.keys(root).find((k) => k.startsWith('__reactContainer$'));
    if (!fiberKey) return { foundClient: false, queries: [] as Array<{ key: unknown[]; status: string; hasData: boolean }> };
    const startFiber = root[fiberKey] as { child?: unknown; sibling?: unknown; memoizedProps?: Record<string, unknown> } | undefined;
    const queue: Array<typeof startFiber> = [startFiber];
    const visited = new Set<unknown>();
    let client: {
      getQueryCache?: () => { getAll: () => Array<{ queryKey: unknown[]; state: { status: string; data: unknown } }> };
    } | null = null;
    while (queue.length > 0 && visited.size < 1500) {
      const node = queue.shift();
      if (!node || visited.has(node)) continue;
      visited.add(node);
      const maybeClient = node.memoizedProps?.client as typeof client | undefined;
      if (maybeClient && typeof maybeClient.getQueryCache === 'function') {
        client = maybeClient;
        break;
      }
      if (node.child) queue.push(node.child as typeof startFiber);
      if (node.sibling) queue.push(node.sibling as typeof startFiber);
    }
    if (!client?.getQueryCache) {
      return { foundClient: false, queries: [] as Array<{ key: unknown[]; status: string; hasData: boolean }> };
    }
    return {
      foundClient: true,
      queries: client.getQueryCache().getAll().map((q) => ({
        key: q.queryKey,
        status: q.state.status,
        hasData: q.state.data !== undefined && q.state.data !== null,
      })),
    };
  });
}

export async function probeForcedGuestSocketConnect(page: Page) {
  return page.evaluate(async () => {
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${proto}//${window.location.host}/socket.io/?EIO=4&transport=websocket`;
    return await new Promise<{ ready: boolean; closed: boolean }>((resolve) => {
      let ready = false;
      const ws = new WebSocket(url);
      const timer = setTimeout(() => {
        ws.close();
        resolve({ ready, closed: ws.readyState === WebSocket.CLOSED || ws.readyState === WebSocket.CLOSING });
      }, 2500);
      ws.onmessage = (ev) => {
        const msg = String(ev.data);
        if (msg.startsWith('0')) ws.send('40');
        if (msg.startsWith('41')) {
          clearTimeout(timer);
          ws.close();
          resolve({ ready: false, closed: true });
        }
        if (msg.includes('df:ready')) {
          ready = true;
          clearTimeout(timer);
          ws.close();
          resolve({ ready: true, closed: false });
        }
      };
      ws.onclose = () => {
        clearTimeout(timer);
        resolve({ ready, closed: true });
      };
      ws.onerror = () => {
        clearTimeout(timer);
        resolve({ ready, closed: true });
      };
    });
  });
}

export async function verifyGuestPrivacyAfterRevocation(opts: {
  oldGuestPage: Page;
  baseUrl: string;
  oldGuestCookie: string;
  tableQr: string;
}) {
  const { oldGuestPage, baseUrl, oldGuestCookie, tableQr } = opts;

  const cache = await inspectGuestQueryCache(oldGuestPage);
  const privateCacheRows = cache.queries.filter(
    (q) =>
      Array.isArray(q.key) &&
      q.key[0] === 'guest' &&
      ['orders', 'bill', 'receipt', 'service-requests'].includes(String(q.key[1])) &&
      q.hasData,
  );
  expect(privateCacheRows).toHaveLength(0);

  const localStorageCartRaw = await oldGuestPage.evaluate(() => window.localStorage.getItem('dineflow-guest-cart-v1'));
  if (localStorageCartRaw) {
    const parsed = JSON.parse(localStorageCartRaw) as { state?: { cartsByScope?: Record<string, unknown[]> } };
    const nonEmpty = Object.values(parsed?.state?.cartsByScope ?? {}).filter((arr) => Array.isArray(arr) && arr.length > 0);
    expect(nonEmpty).toHaveLength(0);
  }

  for (const endpoint of ['/guest/orders', '/guest/bill', '/guest/receipt', '/guest/service-requests']) {
    const res = await fetch(`${baseUrl}/api/v1${endpoint}`, {
      headers: { cookie: oldGuestCookie },
    });
    expect(res.status, `Old revoked guest cookie must be 401 on ${endpoint}`).toBe(401);
  }

  // Public table & menu browsing remain allowed on the unactivated/new table unless disabled
  const pubTable = await fetch(`${baseUrl}/api/v1/guest/tables/${encodeURIComponent(tableQr)}`);
  expect(pubTable.status).toBe(200);
  const pubMenu = await fetch(`${baseUrl}/api/v1/guest/menu?qrId=${encodeURIComponent(tableQr)}`);
  expect(pubMenu.status).toBe(200);

  const wsProbe = await probeForcedGuestSocketConnect(oldGuestPage);
  expect(wsProbe.ready).toBe(false);
}

export function fetchScenarioDbSummary(verifyDb: string, tableNumber: string) {
  const raw = queryTestDbRaw(
    verifyDb,
    `SELECT COALESCE(json_agg(row_to_json(x) ORDER BY x.opened_at ASC)::text, '[]') FROM (
      SELECT
        ds.id AS session_id,
        ds.status AS session_status,
        ds.closure_outcome,
        ds.opened_at,
        b.id AS bill_id,
        b.status AS bill_status,
        b.subtotal_minor::text,
        b.adjustment_minor::text,
        b.cgst_minor::text,
        b.sgst_minor::text,
        b.total_minor::text,
        b.current_revision_id,
        (SELECT count(*)::int FROM bill_revisions br WHERE br.bill_id = b.id AND br.status = 'CURRENT') AS current_revisions,
        (SELECT count(*)::int FROM payments p WHERE p.bill_id = b.id AND p.status = 'EFFECTIVE') AS effective_payments,
        (SELECT COALESCE(sum(p.amount_minor), 0)::text FROM payments p WHERE p.bill_id = b.id AND p.status = 'EFFECTIVE') AS effective_paid_minor,
        (SELECT p.method FROM payments p WHERE p.bill_id = b.id AND p.status = 'EFFECTIVE' LIMIT 1) AS effective_method,
        (SELECT p.cash_tender_minor::text FROM payments p WHERE p.bill_id = b.id AND p.status = 'EFFECTIVE' LIMIT 1) AS effective_tender_minor,
        (SELECT p.change_minor::text FROM payments p WHERE p.bill_id = b.id AND p.status = 'EFFECTIVE' LIMIT 1) AS effective_change_minor,
        (SELECT count(*)::int FROM receipts r WHERE r.bill_id = b.id AND r.status = 'EFFECTIVE') AS effective_receipts,
        (SELECT count(*)::int FROM service_requests sr WHERE sr.session_id = ds.id AND sr.status IN ('OPEN', 'ACKNOWLEDGED')) AS unresolved_requests,
        (SELECT count(*)::int FROM kitchen_tasks kt JOIN order_items oi ON oi.id = kt.order_item_id JOIN orders o ON o.id = oi.order_id WHERE o.session_id = ds.id AND kt.status <> 'CANCELLED' AND kt.served_at IS NULL) AS unserved_tasks
      FROM dining_sessions ds
      JOIN restaurant_tables rt ON rt.id = ds.table_id
      LEFT JOIN bills b ON b.session_id = ds.id
      WHERE rt.table_number = '${tableNumber.replaceAll("'", "''")}'
    ) x`,
  );
  return JSON.parse(raw) as Array<{
    session_id: string;
    session_status: string;
    closure_outcome: string | null;
    bill_id: string;
    bill_status: string;
    subtotal_minor: string;
    adjustment_minor: string;
    cgst_minor: string;
    sgst_minor: string;
    total_minor: string;
    current_revisions: number;
    effective_payments: number;
    effective_paid_minor: string;
    effective_method: string | null;
    effective_tender_minor: string | null;
    effective_change_minor: string | null;
    effective_receipts: number;
    unresolved_requests: number;
    unserved_tasks: number;
  }>;
}

export function assertExpectedFinancialMatch(
  verifyDb: string,
  planKey: string,
  sessionIndexForTable = 0,
) {
  const expected = M2G_FROZEN_PLAN.find((r) => r.key === planKey);
  if (!expected) throw new Error(`Unknown planKey ${planKey}`);
  const rows = fetchScenarioDbSummary(verifyDb, expected.tableNumber);

  if (expected.tableNumber === 'T8') {
    expect(rows.length).toBe(0);
    return { expected, observed: null };
  }

  const row = rows[sessionIndexForTable];
  expect(row, `Expected DB session row #${sessionIndexForTable} for ${planKey}`).toBeDefined();
  expect(row.session_status).toBe('CLOSED');
  expect(row.closure_outcome).toBe(expected.closureOutcome);
  expect(row.bill_status).toBe('SETTLED');
  expect(row.subtotal_minor).toBe(expected.grossAcceptedMinor);
  expect(row.adjustment_minor).toBe(expected.adjustmentMinor);
  expect(row.cgst_minor).toBe(expected.cgstMinor);
  expect(row.sgst_minor).toBe(expected.sgstMinor);
  expect(row.total_minor).toBe(expected.payableMinor);
  expect(row.current_revisions).toBe(1);
  expect(row.effective_payments).toBe(1);
  expect(row.effective_paid_minor).toBe(expected.payableMinor);
  expect(row.effective_method).toBe(expected.paymentMethod);
  expect(row.effective_receipts).toBe(expected.effectiveReceiptCount);
  expect(row.unresolved_requests).toBe(0);
  expect(row.unserved_tasks).toBe(0);
  if (expected.cashTenderMinor !== null) {
    expect(row.effective_tender_minor).toBe(expected.cashTenderMinor);
    expect(row.effective_change_minor).toBe(expected.changeMinor);
  }
  return { expected, observed: row };
}

export function assertMasterFinancialLedgerExact(verifyDb: string) {
  const raw = queryTestDbRaw(
    verifyDb,
    `SELECT json_build_object(
      'grossMinor', (SELECT COALESCE(sum(subtotal_minor), 0)::text FROM bills),
      'adjustmentMinor', (SELECT COALESCE(sum(adjustment_minor), 0)::text FROM bills),
      'adjustedSubtotalMinor', (SELECT COALESCE(sum(subtotal_minor - adjustment_minor), 0)::text FROM bills),
      'cgstMinor', (SELECT COALESCE(sum(cgst_minor), 0)::text FROM bills),
      'sgstMinor', (SELECT COALESCE(sum(sgst_minor), 0)::text FROM bills),
      'payableMinor', (SELECT COALESCE(sum(total_minor), 0)::text FROM bills),
      'effectivePaidMinor', (SELECT COALESCE(sum(amount_minor), 0)::text FROM payments WHERE status = 'EFFECTIVE'),
      'effectiveReceipts', (SELECT count(*)::int FROM receipts WHERE status = 'EFFECTIVE'),
      'effectivePayments', (SELECT count(*)::int FROM payments WHERE status = 'EFFECTIVE'),
      'settledClosedSessions', (SELECT count(*)::int FROM dining_sessions WHERE status = 'CLOSED' AND closure_outcome = 'SETTLED'),
      'unpaidClosedSessions', (SELECT count(*)::int FROM dining_sessions WHERE status = 'CLOSED' AND closure_outcome = 'UNPAID_EXCEPTION'),
      'unresolvedOperationalExceptions', (SELECT count(*)::int FROM exception_records WHERE status = 'OPEN' AND exception_type <> 'UNPAID_DEPARTURE'),
      'unpaidDepartureRecords', (SELECT count(*)::int FROM exception_records WHERE exception_type = 'UNPAID_DEPARTURE'),
      'unresolvedRequests', (SELECT count(*)::int FROM service_requests WHERE status IN ('OPEN', 'ACKNOWLEDGED'))
    )`,
  );
  const actual = JSON.parse(raw) as {
    grossMinor: string;
    adjustmentMinor: string;
    adjustedSubtotalMinor: string;
    cgstMinor: string;
    sgstMinor: string;
    payableMinor: string;
    effectivePaidMinor: string;
    effectiveReceipts: number;
    effectivePayments: number;
    settledClosedSessions: number;
    unpaidClosedSessions: number;
    unresolvedOperationalExceptions: number;
    unpaidDepartureRecords: number;
    unresolvedRequests: number;
  };
  const expected = computeExpectedMasterTotals();

  expect(actual.grossMinor).toBe(expected.grossMinor);
  expect(actual.adjustmentMinor).toBe(expected.adjustmentMinor);
  expect(actual.adjustedSubtotalMinor).toBe(expected.adjustedSubtotalMinor);
  expect(actual.cgstMinor).toBe(expected.cgstMinor);
  expect(actual.sgstMinor).toBe(expected.sgstMinor);
  expect(actual.payableMinor).toBe(expected.payableMinor);
  expect(actual.effectivePaidMinor).toBe(expected.payableMinor);
  expect(actual.effectiveReceipts).toBe(expected.effectiveReceipts);
  expect(actual.effectivePayments).toBe(expected.effectiveReceipts);
  expect(actual.settledClosedSessions).toBe(8);
  expect(actual.unpaidClosedSessions).toBe(1);
  expect(actual.unresolvedOperationalExceptions).toBe(0);
  expect(actual.unpaidDepartureRecords).toBe(1);
  expect(actual.unresolvedRequests).toBe(0);

  return { expected, actual, discrepancyMinor: '0' };
}
