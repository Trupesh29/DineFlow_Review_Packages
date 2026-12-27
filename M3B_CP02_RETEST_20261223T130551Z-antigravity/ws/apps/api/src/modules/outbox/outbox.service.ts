import { Injectable } from '@nestjs/common';
import type { AuditActorType, Prisma } from '../../generated/prisma/client.js';

export interface EnqueueOutboxEventInput {
  restaurantId: string;
  eventType: string;
  aggregateType: string;
  aggregateId: string;
  aggregateVersion: number;
  payload: Record<string, unknown>;
  actorType: AuditActorType;
  actorId?: string | null;
}

@Injectable()
export class OutboxService {
  async enqueueInTx(tx: Prisma.TransactionClient, input: EnqueueOutboxEventInput): Promise<string> {
    const event = await tx.operationalEvent.create({
      data: {
        restaurantId: input.restaurantId,
        eventType: input.eventType,
        aggregateType: input.aggregateType,
        aggregateId: input.aggregateId,
        aggregateVersion: input.aggregateVersion,
        payload: input.payload as Prisma.InputJsonValue,
        actorType: input.actorType,
        actorId: input.actorId ?? null,
      },
    });

    await tx.eventOutbox.create({
      data: {
        eventId: event.id,
        status: 'PENDING',
        attempts: 0,
      },
    });

    return event.id;
  }
}
