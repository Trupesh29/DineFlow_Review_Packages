import { describe, expect, it } from 'vitest';
import { computeBillFinancials, computeCashSettlement, parseMinorAmount } from '../billing-calculator.js';

describe('M2E Authoritative Financial Calculator (Unit)', () => {
  it('computes exact zero amount, 1 paisa, small amounts, and half-up rounding boundaries', () => {
    // 0 paise -> 0 tax, 0 total
    const zero = computeBillFinancials({
      lineAmountsMinor: [],
      adjustmentMinor: 0n,
      cgstBps: 250,
      sgstBps: 250,
    });
    expect(zero.subtotalMinor).toBe(0n);
    expect(zero.cgstMinor).toBe(0n);
    expect(zero.sgstMinor).toBe(0n);
    expect(zero.totalMinor).toBe(0n);

    // 1 paisa at 250 bps -> floor((1 * 250 + 5000)/10000) = 0
    const onePaisa = computeBillFinancials({
      lineAmountsMinor: [1n],
      adjustmentMinor: 0n,
      cgstBps: 250,
      sgstBps: 250,
    });
    expect(onePaisa.cgstMinor).toBe(0n);
    expect(onePaisa.sgstMinor).toBe(0n);
    expect(onePaisa.totalMinor).toBe(1n);

    // 20 paise at 250 bps -> floor((20 * 250 + 5000)/10000) = floor(10000/10000) = 1 paisa (exact half-up boundary!)
    const twentyPaisa = computeBillFinancials({
      lineAmountsMinor: [20n],
      adjustmentMinor: 0n,
      cgstBps: 250,
      sgstBps: 250,
    });
    expect(twentyPaisa.cgstMinor).toBe(1n);
    expect(twentyPaisa.sgstMinor).toBe(1n);
    expect(twentyPaisa.totalMinor).toBe(22n);

    // 19 paise at 250 bps -> floor((19 * 250 + 5000)/10000) = floor(9750/10000) = 0
    const nineteenPaisa = computeBillFinancials({
      lineAmountsMinor: [19n],
      adjustmentMinor: 0n,
      cgstBps: 250,
      sgstBps: 250,
    });
    expect(nineteenPaisa.cgstMinor).toBe(0n);
    expect(nineteenPaisa.totalMinor).toBe(19n);

    // 100 paise (₹1.00) at 250 bps -> 3 paise CGST + 3 paise SGST = 106 paise
    // 100 * 250 + 5000 = 30000 -> 3
    const hundredPaisa = computeBillFinancials({
      lineAmountsMinor: [100n],
      adjustmentMinor: 0n,
      cgstBps: 250,
      sgstBps: 250,
    });
    expect(hundredPaisa.cgstMinor).toBe(3n);
    expect(hundredPaisa.sgstMinor).toBe(3n);
    expect(hundredPaisa.totalMinor).toBe(106n);

    // 199 paise at 250 bps -> floor((199 * 250 + 5000)/10000) = floor(54750/10000) = 5 paise each -> 209
    const oneNinetyNine = computeBillFinancials({
      lineAmountsMinor: [199n],
      adjustmentMinor: 0n,
      cgstBps: 250,
      sgstBps: 250,
    });
    expect(oneNinetyNine.cgstMinor).toBe(5n);
    expect(oneNinetyNine.sgstMinor).toBe(5n);
    expect(oneNinetyNine.totalMinor).toBe(209n);
  });

  it('computes Ramanam T1 ₹710.00 -> ₹745.50, T2 ₹170.00 -> ₹178.50, and G04-REQ-07 regression example', () => {
    const t1 = computeBillFinancials({
      lineAmountsMinor: [34000n, 8000n, 8000n, 21000n],
      adjustmentMinor: 0n,
      cgstBps: 250,
      sgstBps: 250,
    });
    expect(t1.subtotalMinor).toBe(71000n);
    expect(t1.cgstMinor).toBe(1775n);
    expect(t1.sgstMinor).toBe(1775n);
    expect(t1.totalMinor).toBe(74550n);

    const t2 = computeBillFinancials({
      lineAmountsMinor: [17000n],
      adjustmentMinor: 0n,
      cgstBps: 250,
      sgstBps: 250,
    });
    expect(t2.subtotalMinor).toBe(17000n);
    expect(t2.cgstMinor).toBe(425n);
    expect(t2.sgstMinor).toBe(425n);
    expect(t2.totalMinor).toBe(17850n);

    // G04-REQ-07 example: 96000 - 16000 = 80000 -> 2000 + 2000 = 84000
    const g04 = computeBillFinancials({
      lineAmountsMinor: [96000n],
      adjustmentMinor: 16000n,
      cgstBps: 250,
      sgstBps: 250,
    });
    expect(g04.adjustedSubtotalMinor).toBe(80000n);
    expect(g04.cgstMinor).toBe(2000n);
    expect(g04.sgstMinor).toBe(2000n);
    expect(g04.totalMinor).toBe(84000n);

    // Consolidated rounding vs per-line rounding: two 19-paisa items = 38 paise -> floor((38*250+5000)/10000)=1 (not 0+0)
    const consolidated = computeBillFinancials({
      lineAmountsMinor: [19n, 19n],
      adjustmentMinor: 0n,
      cgstBps: 250,
      sgstBps: 250,
    });
    expect(consolidated.cgstMinor).toBe(1n);

    // Non-default snapshotted tax rates (e.g., 600 bps + 600 bps = 12%)
    const customTax = computeBillFinancials({
      lineAmountsMinor: [10000n],
      adjustmentMinor: 0n,
      cgstBps: 600,
      sgstBps: 600,
    });
    expect(customTax.cgstMinor).toBe(600n);
    expect(customTax.sgstMinor).toBe(600n);
    expect(customTax.totalMinor).toBe(11200n);
  });

  it('rejects negative amounts, malformed decimal strings, overflow bounds, and insufficient cash tender', () => {
    expect(() =>
      computeBillFinancials({ lineAmountsMinor: [-1n], adjustmentMinor: 0n, cgstBps: 250, sgstBps: 250 }),
    ).toThrow();
    expect(() =>
      computeBillFinancials({ lineAmountsMinor: [100n], adjustmentMinor: 200n, cgstBps: 250, sgstBps: 250 }),
    ).toThrow();
    expect(() => parseMinorAmount('-50')).toThrow();
    expect(() => parseMinorAmount('745.50')).toThrow();
    expect(() => parseMinorAmount('01')).toThrow();
    expect(() => parseMinorAmount('9999999999999999')).toThrow();
    expect(parseMinorAmount('999999999999999')).toBe(999_999_999_999_999n);

    const cashOk = computeCashSettlement({ payableMinor: 74550n, cashTenderMinor: 80000n });
    expect(cashOk.amountMinor).toBe(74550n);
    expect(cashOk.changeMinor).toBe(5450n);

    expect(() => computeCashSettlement({ payableMinor: 0n, cashTenderMinor: 100n })).toThrow();
    expect(() => computeCashSettlement({ payableMinor: 74550n, cashTenderMinor: 74549n })).toThrow();
  });
});
