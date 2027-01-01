import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { catalogApi, dashboardApi } from '../api/endpoints';
import { PageBody } from '../components/layout/Page';
import { RevenueChart } from '../components/RevenueChart';
import { StockRack } from '../components/StockRack';
import { MovementTypeLabel, StockChange } from '../components/ui/Badge';
import { EmptyState, ErrorAlert } from '../components/ui/Feedback';
import { Section } from '../components/ui/Section';
import { SectionSpinner } from '../components/ui/Spinner';
import { formatDateTime, formatNumber, formatWholeCurrency } from '../lib/format';

/** Overview: revenue, the live stock rack, best sellers and recent activity. */
export function DashboardPage() {
  const { data, isLoading, error } = useQuery({
    queryKey: ['dashboard'],
    queryFn: dashboardApi.summary,
  });
  const products = useQuery({
    queryKey: ['products', 'picker'],
    queryFn: () => catalogApi.products({ pageSize: 100 }),
  });

  if (isLoading) return <SectionSpinner />;
  if (error || !data) {
    return (
      <PageBody>
        <ErrorAlert error={error} title="Could not load the overview" />
      </PageBody>
    );
  }

  const { kpis } = data;
  return (
    <>
      <div className="bg-foam">
        <div className="shell grid items-end gap-x-16 gap-y-8 pb-10 pt-8 lg:grid-cols-2">
          <div>
            <h1>
              <span className="block text-[clamp(5rem,11vw,9.5rem)] leading-[0.8] text-pine">
                {formatWholeCurrency(kpis.revenueLast30Days)}
              </span>
              <span className="mt-4 block font-sans text-2xl font-bold leading-tight">
                invoiced in the last 30 days
              </span>
            </h1>
            <p className="mt-3 max-w-md text-lg">
              From {kpis.confirmedOrdersLast30Days} confirmed orders.{' '}
              <Link to="/orders" className="font-semibold underline underline-offset-4">
                {kpis.draftOrders} drafts
              </Link>{' '}
              are waiting for confirmation.
            </p>
          </div>
          <RevenueChart series={data.revenueByDay} />
        </div>
      </div>

      <PageBody className="space-y-16">
        <Section
          title="On the shelves"
          description={`${formatNumber(kpis.totalUnits)} units worth ${formatWholeCurrency(kpis.inventoryValue)}. Two boxes mark the reorder point, so a yellow pair or less means it is time to buy.`}
          actions={
            <Link to="/alerts" className="link">
              {kpis.lowStockCount} to reorder, {kpis.outOfStockCount} empty
            </Link>
          }
        >
          {products.error ? (
            <ErrorAlert error={products.error} title="Could not load the shelves" />
          ) : (
            <div className="pt-4">
              <StockRack products={products.data?.data ?? []} values={data.stockValueByCategory} />
            </div>
          )}
        </Section>

        <div className="grid gap-x-14 gap-y-14 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
          <Section title="Best sellers" description="By invoiced revenue, last 30 days">
            {data.topProducts.length === 0 ? (
              <EmptyState title="No sales in the last 30 days" />
            ) : (
              <ol className="border-t-[3px] border-ink">
                {data.topProducts.map((product) => (
                  <li
                    key={product.productId}
                    className="flex items-baseline justify-between gap-5 border-b border-line py-3 tabular-nums"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold leading-snug">{product.name}</p>
                      <p className="text-muted">{product.unitsSold} sold</p>
                    </div>
                    <span className="font-display text-3xl font-extrabold leading-none">
                      {formatWholeCurrency(product.revenue)}
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </Section>

          <Section
            title="Latest movements"
            actions={
              <Link to="/movements" className="link">
                Full audit trail
              </Link>
            }
          >
            {data.recentMovements.length === 0 ? (
              <EmptyState title="No movements yet" description="Stock changes will appear here." />
            ) : (
              <div className="relative overflow-x-auto">
                <table className="ledger">
                  <thead>
                    <tr>
                      <th className="num">Units</th>
                      <th>Product</th>
                      <th>By</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.recentMovements.map((movement) => (
                      <tr key={movement.id}>
                        <td className="num w-16">
                          <StockChange quantity={movement.quantity} />
                        </td>
                        <td>
                          <p className="font-semibold leading-snug">{movement.productName}</p>
                          <p className="text-muted">
                            <MovementTypeLabel type={movement.type} />
                          </p>
                        </td>
                        <td className="whitespace-nowrap">
                          <p className="leading-snug">{movement.userName}</p>
                          <p className="text-muted">{formatDateTime(movement.createdAt)}</p>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Section>
        </div>
      </PageBody>
    </>
  );
}
