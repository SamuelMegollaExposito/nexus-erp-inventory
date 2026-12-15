import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Plus, Trash2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { catalogApi, salesApi } from '../api/endpoints';
import { StockBadge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { ErrorAlert, PageHeader } from '../components/ui/Feedback';
import { Field, Input, Select, Textarea } from '../components/ui/Form';
import { SectionSpinner } from '../components/ui/Spinner';
import { formatCurrency } from '../lib/format';

interface Line {
  key: number;
  productId: string;
  quantity: string;
}

let nextKey = 1;
const emptyLine = (): Line => ({ key: nextKey++, productId: '', quantity: '1' });

/**
 * Draft order editor. Prices are snapshotted and totals (including tax) are
 * computed by the API; the figures here are a live preview.
 */
export function NewOrderPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [customerId, setCustomerId] = useState('');
  const [notes, setNotes] = useState('');
  const [lines, setLines] = useState<Line[]>([emptyLine()]);

  const customers = useQuery({ queryKey: ['customers'], queryFn: salesApi.customers });
  const products = useQuery({
    queryKey: ['products', 'picker'],
    queryFn: () => catalogApi.products({ pageSize: 100 }),
  });
  const productById = new Map((products.data?.data ?? []).map((p) => [p.id, p]));

  const subtotal = lines.reduce((sum, line) => {
    const product = productById.get(line.productId);
    return sum + (product ? product.unitPrice * Number(line.quantity || 0) : 0);
  }, 0);

  const create = useMutation({
    mutationFn: () =>
      salesApi.createOrder({
        customerId,
        notes: notes.trim() || null,
        items: lines
          .filter((line) => line.productId)
          .map((line) => ({ productId: line.productId, quantity: Number(line.quantity) })),
      }),
    onSuccess: async (order) => {
      await queryClient.invalidateQueries({ queryKey: ['orders'] });
      navigate(`/orders/${order.id}`);
    },
  });

  const updateLine = (key: number, patch: Partial<Line>) =>
    setLines((current) => current.map((line) => (line.key === key ? { ...line, ...patch } : line)));

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    create.mutate();
  };

  if (customers.isLoading || products.isLoading) return <SectionSpinner />;

  return (
    <>
      <Link
        to="/orders"
        className="mb-4 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-700"
      >
        <ArrowLeft className="h-4 w-4" /> Back to orders
      </Link>
      <PageHeader
        title="New order"
        description="Create a draft. Stock is validated and deducted when you confirm it."
      />

      <form onSubmit={handleSubmit} className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card title="Customer">
            <div className="grid gap-4">
              <Field label="Bill to" htmlFor="customer">
                <Select
                  id="customer"
                  required
                  value={customerId}
                  onChange={(e) => setCustomerId(e.target.value)}
                >
                  <option value="" disabled>
                    Select a customer
                  </option>
                  {customers.data?.map((customer) => (
                    <option key={customer.id} value={customer.id}>
                      {customer.name} — {customer.email}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Notes" htmlFor="notes" hint="Printed on the invoice">
                <Textarea id="notes" value={notes} onChange={(e) => setNotes(e.target.value)} />
              </Field>
            </div>
          </Card>

          <Card
            title="Order lines"
            actions={
              <Button
                variant="secondary"
                size="sm"
                icon={<Plus className="h-4 w-4" />}
                onClick={() => setLines((current) => [...current, emptyLine()])}
              >
                Add line
              </Button>
            }
          >
            <div className="space-y-3">
              {lines.map((line) => {
                const product = productById.get(line.productId);
                const exceeds = product && Number(line.quantity) > product.currentStock;
                return (
                  <div
                    key={line.key}
                    className="grid gap-3 rounded-lg border border-slate-200 p-3 sm:grid-cols-[1fr_7rem_auto]"
                  >
                    <div>
                      <Select
                        aria-label="Product"
                        required
                        value={line.productId}
                        onChange={(e) => updateLine(line.key, { productId: e.target.value })}
                      >
                        <option value="" disabled>
                          Select a product
                        </option>
                        {products.data?.data.map((candidate) => (
                          <option key={candidate.id} value={candidate.id}>
                            {candidate.sku} — {candidate.name}
                          </option>
                        ))}
                      </Select>
                      {product && (
                        <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                          <span>{formatCurrency(product.unitPrice)} / unit</span>
                          <span>·</span>
                          <span>{product.currentStock} in stock</span>
                          <StockBadge
                            stock={product.currentStock}
                            threshold={product.minStockThreshold}
                          />
                          {exceeds && (
                            <span className="font-medium text-amber-700">
                              Exceeds current stock: confirmation will be rejected unless restocked.
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                    <Input
                      aria-label="Quantity"
                      type="number"
                      min="1"
                      step="1"
                      required
                      value={line.quantity}
                      onChange={(e) => updateLine(line.key, { quantity: e.target.value })}
                    />
                    <Button
                      variant="ghost"
                      aria-label="Remove line"
                      disabled={lines.length === 1}
                      icon={<Trash2 className="h-4 w-4" />}
                      onClick={() =>
                        setLines((current) => current.filter((item) => item.key !== line.key))
                      }
                    />
                  </div>
                );
              })}
            </div>
          </Card>
        </div>

        <div>
          <Card title="Summary" className="lg:sticky lg:top-8">
            <dl className="space-y-2 text-sm">
              <div className="flex justify-between">
                <dt className="text-slate-500">Lines</dt>
                <dd className="font-medium">{lines.filter((l) => l.productId).length}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Subtotal (preview)</dt>
                <dd className="font-semibold text-slate-900">{formatCurrency(subtotal)}</dd>
              </div>
            </dl>
            <p className="mt-3 text-xs text-slate-500">
              Taxes and final totals are calculated by the server when the draft is saved.
            </p>
            {create.error && (
              <div className="mt-4">
                <ErrorAlert error={create.error} title="Could not create the order" />
              </div>
            )}
            <Button type="submit" className="mt-5 w-full" loading={create.isPending}>
              Save draft
            </Button>
          </Card>
        </div>
      </form>
    </>
  );
}
