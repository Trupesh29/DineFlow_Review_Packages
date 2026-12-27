import { describe, expect, it } from 'vitest';
import { tableStatusPresentation } from './tableStatus.ts';

describe('tableStatusPresentation (R04-H STATUS-01)', () => {
  it('maps every implemented status to one tone with an explicit text label', () => {
    expect(tableStatusPresentation({ active: true, operationalStatus: 'AVAILABLE' })).toEqual({ tone: 'success', label: 'AVAILABLE' });
    expect(tableStatusPresentation({ active: true, operationalStatus: 'OCCUPIED' })).toEqual({ tone: 'warning', label: 'OCCUPIED' });
    expect(tableStatusPresentation({ active: true, operationalStatus: 'CLEANING' })).toEqual({ tone: 'info', label: 'CLEANING' });
    expect(tableStatusPresentation({ active: true, operationalStatus: 'DISABLED' })).toEqual({ tone: 'neutral', label: 'DISABLED' });
  });

  it('treats inactive tables as DISABLED whatever their operational status', () => {
    expect(tableStatusPresentation({ active: false, operationalStatus: 'OCCUPIED' })).toEqual({ tone: 'neutral', label: 'DISABLED' });
  });
});
