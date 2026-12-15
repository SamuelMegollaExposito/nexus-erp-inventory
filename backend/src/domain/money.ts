/**
 * Monetary helpers. All arithmetic is performed on integer cents to avoid
 * binary floating point drift; values are converted back to decimal amounts
 * with exactly two fraction digits.
 */

/**
 * @description Converts a decimal amount into integer cents.
 * @param amount - Decimal amount, e.g. `19.99`.
 * @returns The amount in cents, e.g. `1999`.
 */
export function toCents(amount: number): number {
  return Math.round(amount * 100);
}

/**
 * @description Converts integer cents into a decimal amount.
 * @param cents - Amount in cents.
 * @returns The decimal amount.
 */
export function fromCents(cents: number): number {
  return Math.round(cents) / 100;
}

/** Minimal line description required to price an order. */
export interface PricedLineInput {
  quantity: number;
  unitPrice: number;
}

/** Totals computed for an order. */
export interface OrderTotals {
  lineTotals: number[];
  subtotal: number;
  taxAmount: number;
  total: number;
}

/**
 * @description Calculates line totals, subtotal, tax and grand total.
 * Tax is computed once on the subtotal and rounded half-up to the cent.
 * @param lines - Order lines with quantity and unit price.
 * @param taxRate - Tax rate as a fraction (e.g. `0.21`).
 * @returns The computed totals.
 */
export function calculateOrderTotals(lines: PricedLineInput[], taxRate: number): OrderTotals {
  const lineCents = lines.map((line) => toCents(line.unitPrice) * line.quantity);
  const subtotalCents = lineCents.reduce((sum, value) => sum + value, 0);
  const taxCents = Math.round(subtotalCents * taxRate);
  return {
    lineTotals: lineCents.map(fromCents),
    subtotal: fromCents(subtotalCents),
    taxAmount: fromCents(taxCents),
    total: fromCents(subtotalCents + taxCents),
  };
}

/**
 * @description Formats a sequential business document number.
 * @param prefix - Document prefix, e.g. `SO` or `INV`.
 * @param date - Issue date (its UTC year is embedded).
 * @param sequence - Monotonic sequence value.
 * @returns A number such as `INV-2026-000042`.
 */
export function formatDocumentNumber(prefix: string, date: Date, sequence: number): string {
  return `${prefix}-${date.getUTCFullYear()}-${String(sequence).padStart(6, '0')}`;
}
