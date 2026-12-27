import { describe, expect, it } from 'vitest';
import { computeBillFinancials, parseMinorAmount } from '../billing-calculator.js';

describe('M2F Billing Financial Calculator & Adjustment Rules', () => {
  it('computes consolidated tax on net adjusted subtotal (A - C) using integer paise', () => {
    // 2x Masala Dosa (34000) + 1x Thatte Idli (21000) + 1x Filter Coffee (8000) + 1x Fresh Lime Soda (8000) = 71000
    // Cancel/waive Filter Coffee (8000) -> net subtotal = 63000 -> CGST 2.5% = 1575, SGST 2.5% = 1575, total = 66150
    const res = computeBillFinancials({
      lineAmountsMinor: [34000n, 21000n, 8000n, 8000n],
      adjustmentMinor: 8000n,
      cgstBps: 250,
      sgstBps: 250,
    });

    expect(res.subtotalMinor).toBe(71000n);
    expect(res.adjustmentMinor).toBe(8000n);
    expect(res.adjustedSubtotalMinor).toBe(63000n);
    expect(res.cgstMinor).toBe(1575n);
    expect(res.sgstMinor).toBe(1575n);
    expect(res.totalMinor).toBe(66150n);
  });

  it('produces zero tax and zero total when all items are cancelled or waived', () => {
    const res = computeBillFinancials({
      lineAmountsMinor: [17000n, 8000n],
      adjustmentMinor: 25000n,
      cgstBps: 250,
      sgstBps: 250,
    });

    expect(res.subtotalMinor).toBe(25000n);
    expect(res.adjustmentMinor).toBe(25000n);
    expect(res.adjustedSubtotalMinor).toBe(0n);
    expect(res.cgstMinor).toBe(0n);
    expect(res.sgstMinor).toBe(0n);
    expect(res.totalMinor).toBe(0n);
  });

  it('rejects negative adjustment exceeding subtotal', () => {
    expect(() =>
      computeBillFinancials({
        lineAmountsMinor: [17000n],
        adjustmentMinor: 18000n,
        cgstBps: 250,
        sgstBps: 250,
      }),
    ).toThrow();
  });

  it('validates non-negative integer paise strings', () => {
    expect(parseMinorAmount('0')).toBe(0n);
    expect(parseMinorAmount('74550')).toBe(74550n);
    expect(() => parseMinorAmount('-100')).toThrow();
    expect(() => parseMinorAmount('12.50')).toThrow();
  });
});
