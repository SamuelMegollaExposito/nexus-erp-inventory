import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Ban, CheckCircle2, FileDown, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { salesApi } from '../api/endpoints';
import { useAuth } from '../auth/useAuth';
import { OrderStatusBadge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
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
  if (error || !order) return <ErrorAlert error={error} title="Could not load the order" />;

  const isDraft = order.status === 'DRAFT';

  return (
    <>
      <Link
        to="/orders"
        className="mb-4 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-700"
      >
        <ArrowLeft className="h-4 w-4" /> Back to orders
      </Link>

      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="font-mono text-xl font-semibold text-slate-900">{order.orderNumber}</h1>
            <OrderStatusBadge status={order.status} />
          </div>
          <p className="mt-1 text-sm text-slate-500">
            Created {formatDateTime(order.createdAt)} by {order.createdBy.fullName}
            {order.confirmedAt &&
              ` · Confirmed ${formatDateTime(order.confirmedAt)} by ${order.confirmedBy?.fullName ?? '—'}`}
            {order.cancelledAt && ` · Cancelled ${formatDateTime(order.cancelledAt)}`}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {isDraft && canSell && (
            <>
              <Button
                variant="secondary"
                icon={<Ban className="h-4 w-4" />}
                loading={cancel.isPending}
                disabled={confirm.isPending}
                onClick={() => {
                  if (window.confirm(`Cancel draft ${order.orderNumber}?`)) cancel.mutate();
                }}
              >
                Cancel draft
              </Button>
              <Button
                icon={<CheckCircle2 className="h-4 w-4" />}
                loading={confirm.isPending}
                disabled={cancel.isPending}
                onClick={() => confirm.mutate()}
              >
                Confirm order
              </Button>
            </>
          )}
          {order.status === 'CONFIRMED' && (
            <Button
              icon={<FileDown className="h-4 w-4" />}
              loading={downloading}
              onClick={downloadInvoice}
            >
              Download invoice
            </Button>
          )}
        </div>
      </div>

      <div className="space-y-4">
        {confirm.error && <ErrorAlert error={confirm.error} title="Confirmation rolled back" />}
        {cancel.error && <ErrorAlert error={cancel.error} title="Could not cancel the order" />}
        {downloadError !== null && (
          <ErrorAlert error={downloadError} title="Could not download the invoice" />
        )}
        {confirm.isSuccess && (
          <div className="flex items-center gap-3 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
            <ShieldCheck className="h-5 w-5 text-emerald-600" />
            Order confirmed in a single transaction: stock deducted, movements audited and invoice{' '}
            <span className="font-mono font-semibold">{order.invoiceNumber}</span> issued.
          </div>
        )}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card title="Order lines" className="lg:col-span-2" bodyClassName="overflow-x-auto">
          <table className="table-base">
            <thead>
              <tr>
                <th>Product</th>
                <th className="text-right">Qty</th>
                <th className="text-right">Unit price</th>
                <th className="text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {order.items.map((item) => (
                <tr key={item.id}>
                  <td>
                    <p className="font-medium text-slate-900">{item.productName}</p>
                    <p className="font-mono text-xs text-slate-500">{item.productSku}</p>
                  </td>
                  <td className="text-right tabular-nums">{item.quantity}</td>
                  <td className="text-right tabular-nums">{formatCurrency(item.unitPrice)}</td>
                  <td className="text-right font-semibold tabular-nums text-slate-900">
                    {formatCurrency(item.lineTotal)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <dl className="ml-auto mt-4 max-w-xs space-y-2 px-5 pb-5 text-sm">
            <div className="flex justify-between">
              <dt className="text-slate-500">Subtotal</dt>
              <dd className="tabular-nums">{formatCurrency(order.subtotal)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-500">Tax ({Math.round(order.taxRate * 10000) / 100}%)</dt>
              <dd className="tabular-nums">{formatCurrency(order.taxAmount)}</dd>
            </div>
            <div className="flex justify-between border-t border-slate-200 pt-2 text-base font-semibold text-slate-900">
              <dt>Total</dt>
              <dd className="tabular-nums">{formatCurrency(order.total)}</dd>
            </div>
          </dl>
        </Card>

        <div className="space-y-6">
          <Card title="Customer">
            <p className="font-medium text-slate-900">{order.customer.name}</p>
            <div className="mt-2 space-y-1 text-sm text-slate-500">
              <p>{order.customer.email}</p>
              {order.customer.phone && <p>{order.customer.phone}</p>}
              {order.customer.address && <p>{order.customer.address}</p>}
              {order.customer.taxId && <p>Tax ID: {order.customer.taxId}</p>}
            </div>
          </Card>
          <Card title="Invoice">
            {order.invoiceNumber ? (
              <p className="font-mono text-sm font-semibold text-slate-900">
                {order.invoiceNumber}
              </p>
            ) : (
              <p className="text-sm text-slate-500">
                Issued automatically when the order is confirmed.
              </p>
            )}
          </Card>
          {order.notes && (
            <Card title="Notes">
              <p className="whitespace-pre-line text-sm text-slate-600">{order.notes}</p>
            </Card>
          )}
        </div>
      </div>
    </>
  );
}
