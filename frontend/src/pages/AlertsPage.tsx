import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { catalogApi } from '../api/endpoints';
import type { LowStockAlert } from '../api/types';
import { useAuth } from '../auth/useAuth';
import { ProductArt } from '../components/art/ProductArt';
import { PageBody, PageHeader } from '../components/layout/Page';
import { MovementFormModal } from '../components/MovementFormModal';
import { StockStatus } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { EmptyState, ErrorAlert } from '../components/ui/Feedback';
import { SectionSpinner } from '../components/ui/Spinner';
import { formatWholeCurrency } from '../lib/format';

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

  const costOf = (alert: LowStockAlert) => alert.suggestedReorderQuantity * alert.unitPrice;
  const reorderValue = data.reduce((sum, alert) => sum + costOf(alert), 0);
  const emptyCount = data.filter((alert) => alert.currentStock === 0).length;

  return (
    <>
      <PageHeader
        title={data.length > 0 ? `${data.length} products to reorder` : 'Reorder'}
        description={
          data.length > 0
            ? `${emptyCount} of them are already out of stock. Buying the suggested quantities is worth ${formatWholeCurrency(reorderValue)} at list price.`
            : 'Products at or below their reorder point are listed here.'
        }
      />

      <PageBody>
        {error && <ErrorAlert error={error} />}
        {isLoading ? (
          <SectionSpinner />
        ) : data.length === 0 ? (
          !error && (
            <EmptyState
              title="Nothing to reorder"
              description="Every product is above its reorder point."
            />
          )
        ) : (
          <div className="relative overflow-x-auto">
            <table className="ledger">
              <thead>
                <tr>
                  <th className="num">Left</th>
                  <th>Product</th>
                  <th className="num">Reorder at</th>
                  <th className="num">Short by</th>
                  <th className="num">Buy</th>
                  <th className="num">List value</th>
                  {canReceive && (
                    <th>
                      <span className="sr-only">Actions</span>
                    </th>
                  )}
                </tr>
              </thead>
              <tbody>
                {data.map((alert) => (
                  <tr key={alert.id}>
                    <td className="num w-20 font-display text-5xl font-extrabold leading-none">
                      {alert.currentStock}
                    </td>
                    <td>
                      <div className="flex items-center gap-4">
                        <ProductArt
                          category={alert.categoryName}
                          className="hidden h-12 w-16 flex-none md:block"
                        />
                        <div>
                          <p className="text-lg font-semibold leading-snug">{alert.name}</p>
                          <p className="text-[15px]">
                            <StockStatus
                              stock={alert.currentStock}
                              threshold={alert.minStockThreshold}
                            />
                            <span className="ml-3 text-muted">{alert.sku}</span>
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="num">{alert.minStockThreshold}</td>
                    <td className="num">{alert.deficit}</td>
                    <td className="num font-bold">{alert.suggestedReorderQuantity}</td>
                    <td className="num">{formatWholeCurrency(costOf(alert))}</td>
                    {canReceive && (
                      <td className="text-right">
                        <Button
                          variant="text"
                          aria-label={`Receive stock of ${alert.name}`}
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
      </PageBody>

      {receiving && (
        <MovementFormModal open product={receiving} onClose={() => setReceiving(null)} />
      )}
    </>
  );
}
