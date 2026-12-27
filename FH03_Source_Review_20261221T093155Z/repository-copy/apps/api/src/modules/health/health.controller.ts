import { Controller, Get, Inject, ServiceUnavailableException } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import type { HealthLiveResponse, HealthReadyResponse } from '@dineflow/contracts';
import { Public } from '../auth/decorators/decorators.js';
import { PrismaService } from '../../database/prisma.service.js';

@ApiTags('health')
@Public()
@Controller('health')
export class HealthController {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  @Get('live')
  @ApiOperation({ summary: 'Process liveness check' })
  @ApiResponse({ status: 200, description: 'API process is alive' })
  live(): HealthLiveResponse {
    return {
      status: 'ok',
      service: 'dineflow-api',
      timestamp: new Date().toISOString(),
    };
  }

  @Get('ready')
  @ApiOperation({ summary: 'Database readiness check' })
  @ApiResponse({ status: 200, description: 'API and PostgreSQL are ready' })
  @ApiResponse({ status: 503, description: 'PostgreSQL is unavailable' })
  async ready(): Promise<HealthReadyResponse> {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      return {
        status: 'ready',
        database: 'up',
        timestamp: new Date().toISOString(),
      };
    } catch {
      throw new ServiceUnavailableException({
        error: {
          code: 'DATABASE_UNAVAILABLE',
          message: 'Database readiness check failed.',
        },
      });
    }
  }
}
