import { describe, expect, it } from 'vitest';
import { guestClaimLimits, validateEnv } from './env.js';

const limits = (ip?: string, table?: string) => ({ GUEST_CLAIMS_PER_MINUTE_PER_IP: ip, GUEST_CLAIMS_PER_MINUTE_PER_TABLE: table });

describe('Start Ordering limits (D-11)', () => {
  it('are 40 a minute per address and 10 per table unless configured', () => {
    expect(guestClaimLimits({})).toEqual({ GUEST_CLAIMS_PER_MINUTE_PER_IP: 40, GUEST_CLAIMS_PER_MINUTE_PER_TABLE: 10 });
    expect(guestClaimLimits(limits('80', '20'))).toEqual({ GUEST_CLAIMS_PER_MINUTE_PER_IP: 80, GUEST_CLAIMS_PER_MINUTE_PER_TABLE: 20 });
  });

  it.each(['0', '-1', '1.5', 'many', '', '1001'])('refuse %j, at startup too, so a typo cannot switch them off', (bad) => {
    for (const env of [limits(bad), limits(undefined, bad)]) {
      expect(() => guestClaimLimits(env)).toThrow();
      expect(() => validateEnv({ DATABASE_URL: 'postgresql://localhost/x', ...env })).toThrow(/GUEST_CLAIMS_PER_MINUTE/);
    }
  });
});
