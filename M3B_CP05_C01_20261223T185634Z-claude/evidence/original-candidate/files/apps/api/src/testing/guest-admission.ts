/**
 * How integration tests put a guest browser at a table. Test-only: this folder is not part of the build.
 */
import { createHash } from 'node:crypto';
import type { PrismaClient } from '../generated/prisma/client.js';
import { assertSafeIntegrationTestDatabase } from '../database/test-db-guard.js';
import type { SessionsService } from '../modules/sessions/sessions.service.js';

const sha256 = (raw: string) => createHash('sha256').update(raw).digest('hex');
const cookieFrom = (res: Response, name: string) =>
  res.headers.getSetCookie().map((c) => c.split(';')[0]!).find((c) => c.startsWith(`${name}=`)) ?? '';

export interface GuestAccess {
  /** `df_guest_session=...` */
  cookie: string;
  csrf: string;
}

/** Presses Start Ordering for a browser that has already bootstrapped. */
export async function claimTable(
  baseUrl: string,
  visit: { qrId: string; observedSessionId: string },
  bootstrap: { cookie: string; csrf: string },
  origin?: string,
): Promise<GuestAccess> {
  const res = await fetch(`${baseUrl}/guest/sessions/claim`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      cookie: bootstrap.cookie,
      'x-csrf-token': bootstrap.csrf,
      ...(origin ? { origin } : {}),
    },
    body: JSON.stringify({ qrId: visit.qrId, observedSessionId: visit.observedSessionId }),
  });
  if (res.status !== 200) throw new Error(`Start Ordering was refused: ${res.status} ${await res.text()}`);
  return { cookie: cookieFrom(res, 'df_guest_session'), csrf: cookieFrom(res, 'df_guest_csrf').split('=')[1]! };
}

/**
 * A first order exactly as `POST /guest/orders/initial` stored it before that route was retired: an unverified (PROVISIONAL)
 * credential, a waiting order without task or charge, its audit entry, its event and its stored answer. Such rows can
 * still exist, so what happens to them is still tested; no running application can create them any more.
 */
export async function historicalFirstOrder(
  prisma: PrismaClient,
  sessions: SessionsService,
  input: {
    bootstrapCookie: string;
    dishes: Array<{ menuItemId: string; quantity: number }>;
    idempotencyKey?: string;
    submittedAt?: Date;
  },
): Promise<GuestAccess & { orderId: string; version: number; credentialId: string; correlationRef: string; expiresAt: Date }> {
  await assertSafeIntegrationTestDatabase(prisma);
  const bootstrap = await prisma.guestBootstrap.findUniqueOrThrow({
    where: { tokenHash: sha256(input.bootstrapCookie.replace('df_guest_bootstrap=', '')) },
  });
  const { restaurantId, sessionId } = bootstrap;
  const now = input.submittedAt ?? new Date();
  const issued = await sessions.issueProvisionalInternal({ sessionId, bootstrapId: bootstrap.id, isReplacement: false });
  const menu = await prisma.menuItem.findMany({ where: { id: { in: input.dishes.map((d) => d.menuItemId) } } });
  const expiresAt = new Date(now.getTime() + 15 * 60_000);
  const actor = { actorType: 'GUEST' as const, actorId: issued.credentialId };
  const orderId = await prisma.$transaction(async (tx) => {
    const order = await tx.order.create({
      data: {
        restaurantId,
        sessionId,
        displayNumber: `OLD-${crypto.randomUUID().slice(0, 12)}`,
        source: 'QR',
        submittedByGuestId: issued.credentialId,
        decisionStatus: 'PENDING',
        submittedAt: now,
        expiresAt,
        version: 1,
      },
    });
    for (const line of input.dishes) {
      const dish = menu.find((m) => m.id === line.menuItemId)!;
      await tx.orderItem.create({
        data: {
          restaurantId,
          orderId: order.id,
          menuItemId: dish.id,
          stationId: dish.stationId,
          nameSnapshot: dish.name,
          quantity: line.quantity,
          quotedUnitPriceMinor: dish.basePriceMinor,
          pricingVersionSnapshot: dish.pricingVersion,
        },
      });
    }
    await tx.auditLog.create({
      data: { restaurantId, ...actor, action: 'guest.order.initial_submitted', targetType: 'order', targetId: order.id, details: { sessionId } },
    });
    const event = await tx.operationalEvent.create({
      data: {
        restaurantId, ...actor, eventType: 'order.submitted', aggregateType: 'order', aggregateId: order.id, aggregateVersion: 1,
        payload: { sessionId, source: 'QR', isInitial: true },
      },
    });
    await tx.eventOutbox.create({ data: { eventId: event.id } });
    if (input.idempotencyKey) {
      await tx.idempotencyRecord.create({
        data: {
          actorScope: `bootstrap:${bootstrap.id}`,
          operation: 'guest.orders.initial',
          idempotencyKey: input.idempotencyKey,
          requestHash: 'historical',
          responseStatus: 201,
          responseBody: { order: { id: order.id }, credentialId: issued.credentialId, correlationRef: issued.correlationRef, csrfToken: '' },
          expiresAt: new Date(Date.now() + 60 * 60_000),
        },
      });
    }
    return order.id;
  });
  return {
    cookie: `df_guest_session=${issued.rawToken}`,
    csrf: issued.rawCsrfToken,
    orderId,
    version: 1,
    credentialId: issued.credentialId,
    correlationRef: issued.correlationRef,
    expiresAt,
  };
}
