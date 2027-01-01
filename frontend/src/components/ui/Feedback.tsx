import type { ReactNode } from 'react';
import { ApiError } from '../../api/client';
import { Button } from './Button';

/** Displays an API or network error, including stock shortages when present. */
export function ErrorAlert({ error, title }: { error: unknown; title?: string }) {
  if (!error) return null;
  const message = error instanceof Error ? error.message : 'Something went wrong';
  const shortages = error instanceof ApiError ? error.shortages : [];

  return (
    <div role="alert" className="bg-alert px-5 py-4 text-white">
      <p className="font-display text-2xl font-extrabold leading-tight">
        {title ?? 'Request failed'}
      </p>
      <p className="mt-1">
        {shortages.length
          ? 'Not enough stock to fulfil this order. No changes were saved.'
          : message}
      </p>
      {shortages.length > 0 && (
        <ul className="mt-3 tabular-nums">
          {shortages.map((shortage) => (
            <li
              key={shortage.productId}
              className="flex flex-wrap justify-between gap-x-6 border-t border-white/40 py-2"
            >
              <span className="font-semibold">{shortage.name}</span>
              <span>
                {shortage.requested} requested, {shortage.available} available
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Empty list placeholder. */
export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="border-t-[3px] border-ink py-10">
      <h3 className="text-3xl leading-none">{title}</h3>
      {description && <p className="mt-2 max-w-md text-muted">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

/** Previous/next pager with a range summary. */
export function Pagination({
  page,
  totalPages,
  total,
  pageSize,
  onPageChange,
}: {
  page: number;
  totalPages: number;
  total: number;
  pageSize: number;
  onPageChange: (page: number) => void;
}) {
  if (total === 0) return null;
  const from = (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-4 pt-5 tabular-nums">
      <p>
        {from} to {to} of {total}
      </p>
      {totalPages > 1 && (
        <div className="flex gap-6">
          <Button variant="text" disabled={page <= 1} onClick={() => onPageChange(page - 1)}>
            Previous
          </Button>
          <Button
            variant="text"
            disabled={page >= totalPages}
            onClick={() => onPageChange(page + 1)}
          >
            Next
          </Button>
        </div>
      )}
    </div>
  );
}
