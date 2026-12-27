import { BadRequestException, Body, Controller, Get, Inject, Post, ServiceUnavailableException } from '@nestjs/common';
import { ApiBody, ApiOperation, ApiProperty, ApiResponse, ApiTags } from '@nestjs/swagger';
import { createTestRecordSchema } from '@dineflow/contracts-test';
import { PrismaService } from './prisma.service.js';
import { TestRecordsService } from './test-records.service.js';

export class CreateTestRecordBodyDto {
  @ApiProperty({ example: 'DineFlow test' })
  label!: string;
}

@ApiTags('m1a-spike')
@Controller('api/v1')
export class TestRecordsController {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(TestRecordsService) private readonly service: TestRecordsService,
  ) {}

  @Get('health/live')
  @ApiOperation({ summary: 'Process liveness' })
  live() {
    return { status: 'ok' };
  }

  @Get('health/ready')
  @ApiOperation({ summary: 'Database readiness' })
  async ready() {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      return { status: 'ready' };
    } catch {
      throw new ServiceUnavailableException({ status: 'unavailable' });
    }
  }

  @Get('test-records')
  @ApiOperation({ summary: 'List persisted test records' })
  list() {
    return this.service.list();
  }

  @Post('test-records')
  @ApiOperation({ summary: 'Create a persisted test record' })
  @ApiBody({ type: CreateTestRecordBodyDto })
  @ApiResponse({ status: 201, description: 'Created' })
  @ApiResponse({ status: 400, description: 'Validation error' })
  create(@Body() body: unknown) {
    const parsed = createTestRecordSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException({
        error: {
          code: 'VALIDATION_ERROR',
          message: parsed.error.issues[0]?.message ?? 'Invalid payload',
        },
      });
    }
    return this.service.create(parsed.data);
  }
}
