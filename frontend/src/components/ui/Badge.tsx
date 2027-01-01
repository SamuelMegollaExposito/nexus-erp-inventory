import clsx from 'clsx';
import type { MovementType, OrderStatus } from '../../api/types';
import { MOVEMENT_LABELS, ORDER_STATUS_LABELS } from '../../lib/format';

/** Order status: an open box while drafting, a filled one once confirmed. */
export function OrderStatusLabel({ status }: { status: OrderStatus }) {
  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap font-semibold">
      <span
        aria-hidden="true"
        className={clsx(
          'h-3 w-3 flex-none border-2',
          status === 'DRAFT' && 'border-ink',
          status === 'CONFIRMED' && 'border-pine-mid bg-pine-mid',
          status === 'CANCELLED' && 'border-line bg-line',
        )}
      />
      <span className={clsx(status === 'CANCELLED' && 'text-muted line-through')}>
        {ORDER_STATUS_LABELS[status]}
      </span>
    </span>
  );
}

/** Inventory movement type in plain words. */
export function MovementTypeLabel({ type }: { type: MovementType }) {
  return <span className="whitespace-nowrap">{MOVEMENT_LABELS[type]}</span>;
}

/** Signed stock change; receipts are green, withdrawals keep the ink color. */
export function StockChange({ quantity }: { quantity: number }) {
  return (
    <span
      className={clsx(
        'font-display text-2xl font-extrabold leading-none',
        quantity > 0 && 'text-pine-mid',
      )}
    >
      {quantity > 0 ? `+${quantity}` : `\u2212${Math.abs(quantity)}`}
    </span>
  );
}

/** Stock condition derived from the replenishment rule. */
export function StockStatus({ stock, threshold }: { stock: number; threshold: number }) {
  if (stock === 0) return <span className="font-bold text-alert">Out of stock</span>;
  if (stock <= threshold) return <span className="font-bold text-ochre-dark">Running low</span>;
  return <span>In stock</span>;
}

/** Stock bar with a tick at the reorder point; full means four times that level. */
export function StockGauge({ stock, threshold }: { stock: number; threshold: number }) {
  const capacity = Math.max(threshold * 4, 1);
  return (
    <span aria-hidden="true" className="relative block h-3 w-28 bg-mist">
      <span
        className={clsx(
          'absolute inset-y-0 left-0',
          stock <= threshold ? 'bg-ochre' : 'bg-pine-mid',
        )}
        style={{ width: `${Math.min(100, (stock / capacity) * 100)}%` }}
      />
      {threshold > 0 && <span className="absolute -inset-y-1 left-1/4 w-0.5 bg-ink" />}
    </span>
  );
}
