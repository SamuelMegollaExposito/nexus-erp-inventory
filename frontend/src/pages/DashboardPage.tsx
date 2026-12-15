import { useQuery } from '@tanstack/react-query';
import clsx from 'clsx';
import {
  AlertTriangle,
  ArrowRight,
  DollarSign,
  FileClock,
  PackageCheck,
  TrendingUp,
  type LucideIcon,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { dashboardApi } from '../api/endpoints';
import type { DashboardSummary } from '../api/types';
import { MovementTypeBadge, StockBadge } from '../components/ui/Badge';
import { Card } from '../components/ui/Card';
import { EmptyState, ErrorAlert, PageHeader } from '../components/ui/Feedback';
import { SectionSpinner } from '../components/ui/Spinner';
import {
  formatCompactCurrency,
  formatCurrency,
  formatDateTime,
  formatNumber,
  formatSigned,
} from '../lib/format';

function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  tone,
}: {
  label: string;
  value: string;
  hint: string;
  icon: LucideIcon;
  tone: 'indigo' | 'green' | 'amber' | 'slate';
}) {
  const tones = {
    indigo: 'bg-brand-50 text-brand-600',
    green: 'bg-emerald-50 text-emerald-600',
    amber: 'bg-amber-50 text-amber-600',
    slate: 'bg-slate-100 text-slate-600',
  };
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-card">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-slate-500">{label}</p>
        <div className={clsx('rounded-lg p-2', tones[tone])}>
          <Icon className="h-4 w-4" />
        </div>
      </div>
      <p className="mt-3 text-2xl font-semibold tracking-tight text-slate-900">{value}</p>
      <p className="mt-1 text-xs text-slate-500">{hint}</p>
    </div>
  );
}

function RevenueChart({ series }: { series: DashboardSummary['revenueByDay'] }) {
  const max = Math.max(...series.map((point) => point.revenue), 1);
  return (
    <div>
      <div className="flex h-48 items-end gap-1">
        {series.map((point) => (
          <div key={point.date} className="group relative flex h-full flex-1 items-end">
            <div
              className={clsx(
                'w-full rounded-t-sm transition-colors',
                point.revenue > 0 ? 'bg-brand-500 group-hover:bg-brand-700' : 'bg-slate-100',
              )}
              style={{ height: `${Math.max(2, (point.revenue / max) * 100)}%` }}
            />
            <div className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-2 hidden -translate-x-1/2 whitespace-nowrap rounded-md bg-slate-900 px-2 py-1 text-xs text-white group-hover:block">
              {point.date}: {formatCurrency(point.revenue)} · {point.orders} order(s)
            </div>
          </div>
        ))}
      </div>
      <div className="mt-2 flex justify-between text-[11px] text-slate-400">
        <span>{series[0]?.date}</span>
        <span>{series[series.length - 1]?.date}</span>
      </div>
    </div>
  );
}

function CategoryBars({ rows }: { rows: DashboardSummary['stockValueByCategory'] }) {
  const max = Math.max(...rows.map((row) => row.value), 1);
  return (
    <ul className="space-y-3">
      {rows.map((row) => (
        <li key={row.category}>
          <div className="mb-1 flex justify-between text-sm">
            <span className="font-medium text-slate-700">{row.category}</span>
            <span className="text-slate-500">
              {formatCompactCurrency(row.value)} · {formatNumber(row.units)} u
            </span>
          </div>
          <div className="h-2 rounded-full bg-slate-100">
            <div
              className="h-2 rounded-full bg-brand-500"
              style={{ width: `${(row.value / max) * 100}%` }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}

/** KPI overview: inventory value, revenue, alerts and recent activity. */
export function DashboardPage() {
  const { data, isLoading, error } = useQuery({
    queryKey: ['dashboard'],
    queryFn: dashboardApi.summary,
  });

  if (isLoading) return <SectionSpinner />;
  if (error || !data) return <ErrorAlert error={error} title="Could not load the dashboard" />;

  const { kpis } = data;
  return (
    <>
      <PageHeader
        title="Dashboard"
        description="Real-time overview of stock health and sales performance."
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Inventory value"
          value={formatCurrency(kpis.inventoryValue)}
          hint={`${formatNumber(kpis.totalUnits)} units across ${kpis.activeProducts} products`}
          icon={DollarSign}
          tone="indigo"
        />
        <StatCard
          label="Revenue (30 days)"
          value={formatCurrency(kpis.revenueLast30Days)}
          hint={`${kpis.confirmedOrdersLast30Days} confirmed orders`}
          icon={TrendingUp}
          tone="green"
        />
        <StatCard
          label="Replenishment alerts"
          value={String(kpis.lowStockCount)}
          hint={`${kpis.outOfStockCount} products out of stock`}
          icon={AlertTriangle}
          tone="amber"
        />
        <StatCard
          label="Draft orders"
          value={String(kpis.draftOrders)}
          hint="Awaiting confirmation"
          icon={FileClock}
          tone="slate"
        />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card
          title="Confirmed revenue"
          description="Daily invoiced amount, last 30 days"
          className="lg:col-span-2"
        >
          <RevenueChart series={data.revenueByDay} />
        </Card>
        <Card title="Stock value by category" description="Units on hand × unit price">
          <CategoryBars rows={data.stockValueByCategory} />
        </Card>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card
          title="Products needing replenishment"
          actions={
            <Link
              to="/alerts"
              className="inline-flex items-center gap-1 text-xs font-medium text-brand-600 hover:text-brand-700"
            >
              View all <ArrowRight className="h-3 w-3" />
            </Link>
          }
          bodyClassName="p-0"
        >
          {data.lowStock.length === 0 ? (
            <EmptyState title="All stock levels are healthy" />
          ) : (
            <ul className="divide-y divide-slate-100">
              {data.lowStock.map((product) => (
                <li key={product.id} className="flex items-center justify-between gap-4 px-5 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-900">{product.name}</p>
                    <p className="font-mono text-xs text-slate-500">{product.sku}</p>
                  </div>
                  <div className="flex items-center gap-3 text-right">
                    <span className="text-sm text-slate-600">
                      <span className="font-semibold text-slate-900">{product.currentStock}</span> /{' '}
                      {product.minStockThreshold}
                    </span>
                    <StockBadge
                      stock={product.currentStock}
                      threshold={product.minStockThreshold}
                    />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title="Top products (30 days)" description="By confirmed revenue" bodyClassName="p-0">
          {data.topProducts.length === 0 ? (
            <EmptyState title="No sales in the last 30 days" />
          ) : (
            <ul className="divide-y divide-slate-100">
              {data.topProducts.map((product, index) => (
                <li key={product.productId} className="flex items-center gap-4 px-5 py-3">
                  <span className="flex h-7 w-7 flex-none items-center justify-center rounded-full bg-slate-100 text-xs font-semibold text-slate-600">
                    {index + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-slate-900">{product.name}</p>
                    <p className="text-xs text-slate-500">{product.unitsSold} units sold</p>
                  </div>
                  <span className="text-sm font-semibold text-slate-900">
                    {formatCurrency(product.revenue)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Card
        title="Recent inventory activity"
        className="mt-6"
        actions={
          <Link
            to="/movements"
            className="inline-flex items-center gap-1 text-xs font-medium text-brand-600 hover:text-brand-700"
          >
            Full audit trail <ArrowRight className="h-3 w-3" />
          </Link>
        }
        bodyClassName="overflow-x-auto"
      >
        <table className="table-base">
          <thead>
            <tr>
              <th>When</th>
              <th>Product</th>
              <th>Type</th>
              <th className="text-right">Change</th>
              <th>By</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {data.recentMovements.map((movement) => (
              <tr key={movement.id}>
                <td className="whitespace-nowrap text-slate-500">
                  {formatDateTime(movement.createdAt)}
                </td>
                <td>
                  <span className="font-medium text-slate-900">{movement.productName}</span>
                </td>
                <td>
                  <MovementTypeBadge type={movement.type} />
                </td>
                <td
                  className={clsx(
                    'text-right font-semibold',
                    movement.quantity > 0 ? 'text-emerald-600' : 'text-rose-600',
                  )}
                >
                  {formatSigned(movement.quantity)}
                </td>
                <td>{movement.userName}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {data.recentMovements.length === 0 && (
          <EmptyState title="No movements yet" description="Stock changes will appear here." />
        )}
      </Card>
      <p className="mt-6 flex items-center gap-2 text-xs text-slate-400">
        <PackageCheck className="h-3.5 w-3.5" /> Stock levels always equal the replay of the
        immutable movement log.
      </p>
    </>
  );
}
