import { describe, expect, it } from 'vitest';
import { calculateOrderTotals, formatDocumentNumber } from '../../src/domain/money';

describe('calculateOrderTotals', () => {
  it('computes line totals, tax and total in exact cents', () => {
    const totals = calculateOrderTotals(
      [
        { quantity: 3, unitPrice: 0.1 },
        { quantity: 2, unitPrice: 859.99 },
      ],
      0.21,
    );

    expect(totals.lineTotals).toEqual([0.3, 1719.98]);
    expect(totals.subtotal).toBe(1720.28);
    expect(totals.taxAmount).toBe(361.26);
    expect(totals.total).toBe(2081.54);
  });

  it('handles an order with zero tax', () => {
    expect(calculateOrderTotals([{ quantity: 1, unitPrice: 24.99 }], 0)).toMatchObject({
      subtotal: 24.99,
      taxAmount: 0,
      total: 24.99,
    });
  });
});

describe('formatDocumentNumber', () => {
  it('pads the sequence and embeds the UTC year', () => {
    expect(formatDocumentNumber('INV', new Date('2026-03-01T00:00:00Z'), 42)).toBe(
      'INV-2026-000042',
    );
  });
});
