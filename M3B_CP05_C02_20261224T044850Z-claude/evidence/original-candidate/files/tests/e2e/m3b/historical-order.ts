/**
 * A first order exactly as `POST /guest/orders/initial` left it before that route was retired: an unverified credential, a
 * waiting order for one Rasam, its event and its stored answer. Nothing can create one any more, so these browser tests
 * write the rows themselves, and only into their own disposable database.
 */
import { createHash, randomBytes, randomUUID } from 'node:crypto';

const sha256 = (raw: string) => createHash('sha256').update(raw).digest('hex');

export interface HistoricalOrder {
  orderId: string;
  credentialId: string;
  displayNumber: string;
  /** Value of the `df_guest_session` cookie that carried this order's credential. */
  token: string;
  csrf: string;
}

/** `bootstrapCsrf` picks the browser session that sent the order; without one it came from a phone that is long gone. */
export function historicalOrder(write: (sql: string) => string, visit: string, options: { bootstrapCsrf?: string; key?: string } = {}): HistoricalOrder {
  const order: HistoricalOrder = {
    orderId: randomUUID(),
    credentialId: randomUUID(),
    displayNumber: `OLD-${randomBytes(3).toString('hex').toUpperCase()}`,
    token: randomBytes(32).toString('base64url'),
    csrf: randomBytes(32).toString('base64url'),
  };
  const eventId = randomUUID();
  const bootstrap = options.bootstrapCsrf ? `(SELECT id FROM guest_bootstraps WHERE csrf_token_hash = '${sha256(options.bootstrapCsrf)}')` : 'NULL';
  const from = `FROM dining_sessions s WHERE s.id = '${visit}'`;
  write(`BEGIN;
    INSERT INTO guest_credentials (id, restaurant_id, session_id, bootstrap_id, status, token_hash, csrf_token_hash, correlation_ref, expires_at, recovery_expires_at, updated_at)
      SELECT '${order.credentialId}', s.restaurant_id, s.id, ${bootstrap}, 'PROVISIONAL', '${sha256(order.token)}', '${sha256(order.csrf)}', 'DF-OLD1', now() + interval '30 minutes', now() + interval '5 minutes', now() ${from};
    INSERT INTO orders (id, restaurant_id, session_id, display_number, source, submitted_by_guest_id, decision_status, submitted_at, expires_at, updated_at)
      SELECT '${order.orderId}', s.restaurant_id, s.id, '${order.displayNumber}', 'QR', '${order.credentialId}', 'PENDING', now(), now() + interval '15 minutes', now() ${from};
    INSERT INTO order_items (id, restaurant_id, order_id, menu_item_id, station_id, name_snapshot, quantity, quoted_unit_price_minor, pricing_version_snapshot, updated_at)
      SELECT gen_random_uuid(), m.restaurant_id, '${order.orderId}', m.id, m.station_id, m.name, 1, m.base_price_minor, m.pricing_version, now() FROM menu_items m WHERE m.external_key = 'ram-item-rasam';
    INSERT INTO operational_events (id, restaurant_id, event_type, aggregate_type, aggregate_id, aggregate_version, payload, actor_type, actor_id)
      SELECT '${eventId}', s.restaurant_id, 'order.submitted', 'order', '${order.orderId}', 1, jsonb_build_object('sessionId', s.id, 'source', 'QR', 'isInitial', true), 'GUEST', '${order.credentialId}' ${from};
    INSERT INTO event_outbox (id, event_id, updated_at) VALUES (gen_random_uuid(), '${eventId}', now());
    ${options.key ? `INSERT INTO idempotency_records (id, actor_scope, operation, idempotency_key, request_hash, response_status, response_body, expires_at)
      SELECT gen_random_uuid(), 'bootstrap:' || ${bootstrap}, 'guest.orders.initial', '${options.key}', 'historical', 201, jsonb_build_object('order', jsonb_build_object('id', '${order.orderId}')), now() + interval '1 hour';` : ''}
    COMMIT;`);
  return order;
}
