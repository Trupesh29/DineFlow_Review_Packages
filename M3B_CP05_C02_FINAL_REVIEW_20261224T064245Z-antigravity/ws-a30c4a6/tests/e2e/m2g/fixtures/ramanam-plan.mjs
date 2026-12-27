/**
 * Independent M2G Ramanam Scenario Manifest & Integer-Minor-Unit Calculator.
 *
 * Implements G04-REQ-06 / G04-REQ-07 financial math strictly from frozen fixture
 * prices without importing production billing logic.
 */

export const RAMANAM_DEMO_TAX = Object.freeze({
  cgstBps: 250n,
  sgstBps: 250n,
  taxPolicyLabel: 'Demo GST (2.5% CGST + 2.5% SGST) — Non-fiscal academic policy',
});

export const RAMANAM_KITCHEN_STATIONS = Object.freeze([
  'Dosa',
  'Idli & Steaming',
  'Main Kitchen',
  'Beverages',
]);

export const RAMANAM_FIXED_ITEMS = Object.freeze({
  MASALA_DOSA: { id: 'ram-item-masala-dosa', name: 'Masala Dosa', station: 'Dosa', unitPriceMinor: 17000n },
  PLAIN_DOSA: { id: 'ram-item-plain-dosa', name: 'Plain Dosa', station: 'Dosa', unitPriceMinor: 13000n },
  RAVA_MASALA_DOSA: { id: 'ram-item-rava-masala-dosa', name: 'Rava Masala Dosa', station: 'Dosa', unitPriceMinor: 22000n },
  FRESH_LIME_SODA: {
    id: 'ram-item-fresh-lime-soda',
    name: 'Fresh Lime Soda (Ginger/Sweet/Salty)',
    station: 'Beverages',
    unitPriceMinor: 8000n,
    requiredModifier: { group: 'Flavor Style', option: 'Sweet', priceDeltaMinor: 0n },
  },
  THATTE_IDLI: { id: 'ram-item-thatte-idli', name: 'Thatte Idli', station: 'Idli & Steaming', unitPriceMinor: 21000n },
  BUTTER_IDLI: { id: 'ram-item-butter-idli', name: 'Butter Idli', station: 'Idli & Steaming', unitPriceMinor: 13500n },
  IDLI_VADA: { id: 'ram-item-idli-vada', name: 'Idli Vada', station: 'Idli & Steaming', unitPriceMinor: 17000n },
  FILTER_COFFEE: {
    id: 'ram-item-south-indian-filter-coffee',
    name: 'South Indian Filter Coffee',
    station: 'Beverages',
    unitPriceMinor: 8000n,
  },
  SWEET_LASSI: { id: 'ram-item-sweet-lassi', name: 'Sweet Lassi', station: 'Beverages', unitPriceMinor: 12000n },
  GINGER_TEA: { id: 'ram-item-ginger-tea', name: 'Ginger Tea', station: 'Beverages', unitPriceMinor: 8000n },
  VEGETABLE_UPMA: { id: 'ram-item-vegetable-upma', name: 'Vegetable Upma', station: 'Main Kitchen', unitPriceMinor: 13000n },
  MALABARI_PAROTTA: {
    id: 'ram-item-malabari-parotta-with-kurma',
    name: 'Malabari Parotta with Kurma',
    station: 'Main Kitchen',
    unitPriceMinor: 28000n,
  },
  RASAM: { id: 'ram-item-rasam', name: 'Rasam', station: 'Main Kitchen', unitPriceMinor: 16000n },
  TOMATO_SOUP: { id: 'ram-item-tomato-soup', name: 'Tomato Soup', station: 'Main Kitchen', unitPriceMinor: 16000n },
  CRISPY_CHEESE_IDLI: {
    id: 'ram-item-crispy-cheese-idli',
    name: 'Crispy Cheese Idli',
    station: 'Main Kitchen',
    unitPriceMinor: 18000n,
  },
});

export function calcHalfUpBps(amountMinor, bps) {
  return (BigInt(amountMinor) * BigInt(bps) + 5000n) / 10000n;
}

export function calculateIndependentBill({
  lines,
  adjustments = [],
  cgstBps = RAMANAM_DEMO_TAX.cgstBps,
  sgstBps = RAMANAM_DEMO_TAX.sgstBps,
}) {
  let grossAcceptedMinor = 0n;
  for (const line of lines) {
    const qty = BigInt(line.quantity);
    const delta = BigInt(line.modifierDeltaMinor ?? 0n);
    grossAcceptedMinor += qty * (BigInt(line.unitPriceMinor) + delta);
  }
  let adjustmentMinor = 0n;
  for (const adj of adjustments) {
    adjustmentMinor += BigInt(adj.amountMinor);
  }
  const adjustedSubtotalMinor = grossAcceptedMinor - adjustmentMinor;
  if (adjustedSubtotalMinor < 0n) {
    throw new Error('Adjusted subtotal cannot be negative');
  }
  const cgstMinor = calcHalfUpBps(adjustedSubtotalMinor, cgstBps);
  const sgstMinor = calcHalfUpBps(adjustedSubtotalMinor, sgstBps);
  const payableMinor = adjustedSubtotalMinor + cgstMinor + sgstMinor;

  return {
    grossAcceptedMinor: grossAcceptedMinor.toString(),
    adjustmentMinor: adjustmentMinor.toString(),
    adjustedSubtotalMinor: adjustedSubtotalMinor.toString(),
    cgstMinor: cgstMinor.toString(),
    sgstMinor: sgstMinor.toString(),
    payableMinor: payableMinor.toString(),
  };
}

function makeExpectedRow({
  key,
  tableNumber,
  partyLabel,
  lines,
  adjustments = [],
  paymentMethod,
  cashTenderMinor = null,
  closureOutcome,
  settledHistorical = false,
}) {
  const calc = calculateIndependentBill({ lines, adjustments });
  const payable = BigInt(calc.payableMinor);
  const tender = cashTenderMinor !== null ? BigInt(cashTenderMinor) : null;
  const change = tender !== null ? (tender - payable).toString() : null;
  const effectiveReceiptCount = paymentMethod ? 1 : 0;
  return {
    key,
    tableNumber,
    partyLabel,
    lines: lines.map((l) => ({
      itemId: l.item.id,
      name: l.item.name,
      station: l.item.station,
      quantity: l.quantity,
      unitPriceMinor: l.unitPriceMinor.toString(),
      source: l.source,
    })),
    adjustments: adjustments.map((a) => ({
      type: a.type,
      itemName: a.itemName,
      amountMinor: a.amountMinor.toString(),
    })),
    ...calc,
    paymentMethod,
    cashTenderMinor: tender !== null ? tender.toString() : null,
    changeMinor: change,
    closureOutcome,
    settledHistorical,
    effectiveReceiptCount,
  };
}

export const M2G_FROZEN_PLAN = [
  makeExpectedRow({
    key: 'T1',
    tableNumber: 'T1',
    partyLabel: 'T1 Standard QR Dining',
    lines: [
      { item: RAMANAM_FIXED_ITEMS.MASALA_DOSA, quantity: 2, unitPriceMinor: RAMANAM_FIXED_ITEMS.MASALA_DOSA.unitPriceMinor, source: 'QR' },
      { item: RAMANAM_FIXED_ITEMS.FRESH_LIME_SODA, quantity: 1, unitPriceMinor: RAMANAM_FIXED_ITEMS.FRESH_LIME_SODA.unitPriceMinor, source: 'QR' },
    ],
    paymentMethod: 'CASH',
    cashTenderMinor: '50000',
    closureOutcome: 'SETTLED',
  }),
  makeExpectedRow({
    key: 'T2',
    tableNumber: 'T2',
    partyLabel: 'T2 Hybrid QR & POS',
    lines: [
      { item: RAMANAM_FIXED_ITEMS.THATTE_IDLI, quantity: 1, unitPriceMinor: RAMANAM_FIXED_ITEMS.THATTE_IDLI.unitPriceMinor, source: 'QR' },
      { item: RAMANAM_FIXED_ITEMS.FILTER_COFFEE, quantity: 1, unitPriceMinor: RAMANAM_FIXED_ITEMS.FILTER_COFFEE.unitPriceMinor, source: 'POS' },
      { item: RAMANAM_FIXED_ITEMS.PLAIN_DOSA, quantity: 1, unitPriceMinor: RAMANAM_FIXED_ITEMS.PLAIN_DOSA.unitPriceMinor, source: 'QR' },
    ],
    paymentMethod: 'UPI_EXTERNAL',
    closureOutcome: 'SETTLED',
  }),
  makeExpectedRow({
    key: 'T3',
    tableNumber: 'T3',
    partyLabel: 'T3 Kitchen Exceptions & Recovery',
    lines: [
      { item: RAMANAM_FIXED_ITEMS.VEGETABLE_UPMA, quantity: 1, unitPriceMinor: RAMANAM_FIXED_ITEMS.VEGETABLE_UPMA.unitPriceMinor, source: 'POS' },
      { item: RAMANAM_FIXED_ITEMS.MALABARI_PAROTTA, quantity: 1, unitPriceMinor: RAMANAM_FIXED_ITEMS.MALABARI_PAROTTA.unitPriceMinor, source: 'POS' },
      { item: RAMANAM_FIXED_ITEMS.TOMATO_SOUP, quantity: 1, unitPriceMinor: RAMANAM_FIXED_ITEMS.TOMATO_SOUP.unitPriceMinor, source: 'POS' },
      { item: RAMANAM_FIXED_ITEMS.RASAM, quantity: 1, unitPriceMinor: RAMANAM_FIXED_ITEMS.RASAM.unitPriceMinor, source: 'POS' },
    ],
    adjustments: [
      { type: 'PRE_PREP_CANCEL', itemName: 'Vegetable Upma', amountMinor: 13000n },
      { type: 'POST_PREP_WAIVER', itemName: 'Malabari Parotta with Kurma', amountMinor: 28000n },
      { type: 'SERVED_WAIVER', itemName: 'Tomato Soup', amountMinor: 16000n },
    ],
    paymentMethod: 'CASH',
    cashTenderMinor: '20000',
    closureOutcome: 'SETTLED',
  }),
  makeExpectedRow({
    key: 'T4-A',
    tableNumber: 'T4',
    partyLabel: 'T4 Party A Unpaid Exception & Historical Recovery',
    lines: [
      { item: RAMANAM_FIXED_ITEMS.RAVA_MASALA_DOSA, quantity: 1, unitPriceMinor: RAMANAM_FIXED_ITEMS.RAVA_MASALA_DOSA.unitPriceMinor, source: 'QR' },
    ],
    paymentMethod: 'CARD_EXTERNAL',
    closureOutcome: 'UNPAID_EXCEPTION',
    settledHistorical: true,
  }),
  makeExpectedRow({
    key: 'T4-B',
    tableNumber: 'T4',
    partyLabel: 'T4 Party B Independent Visit',
    lines: [
      { item: RAMANAM_FIXED_ITEMS.PLAIN_DOSA, quantity: 1, unitPriceMinor: RAMANAM_FIXED_ITEMS.PLAIN_DOSA.unitPriceMinor, source: 'POS' },
    ],
    paymentMethod: 'CASH',
    cashTenderMinor: '15000',
    closureOutcome: 'SETTLED',
  }),
  makeExpectedRow({
    key: 'T5',
    tableNumber: 'T5',
    partyLabel: 'T5 Group Multi-Station Dining',
    lines: [
      { item: RAMANAM_FIXED_ITEMS.MASALA_DOSA, quantity: 1, unitPriceMinor: RAMANAM_FIXED_ITEMS.MASALA_DOSA.unitPriceMinor, source: 'POS' },
      { item: RAMANAM_FIXED_ITEMS.IDLI_VADA, quantity: 1, unitPriceMinor: RAMANAM_FIXED_ITEMS.IDLI_VADA.unitPriceMinor, source: 'POS' },
      { item: RAMANAM_FIXED_ITEMS.RASAM, quantity: 1, unitPriceMinor: RAMANAM_FIXED_ITEMS.RASAM.unitPriceMinor, source: 'POS' },
      { item: RAMANAM_FIXED_ITEMS.SWEET_LASSI, quantity: 1, unitPriceMinor: RAMANAM_FIXED_ITEMS.SWEET_LASSI.unitPriceMinor, source: 'POS' },
    ],
    paymentMethod: 'CARD_EXTERNAL',
    closureOutcome: 'SETTLED',
  }),
  makeExpectedRow({
    key: 'T6-A',
    tableNumber: 'T6',
    partyLabel: 'T6 Family A Turnover & Privacy',
    lines: [
      { item: RAMANAM_FIXED_ITEMS.GINGER_TEA, quantity: 2, unitPriceMinor: RAMANAM_FIXED_ITEMS.GINGER_TEA.unitPriceMinor, source: 'QR' },
    ],
    paymentMethod: 'CASH',
    cashTenderMinor: '20000',
    closureOutcome: 'SETTLED',
  }),
  makeExpectedRow({
    key: 'T6-B',
    tableNumber: 'T6',
    partyLabel: 'T6 Family B Fresh Isolation Visit',
    lines: [
      { item: RAMANAM_FIXED_ITEMS.BUTTER_IDLI, quantity: 1, unitPriceMinor: RAMANAM_FIXED_ITEMS.BUTTER_IDLI.unitPriceMinor, source: 'QR' },
    ],
    paymentMethod: 'UPI_EXTERNAL',
    closureOutcome: 'SETTLED',
  }),
  makeExpectedRow({
    key: 'T7',
    tableNumber: 'T7',
    partyLabel: 'T7 Connectivity Interruption & Recovery',
    lines: [
      { item: RAMANAM_FIXED_ITEMS.CRISPY_CHEESE_IDLI, quantity: 1, unitPriceMinor: RAMANAM_FIXED_ITEMS.CRISPY_CHEESE_IDLI.unitPriceMinor, source: 'QR' },
    ],
    paymentMethod: 'CASH',
    cashTenderMinor: '20000',
    closureOutcome: 'SETTLED',
  }),
  makeExpectedRow({
    key: 'T8',
    tableNumber: 'T8',
    partyLabel: 'T8 Availability & Access Control',
    lines: [],
    paymentMethod: null,
    closureOutcome: null,
  }),
];

export function computeExpectedMasterTotals() {
  let grossMinor = 0n;
  let adjustmentMinor = 0n;
  let adjustedSubtotalMinor = 0n;
  let cgstMinor = 0n;
  let sgstMinor = 0n;
  let payableMinor = 0n;
  let effectiveReceipts = 0;

  for (const row of M2G_FROZEN_PLAN) {
    grossMinor += BigInt(row.grossAcceptedMinor);
    adjustmentMinor += BigInt(row.adjustmentMinor);
    adjustedSubtotalMinor += BigInt(row.adjustedSubtotalMinor);
    cgstMinor += BigInt(row.cgstMinor);
    sgstMinor += BigInt(row.sgstMinor);
    payableMinor += BigInt(row.payableMinor);
    effectiveReceipts += row.effectiveReceiptCount;
  }

  return {
    grossMinor: grossMinor.toString(),
    adjustmentMinor: adjustmentMinor.toString(),
    adjustedSubtotalMinor: adjustedSubtotalMinor.toString(),
    cgstMinor: cgstMinor.toString(),
    sgstMinor: sgstMinor.toString(),
    payableMinor: payableMinor.toString(),
    effectiveReceipts,
  };
}
