import { describe, expect, it } from 'vitest';
import { calculateConsolidatedTax, calculateDemoTaxComponent } from '../../menu/menu-quotation.service.js';
import { buildBillItemDescription } from '../order-acceptance.service.js';

describe('M2C Monetary, Tax & Quotation Unit Tests (G04-REQ-05/06/07)', () => {
  it('computes half-up rounding for demo CGST and SGST in integer paise', () => {
    // G04-REQ-07 regression example: S = ₹800 (80000 paise), 250 bps each -> ₹20 (2000) + ₹20 (2000) = ₹840 (84000)
    const tax = calculateConsolidatedTax(80000n, 250, 250);
    expect(tax.cgstMinor).toBe(2000n);
    expect(tax.sgstMinor).toBe(2000n);
    expect(tax.totalMinor).toBe(84000n);

    // Exact half-up boundary: 20 paise * 250 bps = 5000 -> (5000 + 5000) / 10000 = 1 paisa
    expect(calculateDemoTaxComponent(20n, 250)).toBe(1n);
    // Below half-up boundary: 19 paise * 250 bps = 4750 -> (4750 + 5000) / 10000 = 0 paise
    expect(calculateDemoTaxComponent(19n, 250)).toBe(0n);
    // Odd amount: ₹740 (74000 paise) -> 1850 + 1850 = 77700
    const ramanamExample = calculateConsolidatedTax(74000n, 250, 250);
    expect(ramanamExample.cgstMinor).toBe(1850n);
    expect(ramanamExample.sgstMinor).toBe(1850n);
    expect(ramanamExample.totalMinor).toBe(77700n);
  });

  it('demonstrates consolidated tax rounding vs sum of per-order rounded taxes', () => {
    // Two orders of 1020 paise (₹10.20) each:
    // Per-order CGST = (1020*250 + 5000) / 10000 = 26 paise each -> sum = 52 paise
    // Consolidated CGST on 2040 paise = (2040*250 + 5000) / 10000 = 51 paise
    const perOrder1 = calculateDemoTaxComponent(1020n, 250);
    const perOrder2 = calculateDemoTaxComponent(1020n, 250);
    const consolidated = calculateDemoTaxComponent(2040n, 250);
    expect(perOrder1 + perOrder2).toBe(52n);
    expect(consolidated).toBe(51n);
  });

  it('rejects negative subtotals and invalid tax basis points', () => {
    expect(() => calculateDemoTaxComponent(-1n, 250)).toThrow();
    expect(() => calculateDemoTaxComponent(1000n, -1)).toThrow();
    expect(() => calculateDemoTaxComponent(1000n, 2.5)).toThrow();
  });

  it('formats immutable BillItem descriptions consistently', () => {
    expect(buildBillItemDescription('Masala Dosa', null, [])).toBe('Masala Dosa');
    expect(buildBillItemDescription('Filter Coffee', 'Large', ['Extra Strong'])).toBe(
      'Filter Coffee (Large) [Extra Strong]',
    );
  });
});
