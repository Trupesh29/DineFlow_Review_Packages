import { z } from 'zod';

export const createTestRecordSchema = z.object({
  label: z.string().trim().min(1, 'Label is required').max(100, 'Label max 100 chars'),
});

export type CreateTestRecordInput = z.infer<typeof createTestRecordSchema>;

export interface TestRecordDto {
  id: string;
  label: string;
  createdAt: string;
}

export interface TestRecordCreatedEvent {
  event: 'test_record.created';
  recordId: string;
  occurredAt: string;
}
