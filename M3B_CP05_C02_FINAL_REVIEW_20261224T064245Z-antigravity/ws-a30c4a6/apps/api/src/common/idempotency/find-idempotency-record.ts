import { ConflictException } from '@nestjs/common';
import type { Prisma } from '../../generated/prisma/client.js';

/** requestHash of a key that was checked and found unused. No request can ever commit under it. */
const VOIDED_REQUEST_HASH = 'VOIDED';

/**
 * Looks up an idempotency record after serialising every request that shares its scope until the
 * transaction ends. A concurrent duplicate waits here and then, under READ COMMITTED, sees the first
 * request's record and replays it instead of repeating the work.
 *
 * Call it before taking any row lock: every transaction then takes this lock first, so it cannot
 * form a deadlock cycle with the row locks.
 */
export async function findIdempotencyRecord(
  tx: Prisma.TransactionClient,
  actorScope: string,
  operation: string,
  idempotencyKey: string,
) {
  const lockName = JSON.stringify([actorScope, operation, idempotencyKey]);
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${lockName}, 0))`;
  return tx.idempotencyRecord.findUnique({
    where: { actorScope_operation_idempotencyKey: { actorScope, operation, idempotencyKey } },
  });
}

/** Refuse a stored record that does not answer this request. */
export function assertSameRequest(existing: { requestHash: string }, requestHash: string, conflictMessage: string): void {
  if (existing.requestHash === VOIDED_REQUEST_HASH) {
    throw new ConflictException({
      error: { code: 'SUBMISSION_VOIDED', message: 'This order was checked and had not been received. Please submit it again.' },
    });
  }
  if (existing.requestHash !== requestHash) {
    throw new ConflictException({ error: { code: 'IDEMPOTENCY_CONFLICT', message: conflictMessage } });
  }
}

/**
 * Decides, once, what became of a key whose answer the client never saw: the stored response if its
 * request committed, otherwise null after voiding the key so a late arrival cannot commit.
 */
export async function settleIdempotencyKey(
  tx: Prisma.TransactionClient,
  actorScope: string,
  operation: string,
  idempotencyKey: string,
): Promise<Prisma.JsonValue | null> {
  const existing = await findIdempotencyRecord(tx, actorScope, operation, idempotencyKey);
  if (existing) return existing.requestHash === VOIDED_REQUEST_HASH ? null : existing.responseBody;
  await tx.idempotencyRecord.create({
    data: {
      actorScope,
      operation,
      idempotencyKey,
      requestHash: VOIDED_REQUEST_HASH,
      responseStatus: 409,
      responseBody: {},
      expiresAt: new Date(Date.now() + 60 * 60 * 1000),
    },
  });
  return null;
}
