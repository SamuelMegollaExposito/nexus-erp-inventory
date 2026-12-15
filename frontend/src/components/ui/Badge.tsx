import clsx from 'clsx';
import type { ReactNode } from 'react';
import type { MovementType, OrderStatus } from '../../api/types';
import { MOVEMENT_LABELS, ORDER_STATUS_LABELS } from '../../lib/format';

export type BadgeTone = 'gray' | 'green' | 'amber' | 'red' | 'blue' | 'indigo';

const TONES: Record<BadgeTone, string> = {
  gray: 'bg-slate-100 text-slate-700 ring-slate-500/20',
  green: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  amber: 'bg-amber-50 text-amber-800 ring-amber-600/20',
  red: 'bg-rose-50 text-rose-700 ring-rose-600/20',
  blue: 'bg-sky-50 text-sky-700 ring-sky-600/20',
  indigo: 'bg-brand-50 text-brand-700 ring-brand-600/20',
};

/** Small status pill. */
export function Badge({ tone = 'gray', children }: { tone?: BadgeTone; children: ReactNode }) {
  return (
    <span
      className={clsx(
        'inline-flex items-center gap-1 whitespace-nowrap rounded-md px-2 py-0.5 text-xs font-medium ring-1 ring-inset',
        TONES[tone],
      )}
    >
      {children}
    </span>
  );
}

const ORDER_TONES: Record<OrderStatus, BadgeTone> = {
  DRAFT: 'amber',
  CONFIRMED: 'green',
  CANCELLED: 'gray',
};

/** Order status badge. */
export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  return <Badge tone={ORDER_TONES[status]}>{ORDER_STATUS_LABELS[status]}</Badge>;
}

const MOVEMENT_TONES: Record<MovementType, BadgeTone> = {
  IN: 'green',
  OUT: 'red',
  ADJUSTMENT: 'blue',
  ORDER_DEDUCTION: 'indigo',
};

/** Inventory movement type badge. */
export function MovementTypeBadge({ type }: { type: MovementType }) {
  return <Badge tone={MOVEMENT_TONES[type]}>{MOVEMENT_LABELS[type]}</Badge>;
}

/** Stock level badge derived from the replenishment rule. */
export function StockBadge({ stock, threshold }: { stock: number; threshold: number }) {
  if (stock === 0) return <Badge tone="red">Out of stock</Badge>;
  if (stock <= threshold) return <Badge tone="amber">Low stock</Badge>;
  return <Badge tone="green">In stock</Badge>;
}
