import clsx from 'clsx';
import { useState } from 'react';
import type { DashboardSummary } from '../api/types';
import { formatCurrency, formatDay } from '../lib/format';

/** Daily invoiced revenue. Names the best day until another one is pointed at. */
export function RevenueChart({ series }: { series: DashboardSummary['revenueByDay'] }) {
  const [active, setActive] = useState<number | null>(null);
  const max = Math.max(...series.map((point) => point.revenue), 1);
  const best = series.findIndex((point) => point.revenue === max);
  const shown = active ?? best;
  const point = series[shown];
  const first = series[0];
  const last = series[series.length - 1];

  return (
    <figure>
      <figcaption className="mb-4 tabular-nums">
        {point ? (
          <>
            <strong className="font-bold">{formatDay(point.date)}</strong>
            {active === null && ', the best day'}: {formatCurrency(point.revenue)}
          </>
        ) : (
          'Nothing invoiced in the last 30 days'
        )}
      </figcaption>
      <div
        role="img"
        aria-label={`Invoiced revenue per day from ${first?.date} to ${last?.date}`}
        className="flex h-52 items-end border-b-[3px] border-pine"
        onMouseLeave={() => setActive(null)}
      >
        {series.map((day, index) => (
          <div
            key={day.date}
            className="flex h-full flex-1 items-end px-[1.5px]"
            onMouseEnter={() => setActive(index)}
            onClick={() => setActive(index)}
          >
            <div
              className={clsx('w-full', index === shown ? 'bg-pine' : 'bg-pine-mid')}
              style={{ height: `${(day.revenue / max) * 100}%` }}
            />
          </div>
        ))}
      </div>
      {first && last && (
        <div className="mt-2 flex justify-between text-[15px]">
          <span>{formatDay(first.date)}</span>
          <span>{formatDay(last.date)}</span>
        </div>
      )}
    </figure>
  );
}
