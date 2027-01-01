import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { salesApi } from '../api/endpoints';
import type { OrderStatus } from '../api/types';
import { useAuth } from '../auth/useAuth';
import { PageBody, PageHeader } from '../components/layout/Page';
import { OrderStatusLabel } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { EmptyState, ErrorAlert, Pagination } from '../components/ui/Feedback';
import { FilterTabs } from '../components/ui/FilterTabs';
import { Input } from '../components/ui/Form';
import { SectionSpinner } from '../components/ui/Spinner';
import { formatCurrency, formatDate } from '../lib/format';
import { useDebouncedValue } from '../lib/useDebouncedValue';

const TABS: { label: string; value: OrderStatus | '' }[] = [
  { label: 'All', value: '' },
  { label: 'Drafts', value: 'DRAFT' },
  { label: 'Confirmed', value: 'CONFIRMED' },
  { label: 'Cancelled', value: 'CANCELLED' },
];

/** Order list with status tabs and search. */
export function OrdersPage() {
  const { hasRole } = useAuth();
  const navigate = useNavigate();
  const [status, setStatus] = useState<OrderStatus | ''>('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const debouncedSearch = useDebouncedValue(search);

  const params = {
    status: status || undefined,
    search: debouncedSearch || undefined,
    page,
    pageSize: 15,
  };
  const { data, isLoading, error } = useQuery({
    queryKey: ['orders', params],
    queryFn: () => salesApi.orders(params),
    placeholderData: keepPreviousData,
  });

  return (
    <>
      <PageHeader
        title="Orders"
        description="Confirming an order takes its stock and issues the invoice in one step."
        actions={
          hasRole('ADMIN', 'SALES') && (
            <Button onClick={() => navigate('/orders/new')}>New order</Button>
          )
        }
      />

      <PageBody>
        <div className="mb-8 flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
          <FilterTabs
            label="Order status"
            options={TABS}
            value={status}
            onChange={(value) => {
              setStatus(value);
              setPage(1);
            }}
          />
          <Input
            type="search"
            aria-label="Search orders"
            className="md:w-80"
            placeholder="Order, invoice or customer"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />
        </div>

        {error && <ErrorAlert error={error} />}
        {isLoading ? (
          <SectionSpinner />
        ) : data && data.data.length > 0 ? (
          <>
            <div className="relative overflow-x-auto">
              <table className="ledger">
                <thead>
                  <tr>
                    <th>Customer</th>
                    <th>Status</th>
                    <th>Order</th>
                    <th>Invoice</th>
                    <th>Created</th>
                    <th className="num">Lines</th>
                    <th className="num">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {data.data.map((order) => (
                    <tr
                      key={order.id}
                      className="cursor-pointer"
                      onClick={() => navigate(`/orders/${order.id}`)}
                    >
                      <td className="text-lg font-semibold leading-snug">{order.customer.name}</td>
                      <td>
                        <OrderStatusLabel status={order.status} />
                      </td>
                      <td className="whitespace-nowrap">
                        <Link
                          to={`/orders/${order.id}`}
                          className="link"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {order.orderNumber}
                        </Link>
                      </td>
                      <td className="whitespace-nowrap text-muted">
                        {order.invoiceNumber ?? 'Not issued'}
                      </td>
                      <td className="whitespace-nowrap">{formatDate(order.createdAt)}</td>
                      <td className="num">{order.itemCount}</td>
                      <td className="num font-display text-2xl font-extrabold leading-none">
                        {formatCurrency(order.total)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination
              page={data.meta.page}
              totalPages={data.meta.totalPages}
              total={data.meta.total}
              pageSize={data.meta.pageSize}
              onPageChange={setPage}
            />
          </>
        ) : (
          !error && <EmptyState title="No orders found" />
        )}
      </PageBody>
    </>
  );
}
