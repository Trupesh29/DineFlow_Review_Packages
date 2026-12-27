import { randomUUID } from 'node:crypto';
import { HttpException, HttpStatus } from '@nestjs/common';
import type { Prisma } from '../../generated/prisma/client.js';

const NUMBERS_PER_SECOND = 900;
/** Two full seconds; far more than orders can arrive in one moment. */
const MAX_ATTEMPTS = 2 * NUMBERS_PER_SECOND;
/** Lock space of its own; idempotency keys use the single-number space. */
const LOCK_SPACE = 0x0d1f_0001;

const two = (n: number) => String(n).padStart(2, '0');

/** ORD-HHMMSS-nnn in UTC. `step` counts on from `start` through all 900 numbers of the second, then through those of the next. */
function orderNumber(now: Date, start: number, step: number): string {
  const at = new Date(now.getTime() + Math.floor(step / NUMBERS_PER_SECOND) * 1000);
  const n = 100 + ((start + step) % NUMBERS_PER_SECOND);
  return `ORD-${two(at.getUTCHours())}${two(at.getUTCMinutes())}${two(at.getUTCSeconds())}-${n}`;
}

/**
 * Creates an order under a display number that no other order of the restaurant has or is about to get. The unique index decides;
 * a taken number is passed over without an error, so it can no longer fail the order.
 *
 * Every number is first claimed until the end of the transaction, without waiting: one that another open transaction has claimed
 * is passed over too. The insert therefore never waits for another order, and this step cannot become part of a deadlock,
 * whatever locks the caller holds.
 */
export async function createNumberedOrder(
  tx: Prisma.TransactionClient,
  now: Date,
  data: Omit<Prisma.OrderCreateManyInput, 'id' | 'displayNumber'>,
): Promise<{ id: string; displayNumber: string }> {
  const start = Math.floor(Math.random() * NUMBERS_PER_SECOND);
  for (let step = 0; step < MAX_ATTEMPTS; step += 1) {
    const displayNumber = orderNumber(now, start, step);
    const [claim] = await tx.$queryRaw<Array<{ mine: boolean }>>`
      SELECT pg_try_advisory_xact_lock(${LOCK_SPACE}::int, hashtext(${`${data.restaurantId}:${displayNumber}`})) AS mine
    `;
    if (!claim?.mine) continue;
    const id = randomUUID();
    const { count } = await tx.order.createMany({ data: { ...data, id, displayNumber }, skipDuplicates: true });
    if (count === 1) return { id, displayNumber };
  }
  throw new HttpException(
    { error: { code: 'ORDER_NUMBER_UNAVAILABLE', message: 'The order could not be numbered and was not placed. Please try again in a moment.' } },
    HttpStatus.SERVICE_UNAVAILABLE,
  );
}
