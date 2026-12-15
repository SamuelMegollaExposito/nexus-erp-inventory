import { keepPreviousData, useQuery } from '@tanstack/react-query';
import clsx from 'clsx';
import { Plus, Search } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { salesApi } from '../api/endpoints';
import type { OrderStatus } from '../api/types';
import { useAuth } from '../auth/useAuth';
import { OrderStatusBadge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { EmptyState, ErrorAlert, PageHeader, Pagination } from '../components/ui/Feedback';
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
        description="Customer orders. Stock is deducted atomically when an order is confirmed."
        actions={
          hasRole('ADMIN', 'SALES') && (
            <Button icon={<Plus className="h-4 w-4" />} onClick={() => navigate('/orders/new')}>
              New order
            </Button>
          )
        }
      />

      <Card bodyClassName="p-0">
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 md:flex-row md:items-center md:justify-between">
          <div className="flex gap-1 rounded-lg bg-slate-100 p-1">
            {TABS.map((tab) => (
              <button
                key={tab.label}
                type="button"
                onClick={() => {
                  setStatus(tab.value);
                  setPage(1);
                }}
                className={clsx(
                  'rounded-md px-3 py-1.5 text-sm font-medium transition-colors',
                  status === tab.value
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900',
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <div className="relative md:w-80">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              className="pl-9"
              placeholder="Order, invoice or customer…"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </div>
        </div>

        {error && (
          <div className="p-4">
            <ErrorAlert error={error} />
          </div>
        )}

        {isLoading ? (
          <SectionSpinner />
        ) : data && data.data.length > 0 ? (
          <>
            <div className="overflow-x-auto">
              <table className="table-base">
                <thead>
                  <tr>
                    <th>Order</th>
                    <th>Customer</th>
                    <th>Created</th>
                    <th className="text-right">Lines</th>
                    <th className="text-right">Total</th>
                    <th>Status</th>
                    <th>Invoice</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.data.map((order) => (
                    <tr
                      key={order.id}
                      className="cursor-pointer"
                      onClick={() => navigate(`/orders/${order.id}`)}
                    >
                      <td>
                        <Link
                          to={`/orders/${order.id}`}
                          className="font-mono text-sm font-medium text-brand-600 hover:text-brand-700"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {order.orderNumber}
                        </Link>
                      </td>
                      <td className="font-medium text-slate-900">{order.customer.name}</td>
                      <td className="whitespace-nowrap text-slate-500">
                        {formatDate(order.createdAt)}
                      </td>
                      <td className="text-right tabular-nums">{order.itemCount}</td>
                      <td className="text-right font-semibold tabular-nums text-slate-900">
                        {formatCurrency(order.total)}
                      </td>
                      <td>
                        <OrderStatusBadge status={order.status} />
                      </td>
                      <td className="font-mono text-xs text-slate-500">
                        {order.invoiceNumber ?? '—'}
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
          <EmptyState title="No orders found" />
        )}
      </Card>
    </>
  );
}
