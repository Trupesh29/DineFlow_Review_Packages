import { randomUUID } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service.js';

export interface DispatchedOutboxEvent {
  outboxId: string;
  eventId: string;
  restaurantId: string;
  eventType: string;
  aggregateType: string;
  aggregateId: string;
  aggregateVersion: number;
  payload: Record<string, unknown>;
}

export type OutboxTransport = (event: DispatchedOutboxEvent) => Promise<void>;
export type DispatchPendingOptions = { allowWhilePaused?: boolean };
type DispatchSummary = { sent: number; retried: number; failed: number };

export type OutboxErrorCode =
  | 'OUTBOX_TRANSPORT_FAILED'
  | 'OUTBOX_DELIVERY_REJECTED'
  | 'OUTBOX_UNEXPECTED_FAILURE'
  | 'OUTBOX_TRANSPORT_MISSING';

const ALLOWED_OUTBOX_ERROR_CODES = new Set<OutboxErrorCode>([
  'OUTBOX_TRANSPORT_FAILED',
  'OUTBOX_DELIVERY_REJECTED',
  'OUTBOX_UNEXPECTED_FAILURE',
  'OUTBOX_TRANSPORT_MISSING',
]);

export function classifyOutboxError(err: unknown): OutboxErrorCode {
  if (typeof err === 'object' && err !== null && 'code' in err) {
    const code = (err as { code?: unknown }).code;
    if (code === 'OUTBOX_DELIVERY_REJECTED') return 'OUTBOX_DELIVERY_REJECTED';
    if (code === 'OUTBOX_TRANSPORT_MISSING') return 'OUTBOX_TRANSPORT_MISSING';
    if (code === 'OUTBOX_TRANSPORT_FAILED') return 'OUTBOX_TRANSPORT_FAILED';
  }
  if (err instanceof Error) {
    return 'OUTBOX_TRANSPORT_FAILED';
  }
  return 'OUTBOX_UNEXPECTED_FAILURE';
}

@Injectable()
export class OutboxDispatcherService {
  private readonly workerId = randomUUID();
  private readonly maxAttempts = 5;
  private transport: OutboxTransport | null = null;
  private inFlightDispatch: Promise<DispatchSummary> | null = null;
  private pendingDispatch = false;
  private pollingPaused = false;

  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async setPollingPaused(paused: boolean): Promise<void> {
    this.pollingPaused = paused;
    if (paused) {
      this.pendingDispatch = false;
      const active = this.inFlightDispatch;
      if (active) await active.then(() => undefined, () => undefined);
    }
  }

  isPollingPaused(): boolean {
    return this.pollingPaused;
  }

  setTransport(transport: OutboxTransport | null): void {
    this.transport = transport;
  }

  async dispatchPending(limit = 20, options: DispatchPendingOptions = {}): Promise<DispatchSummary> {
    if (!this.transport || (this.pollingPaused && !options.allowWhilePaused)) {
      return { sent: 0, retried: 0, failed: 0 };
    }
    if (this.inFlightDispatch) {
      if (!this.pollingPaused) this.pendingDispatch = true;
      return { sent: 0, retried: 0, failed: 0 };
    }

    const active = this.dispatchOnce(this.transport, limit);
    this.inFlightDispatch = active;
    try {
      return await active;
    } finally {
      if (this.inFlightDispatch === active) this.inFlightDispatch = null;
      const shouldDispatchAgain = this.pendingDispatch && !this.pollingPaused;
      this.pendingDispatch = false;
      if (shouldDispatchAgain) {
        setImmediate(() => {
          void this.dispatchPending(limit).catch(() => undefined);
        });
      }
    }
  }

  triggerDispatch(): void {
    if (!this.transport || this.pollingPaused) return;
    setImmediate(() => {
      void this.dispatchPending().catch(() => undefined);
    });
  }

  getWorkerId(): string {
    return this.workerId;
  }

  async reclaimExpiredLeases(): Promise<number> {
    const res = await this.prisma.eventOutbox.updateMany({
      where: {
        status: 'LEASED',
        leaseUntil: { lt: new Date() },
      },
      data: {
        status: 'PENDING',
        leaseOwner: null,
        leaseUntil: null,
      },
    });
    return res.count;
  }

  async claimBatch(limit = 20): Promise<DispatchedOutboxEvent[]> {
    await this.reclaimExpiredLeases();

    return this.prisma.$transaction(async (tx) => {
      const claimed = await tx.$queryRaw<Array<{ id: string; event_id: string }>>`
        WITH candidates AS (
          SELECT id
          FROM event_outbox
          WHERE status = 'PENDING' AND next_attempt_at <= NOW()
          ORDER BY created_at ASC
          FOR UPDATE SKIP LOCKED
          LIMIT ${limit}
        )
        UPDATE event_outbox eo
        SET status = 'LEASED',
            lease_until = NOW() + INTERVAL '30 seconds',
            lease_owner = ${this.workerId},
            updated_at = NOW()
        FROM candidates c
        WHERE eo.id = c.id
        RETURNING eo.id, eo.event_id
      `;

      if (claimed.length === 0) return [];

      const events = await tx.operationalEvent.findMany({
        where: { id: { in: claimed.map((c) => c.event_id) } },
      });
      const eventById = new Map(events.map((e) => [e.id, e]));

      const out: DispatchedOutboxEvent[] = [];
      for (const row of claimed) {
        const ev = eventById.get(row.event_id);
        if (!ev) continue;
        out.push({
          outboxId: row.id,
          eventId: ev.id,
          restaurantId: ev.restaurantId,
          eventType: ev.eventType,
          aggregateType: ev.aggregateType,
          aggregateId: ev.aggregateId,
          aggregateVersion: ev.aggregateVersion,
          payload: (ev.payload as Record<string, unknown>) ?? {},
        });
      }
      return out;
    });
  }

  async markSent(outboxId: string): Promise<boolean> {
    const res = await this.prisma.eventOutbox.updateMany({
      where: {
        id: outboxId,
        status: 'LEASED',
        leaseOwner: this.workerId,
      },
      data: {
        status: 'SENT',
        publishedAt: new Date(),
        leaseOwner: null,
        leaseUntil: null,
      },
    });
    return res.count === 1;
  }

  async markFailedAttempt(outboxId: string, errorCode: OutboxErrorCode | string): Promise<'RETRYING' | 'FAILED' | 'LEASE_LOST'> {
    const current = await this.prisma.eventOutbox.findUnique({ where: { id: outboxId } });
    if (!current || current.status !== 'LEASED' || current.leaseOwner !== this.workerId) {
      return 'LEASE_LOST';
    }
    const nextAttempts = current.attempts + 1;
    const safeErrorCode: OutboxErrorCode = ALLOWED_OUTBOX_ERROR_CODES.has(errorCode as OutboxErrorCode)
      ? (errorCode as OutboxErrorCode)
      : 'OUTBOX_UNEXPECTED_FAILURE';
    if (nextAttempts >= this.maxAttempts) {
      const res = await this.prisma.eventOutbox.updateMany({
        where: { id: outboxId, status: 'LEASED', leaseOwner: this.workerId },
        data: {
          status: 'FAILED',
          attempts: nextAttempts,
          lastError: safeErrorCode,
          leaseOwner: null,
          leaseUntil: null,
        },
      });
      return res.count === 1 ? 'FAILED' : 'LEASE_LOST';
    }

    const backoffMs = Math.min(60_000, 1000 * 2 ** nextAttempts);
    const res = await this.prisma.eventOutbox.updateMany({
      where: { id: outboxId, status: 'LEASED', leaseOwner: this.workerId },
      data: {
        status: 'PENDING',
        attempts: nextAttempts,
        nextAttemptAt: new Date(Date.now() + backoffMs),
        lastError: safeErrorCode,
        leaseOwner: null,
        leaseUntil: null,
      },
    });
    return res.count === 1 ? 'RETRYING' : 'LEASE_LOST';
  }

  /**
   * Claims and dispatches using an explicit transport.
   * Never marks events SENT without an actual transport invocation.
   */
  async dispatchOnce(transport: OutboxTransport, limit = 20): Promise<{ sent: number; retried: number; failed: number }> {
    const batch = await this.claimBatch(limit);
    let sent = 0;
    let retried = 0;
    let failed = 0;

    for (const item of batch) {
      try {
        await transport(item);
        const acked = await this.markSent(item.outboxId);
        if (acked) sent++;
      } catch (err) {
        const outcome = await this.markFailedAttempt(item.outboxId, classifyOutboxError(err));
        if (outcome === 'FAILED') failed++;
        else if (outcome === 'RETRYING') retried++;
      }
    }
    return { sent, retried, failed };
  }
}
