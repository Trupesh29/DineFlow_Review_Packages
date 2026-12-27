import { z } from 'zod';

export const healthLiveSchema = z.object({
  status: z.literal('ok'),
  service: z.string(),
  timestamp: z.string(),
});

export type HealthLiveResponse = z.infer<typeof healthLiveSchema>;

export const healthReadySchema = z.object({
  status: z.enum(['ready', 'unavailable']),
  database: z.enum(['up', 'down']),
  timestamp: z.string(),
});

export type HealthReadyResponse = z.infer<typeof healthReadySchema>;
