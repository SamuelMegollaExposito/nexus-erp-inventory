import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { salesApi } from '../api/endpoints';
import { useAuth } from '../auth/useAuth';
import { PageBody, PageHeader } from '../components/layout/Page';
import { OrderStatusLabel } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { ErrorAlert } from '../components/ui/Feedback';
import { SectionSpinner } from '../components/ui/Spinner';
import { formatCurrency, formatDateTime } from '../lib/format';
import { invalidateStockQueries } from '../lib/queryKeys';

/** Order detail with confirmation, cancellation and invoice download. */
export function OrderDetailPage() {
  const { id = '' } = useParams();
  const { hasRole } = useAuth();
  const queryClient = useQueryClient();
  const canSell = hasRole('ADMIN', 'SALES');
  const [downloadError, setDownloadError] = useState<unknown>(null);
  const [downloading, setDownloading] = useState(false);

  const {
    data: order,
    isLoading,
    error,
  } = useQuery({
    queryKey: ['order', id],
    queryFn: () => salesApi.order(id),
  });

  const confirm = useMutation({
    mutationFn: () => salesApi.confirmOrder(id),
    onSuccess: async (updated) => {
      queryClient.setQueryData(['order', id], updated);
      await invalidateStockQueries(queryClient);
    },
  });
  const cancel = useMutation({
    mutationFn: () => salesApi.cancelOrder(id),
    onSuccess: async (updated) => {
      queryClient.setQueryData(['order', id], updated);
      await queryClient.invalidateQueries({ queryKey: ['orders'] });
    },
  });

  const downloadInvoice = async () => {
    if (!order) return;
    setDownloading(true);
    setDownloadError(null);
    try {
      await salesApi.downloadInvoice(order);
    } catch (err) {
      setDownloadError(err);
    } finally {
      setDownloading(false);
    }
  };

  if (isLoading) return <SectionSpinner />;
  if (error || !order) {
    return (
      <PageBody>
        <ErrorAlert error={error} title="Could not load the order" />
      </PageBody>
    );
  }

  const isDraft = order.status === 'DRAFT';
  const { customer } = order;

  return (
    <>
      <PageHeader
        eyebrow={
          <Link to="/orders" className="font-semibold underline underline-offset-4">
            All orders
          </Link>
        }
        title={order.orderNumber}
        description={<OrderStatusLabel status={order.status} />}
        actions={
          <>
            {isDraft && canSell && (
              <>
                <Button
                  variant="secondary"
                  loading={cancel.isPending}
                  disabled={confirm.isPending}
                  onClick={() => {
                    if (window.confirm(`Cancel draft ${order.orderNumber}?`)) cancel.mutate();
                  }}
                >
                  Cancel draft
                </Button>
                <Button
                  loading={confirm.isPending}
                  disabled={cancel.isPending}
                  onClick={() => confirm.mutate()}
                >
                  Confirm order
                </Button>
              </>
            )}
            {order.status === 'CONFIRMED' && (
              <Button loading={downloading} onClick={downloadInvoice}>
                Download invoice
              </Button>
            )}
          </>
        }
      />

      <PageBody>
        <div className="mb-10 space-y-4 empty:hidden">
          {confirm.error && <ErrorAlert error={confirm.error} title="Order not confirmed" />}
          {cancel.error && <ErrorAlert error={cancel.error} title="Could not cancel the order" />}
          {downloadError !== null && (
            <ErrorAlert error={downloadError} title="Could not download the invoice" />
          )}
          {confirm.isSuccess && (
            <div role="status" className="bg-pine-light px-5 py-4">
              <p className="font-display text-2xl font-extrabold leading-tight">Order confirmed</p>
              <p className="mt-1">
                Stock was deducted, the movements were recorded and invoice {order.invoiceNumber}{' '}
                was issued.
              </p>
            </div>
          )}
        </div>

        <div className="grid gap-x-16 gap-y-12 lg:grid-cols-[minmax(0,1fr)_19rem]">
          <div className="min-w-0">
            <div className="relative overflow-x-auto">
              <table className="ledger">
                <thead>
                  <tr>
                    <th className="num">Units</th>
                    <th>Product</th>
                    <th className="num">Price</th>
                    <th className="num">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {order.items.map((item) => (
                    <tr key={item.id}>
                      <td className="num w-16 font-display text-3xl font-extrabold leading-none">
                        {item.quantity}
                      </td>
                      <td>
                        <p className="text-lg font-semibold leading-snug">{item.productName}</p>
                        <p className="text-[15px] text-muted">{item.productSku}</p>
                      </td>
                      <td className="num">{formatCurrency(item.unitPrice)}</td>
                      <td className="num font-bold">{formatCurrency(item.lineTotal)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <dl className="ml-auto mt-5 max-w-sm space-y-1.5 pr-2 tabular-nums">
              <div className="flex justify-between">
                <dt>Subtotal</dt>
                <dd>{formatCurrency(order.subtotal)}</dd>
              </div>
              <div className="flex justify-between">
                <dt>Tax ({Math.round(order.taxRate * 10000) / 100}%)</dt>
                <dd>{formatCurrency(order.taxAmount)}</dd>
              </div>
              <div className="flex items-baseline justify-between pt-3">
                <dt className="text-xl font-bold">Total</dt>
                <dd className="font-display text-5xl font-extrabold proportional-nums leading-none text-pine">
                  {formatCurrency(order.total)}
                </dd>
              </div>
            </dl>
          </div>

          <div className="space-y-8">
            <section>
              <h2 className="text-2xl leading-none">Bill to</h2>
              <address className="mt-2 not-italic [overflow-wrap:anywhere]">
                <p className="text-lg font-semibold">{customer.name}</p>
                {customer.address && <p>{customer.address}</p>}
                <p>{customer.email}</p>
                {customer.phone && <p>{customer.phone}</p>}
                {customer.taxId && <p>Tax ID {customer.taxId}</p>}
              </address>
            </section>
            <section>
              <h2 className="text-2xl leading-none">Invoice</h2>
              <p className="mt-2">{order.invoiceNumber ?? 'Issued when the order is confirmed.'}</p>
            </section>
            {order.notes && (
              <section>
                <h2 className="text-2xl leading-none">Notes</h2>
                <p className="mt-2 whitespace-pre-line">{order.notes}</p>
              </section>
            )}
            <section>
              <h2 className="text-2xl leading-none">History</h2>
              <ul className="mt-2 space-y-2">
                <li>
                  Created by {order.createdBy.fullName}
                  <span className="block text-muted">{formatDateTime(order.createdAt)}</span>
                </li>
                {order.confirmedAt && (
                  <li>
                    Confirmed{order.confirmedBy && ` by ${order.confirmedBy.fullName}`}
                    <span className="block text-muted">{formatDateTime(order.confirmedAt)}</span>
                  </li>
                )}
                {order.cancelledAt && (
                  <li>
                    Cancelled
                    <span className="block text-muted">{formatDateTime(order.cancelledAt)}</span>
                  </li>
                )}
              </ul>
            </section>
          </div>
        </div>
      </PageBody>
    </>
  );
}
