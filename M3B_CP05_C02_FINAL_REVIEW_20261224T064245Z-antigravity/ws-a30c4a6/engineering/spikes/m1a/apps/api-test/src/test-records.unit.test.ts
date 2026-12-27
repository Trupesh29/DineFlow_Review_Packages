import { describe, expect, it, vi } from 'vitest';
import { TestRecordsService } from './test-records.service.js';

describe('TestRecordsService (unit)', () => {
  it('emits Socket.IO event only after DB create succeeds', async () => {
    const emitRecordCreated = vi.fn();
    const mockPrisma = {
      testRecord: {
        create: vi.fn().mockResolvedValue({
          id: '11111111-1111-1111-1111-111111111111',
          label: 'Unit test',
          createdAt: new Date('2026-12-12T00:00:00.000Z'),
        }),
        findMany: vi.fn(),
      },
    } as any;

    const svc = new TestRecordsService(mockPrisma, { emitRecordCreated } as any);
    const res = await svc.create({ label: 'Unit test' });

    expect(res.label).toBe('Unit test');
    expect(emitRecordCreated).toHaveBeenCalledTimes(1);
  });

  it('does NOT emit Socket.IO event if DB create fails', async () => {
    const emitRecordCreated = vi.fn();
    const mockPrisma = {
      testRecord: {
        create: vi.fn().mockRejectedValue(new Error('DB write failed')),
      },
    } as any;

    const svc = new TestRecordsService(mockPrisma, { emitRecordCreated } as any);
    await expect(svc.create({ label: 'Fail' })).rejects.toThrow('DB write failed');
    expect(emitRecordCreated).not.toHaveBeenCalled();
  });
});
