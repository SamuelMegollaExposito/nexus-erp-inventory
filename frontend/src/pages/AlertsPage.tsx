import { useQuery } from '@tanstack/react-query';
import { PackagePlus } from 'lucide-react';
import { useState } from 'react';
import { catalogApi } from '../api/endpoints';
import type { LowStockAlert } from '../api/types';
import { useAuth } from '../auth/useAuth';
import { MovementFormModal } from '../components/MovementFormModal';
import { StockBadge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { EmptyState, ErrorAlert, PageHeader } from '../components/ui/Feedback';
import { SectionSpinner } from '../components/ui/Spinner';
import { formatCurrency } from '../lib/format';

/** Replenishment alerts: products whose stock is at or below the threshold. */
export function AlertsPage() {
  const { hasRole } = useAuth();
  const canReceive = hasRole('ADMIN', 'WAREHOUSE_MANAGER');
  const [receiving, setReceiving] = useState<LowStockAlert | null>(null);
  const {
    data = [],
    isLoading,
    error,
  } = useQuery({
    queryKey: ['alerts', 'low-stock'],
    queryFn: catalogApi.lowStock,
  });

  const reorderValue = data.reduce(
    (sum, alert) => sum + alert.suggestedReorderQuantity * alert.unitPrice,
    0,
  );

  return (
    <>
      <PageHeader
        title="Stock alerts"
        description="Products whose stock is at or below their minimum threshold, most critical first."
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-5">
          <p className="text-sm font-medium text-amber-800">Products to replenish</p>
          <p className="mt-2 text-2xl font-semibold text-amber-900">{data.length}</p>
        </div>
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-5">
          <p className="text-sm font-medium text-rose-800">Out of stock</p>
          <p className="mt-2 text-2xl font-semibold text-rose-900">
            {data.filter((alert) => alert.currentStock === 0).length}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-sm font-medium text-slate-600">Suggested purchase value</p>
          <p className="mt-2 text-2xl font-semibold text-slate-900">
            {formatCurrency(reorderValue)}
          </p>
        </div>
      </div>

      <Card bodyClassName="p-0">
        {error && (
          <div className="p-4">
            <ErrorAlert error={error} />
          </div>
        )}
        {isLoading ? (
          <SectionSpinner />
        ) : data.length === 0 ? (
          <EmptyState
            title="No active alerts"
            description="Every product is above its threshold."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="table-base">
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Category</th>
                  <th className="text-right">Stock</th>
                  <th className="text-right">Threshold</th>
                  <th className="text-right">Deficit</th>
                  <th className="text-right">Suggested reorder</th>
                  <th>Status</th>
                  {canReceive && <th />}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.map((alert) => (
                  <tr key={alert.id}>
                    <td>
                      <p className="font-medium text-slate-900">{alert.name}</p>
                      <p className="font-mono text-xs text-slate-500">{alert.sku}</p>
                    </td>
                    <td>{alert.categoryName}</td>
                    <td className="text-right font-semibold tabular-nums">{alert.currentStock}</td>
                    <td className="text-right tabular-nums">{alert.minStockThreshold}</td>
                    <td className="text-right tabular-nums text-rose-600">{alert.deficit}</td>
                    <td className="text-right tabular-nums">{alert.suggestedReorderQuantity} u</td>
                    <td>
                      <StockBadge stock={alert.currentStock} threshold={alert.minStockThreshold} />
                    </td>
                    {canReceive && (
                      <td className="text-right">
                        <Button
                          size="sm"
                          variant="secondary"
                          icon={<PackagePlus className="h-4 w-4" />}
                          onClick={() => setReceiving(alert)}
                        >
                          Receive stock
                        </Button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {receiving && (
        <MovementFormModal open product={receiving} onClose={() => setReceiving(null)} />
      )}
    </>
  );
}
