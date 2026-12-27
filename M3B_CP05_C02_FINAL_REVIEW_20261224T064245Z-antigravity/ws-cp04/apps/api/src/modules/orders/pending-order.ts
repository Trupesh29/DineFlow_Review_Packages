import { ConflictException } from '@nestjs/common';
import type { Prisma } from '../../generated/prisma/client.js';

const conflict = (code: string, message: string) => new ConflictException({ error: { code, message } });

type Decidable = Pick<Prisma.OrderGetPayload<object>, 'decisionStatus' | 'expiresAt' | 'version'>;

function assertDecidable(order: Decidable, expectedVersion: number, now: Date, expiredMessage: string): void {
  if (order.decisionStatus !== 'PENDING') {
    throw conflict('ORDER_ALREADY_DECIDED', `Order is already ${order.decisionStatus.toLowerCase()}.`);
  }
  if (order.expiresAt && order.expiresAt <= now) throw conflict('ORDER_EXPIRED', expiredMessage);
  if (order.version !== expectedVersion) {
    throw conflict('STALE_VERSION', 'Order was modified by another action. Refresh and retry.');
  }
}

/**
 * First half of a decision: hold the order (after its visit, before menu items and bill) so that no other decision
 * or expiry can happen until this transaction ends, and refuse at once what can no longer be decided.
 */
export async function lockPendingOrder(
  tx: Prisma.TransactionClient,
  orderId: string,
  expectedVersion: number,
  expiredMessage: string,
): Promise<void> {
  await tx.$queryRaw`SELECT id FROM orders WHERE id = ${orderId} FOR UPDATE`;
  const order = await tx.order.findUniqueOrThrow({ where: { id: orderId } });
  assertDecidable(order, expectedVersion, new Date(), expiredMessage);
}

/**
 * Second half: call it when every lock the decision needs is held and before anything else is written. The deadline
 * may have passed while waiting for one of them, so it is judged here, by the clock at this moment; reaching it is
 * too late. Returns the moment of the decision.
 */
export async function decidePendingOrder(
  tx: Prisma.TransactionClient,
  orderId: string,
  expectedVersion: number,
  expiredMessage: string,
  decision: Pick<Prisma.OrderUncheckedUpdateManyInput, 'decisionStatus' | 'decidedByUserId' | 'decisionReason'>,
): Promise<Date> {
  const now = new Date();
  const { count } = await tx.order.updateMany({
    where: {
      id: orderId,
      decisionStatus: 'PENDING',
      version: expectedVersion,
      OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
    },
    data: { ...decision, decidedAt: now, version: { increment: 1 } },
  });
  if (count !== 1) {
    assertDecidable(await tx.order.findUniqueOrThrow({ where: { id: orderId } }), expectedVersion, now, expiredMessage);
    throw conflict('STALE_VERSION', 'Order was modified by another action. Refresh and retry.');
  }
  return now;
}
