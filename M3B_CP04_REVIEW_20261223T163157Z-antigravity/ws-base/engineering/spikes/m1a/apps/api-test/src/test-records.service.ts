import { Inject, Injectable } from '@nestjs/common';
import { PrismaService } from './prisma.service.js';
import { EventsGateway } from './events.gateway.js';
import type { CreateTestRecordInput, TestRecordDto } from '@dineflow/contracts-test';

@Injectable()
export class TestRecordsService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(EventsGateway) private readonly events: EventsGateway,
  ) {}

  async list(): Promise<TestRecordDto[]> {
    const rows = await this.prisma.testRecord.findMany({
      orderBy: { createdAt: 'desc' },
    });
    return rows.map((r: { id: string; label: string; createdAt: Date }) => ({
      id: r.id,
      label: r.label,
      createdAt: r.createdAt.toISOString(),
    }));
  }

  async create(input: CreateTestRecordInput): Promise<TestRecordDto> {
    const row = await this.prisma.testRecord.create({
      data: { label: input.label },
    });
    const dto: TestRecordDto = {
      id: row.id,
      label: row.label,
      createdAt: row.createdAt.toISOString(),
    };
    this.events.emitRecordCreated({
      event: 'test_record.created',
      recordId: dto.id,
      occurredAt: dto.createdAt,
    });
    return dto;
  }
}
