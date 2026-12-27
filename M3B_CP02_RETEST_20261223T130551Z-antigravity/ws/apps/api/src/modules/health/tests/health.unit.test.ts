import { ServiceUnavailableException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { GlobalHttpExceptionFilter } from '../../../common/filters/http-exception.filter.js';
import { validateEnv } from '../../../config/env.js';
import { HealthController } from '../health.controller.js';

describe('Health & Foundation (unit)', () => {
  it('live() returns ok', () => {
    const controller = new HealthController({} as never);
    const res = controller.live();
    expect(res.status).toBe('ok');
    expect(res.service).toBe('dineflow-api');
  });

  it('ready() returns 200 shape when DB query succeeds', async () => {
    const prisma = { $queryRaw: vi.fn().mockResolvedValue([{ '?column?': 1 }]) } as never;
    const controller = new HealthController(prisma);
    const res = await controller.ready();
    expect(res.status).toBe('ready');
    expect(res.database).toBe('up');
  });

  it('ready() throws 503 ServiceUnavailableException when DB query fails', async () => {
    const prisma = { $queryRaw: vi.fn().mockRejectedValue(new Error('ECONNREFUSED')) } as never;
    const controller = new HealthController(prisma);
    await expect(controller.ready()).rejects.toBeInstanceOf(ServiceUnavailableException);
  });

  it('GlobalHttpExceptionFilter redacts unexpected internal errors', () => {
    const filter = new GlobalHttpExceptionFilter();
    const json = vi.fn();
    const status = vi.fn().mockReturnValue({ json });
    const host = {
      switchToHttp: () => ({
        getRequest: () => ({ requestId: 'req-123' }),
        getResponse: () => ({ status }),
      }),
    } as never;

    filter.catch(new Error('secret connection string postgresql://user:pass@host/db'), host);
    expect(status).toHaveBeenCalledWith(500);
    expect(json).toHaveBeenCalledWith({
      error: {
        code: 'INTERNAL_ERROR',
        message: 'An unexpected error occurred.',
        requestId: 'req-123',
      },
    });
  });

  it('validateEnv rejects missing or non-postgres DATABASE_URL', () => {
    expect(() => validateEnv({ DATABASE_URL: '' })).toThrow(/Invalid environment configuration/);
    expect(() => validateEnv({ DATABASE_URL: 'mysql://localhost/db' })).toThrow(/postgresql/);
  });
});
