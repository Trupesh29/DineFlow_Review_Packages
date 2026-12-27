import { Actor, sql, tableQr } from './lib.mjs';

/** Guest-origin visit: Plain Dosa (13000) + Neer Mor (6000), accepted and promoted. */
export async function guestVisit(tableNumber, waiter) {
  const tableId = sql(`SELECT id FROM restaurant_tables WHERE table_number='${tableNumber}';`);
  const open = await waiter.post('/staff/sessions', { tableId, guestCount: 2, primaryWaiterId: waiter.user.id }, crypto.randomUUID());
  if (open.status !== 201) throw new Error(`open ${tableNumber}: ${open.status} ${JSON.stringify(open.json)}`);
  const guest = new Actor(`guest-${tableNumber}`);
  const qrId = tableQr(tableNumber);
  const boot = await guest.post('/guest/sessions/bootstrap', { qrId });
  if (boot.status !== 200) throw new Error(`boot ${boot.status}`);
  guest.csrf = boot.json.csrfToken;
  const items = sql(`SELECT id||'|'||pricing_version FROM menu_items WHERE name IN ('Plain Dosa','Neer Mor / Butter Milk') ORDER BY name DESC;`).split('\n');
  const init = await guest.post(
    '/guest/orders/initial',
    { qrId, observedSessionId: boot.json.observedSessionId, items: items.map((l) => { const [id, v] = l.split('|'); return { menuItemId: id, quantity: 1, expectedPricingVersion: Number(v) }; }) },
    crypto.randomUUID(),
  );
  if (init.status !== 201) throw new Error(`initial order ${init.status} ${JSON.stringify(init.json)}`);
  const acc = await waiter.post(`/staff/orders/${init.json.order.id}/accept`, { expectedVersion: init.json.order.version, verifyGuestCredentialId: init.json.credentialId, correlationRef: init.json.correlationRef });
  if (acc.status !== 200) throw new Error(`accept ${acc.status}`);
  guest.csrf = guest.jar.get('df_guest_csrf');
  const prom = await guest.post('/guest/session/promote', {});
  if (prom.status !== 200) throw new Error(`promote ${prom.status}`);
  guest.csrf = guest.jar.get('df_guest_csrf');
  guest.jar.delete('df_guest_bootstrap');
  return { session: open.json, guest, qrId, tableId };
}

export async function serveAll(sessionId, { kitchen, dosaChef, waiter }) {
  const rows = sql(`SELECT kt.id||'|'||kt.version||'|'||ks.name FROM kitchen_tasks kt JOIN order_items oi ON oi.id=kt.order_item_id JOIN orders o ON o.id=oi.order_id JOIN kitchen_stations ks ON ks.id=oi.station_id WHERE o.session_id='${sessionId}' AND kt.status<>'CANCELLED';`).split('\n').filter(Boolean);
  for (const r of rows) {
    const [id, v, station] = r.split('|');
    const cook = station === 'Dosa' ? dosaChef : kitchen;
    const s = await cook.post(`/kitchen/tasks/${id}/start`, { expectedVersion: Number(v) });
    const rd = await cook.post(`/kitchen/tasks/${id}/ready`, { expectedVersion: Number(v) + 1 });
    const sv = await waiter.post(`/service/ready-items/${id}/serve`, { expectedVersion: Number(v) + 2 });
    if (![s.status, rd.status, sv.status].every((x) => x === 200 || x === 201)) throw new Error(`serve ${station}: ${s.status}/${rd.status}/${sv.status}`);
  }
}

export function financial(sessionId) {
  return sql(`SELECT json_build_object(
    'session', (SELECT status||'/'||coalesce(closure_outcome::text,'-')||'/v'||version FROM dining_sessions WHERE id='${sessionId}'),
    'table', (SELECT t.operational_status FROM restaurant_tables t JOIN dining_sessions s ON s.table_id=t.id WHERE s.id='${sessionId}'),
    'bill', (SELECT status||'/'||subtotal_minor||'/'||adjustment_minor||'/'||cgst_minor||'/'||sgst_minor||'/'||total_minor||'/v'||version FROM bills WHERE session_id='${sessionId}'),
    'revisions', (SELECT count(*) FROM bill_revisions br JOIN bills b ON b.id=br.bill_id WHERE b.session_id='${sessionId}'),
    'revisionTotals', (SELECT coalesce(string_agg(br.status||':'||br.total_minor, ','),'') FROM bill_revisions br JOIN bills b ON b.id=br.bill_id WHERE b.session_id='${sessionId}'),
    'payments', (SELECT coalesce(string_agg(p.status||':'||p.method||':'||p.amount_minor, ','),'') FROM payments p JOIN bills b ON b.id=p.bill_id WHERE b.session_id='${sessionId}'),
    'receipts', (SELECT count(*) FROM receipts r JOIN bills b ON b.id=r.bill_id WHERE b.session_id='${sessionId}'),
    'requests', (SELECT coalesce(string_agg(request_type||':'||status, ',' ORDER BY created_at),'') FROM service_requests WHERE session_id='${sessionId}'),
    'auditRows', (SELECT count(*) FROM audit_logs),
    'events', (SELECT count(*) FROM operational_events)
  )::text;`);
}
