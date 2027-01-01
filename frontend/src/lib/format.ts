import type { MovementType, OrderStatus, Role } from '../api/types';

const currency = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const compactCurrency = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  notation: 'compact',
  maximumFractionDigits: 1,
});
const wholeCurrency = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
});
const integer = new Intl.NumberFormat('en-US');

/** @param value - Amount in USD. @returns e.g. `$1,234.50`. */
export const formatCurrency = (value: number): string => currency.format(value);

/** @param value - Amount in USD. @returns e.g. `$12.3K`. */
export const formatCompactCurrency = (value: number): string => compactCurrency.format(value);

/** @param value - Amount in USD. @returns Rounded to dollars, e.g. `$12,346`. */
export const formatWholeCurrency = (value: number): string => wholeCurrency.format(value);

/** @param value - Integer. @returns e.g. `12,345`. */
export const formatNumber = (value: number): string => integer.format(value);

/** @param iso - ISO date string. @returns e.g. `Dec 15, 2026`. */
export const formatDate = (iso: string): string =>
  new Date(iso).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });

/** @param iso - ISO date string. @returns e.g. `Dec 15, 2026, 10:42 AM`. */
export const formatDateTime = (iso: string): string =>
  new Date(iso).toLocaleString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });

/** @param day - Calendar day (`YYYY-MM-DD`). @returns e.g. `Dec 15`, in any time zone. */
export const formatDay = (day: string): string =>
  new Date(`${day}T00:00:00Z`).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });

export const ROLE_LABELS: Record<Role, string> = {
  ADMIN: 'Administrator',
  WAREHOUSE_MANAGER: 'Warehouse manager',
  SALES: 'Sales',
};

export const MOVEMENT_LABELS: Record<MovementType, string> = {
  IN: 'Goods receipt',
  OUT: 'Stock out',
  ADJUSTMENT: 'Adjustment',
  ORDER_DEDUCTION: 'Order deduction',
};

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  DRAFT: 'Draft',
  CONFIRMED: 'Confirmed',
  CANCELLED: 'Cancelled',
};
