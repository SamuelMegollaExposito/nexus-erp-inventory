import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { catalogApi, salesApi } from '../api/endpoints';
import { PageBody, PageHeader } from '../components/layout/Page';
import { Button } from '../components/ui/Button';
import { ErrorAlert } from '../components/ui/Feedback';
import { Field, Input, Select, Textarea } from '../components/ui/Form';
import { Section } from '../components/ui/Section';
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
      <PageHeader
        eyebrow={
          <Link to="/orders" className="font-semibold underline underline-offset-4">
            All orders
          </Link>
        }
        title="New order"
        description="Saved as a draft. Stock is checked and taken when you confirm it."
      />

      <PageBody>
        <form
          onSubmit={handleSubmit}
          className="grid items-start gap-x-16 gap-y-12 lg:grid-cols-[minmax(0,1fr)_19rem]"
        >
          <div className="min-w-0 space-y-12">
            <Section title="Customer">
              <div className="grid gap-6">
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
                        {customer.name} ({customer.email})
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label="Notes" htmlFor="notes" hint="Printed on the invoice">
                  <Textarea id="notes" value={notes} onChange={(e) => setNotes(e.target.value)} />
                </Field>
              </div>
            </Section>

            <Section title="Products">
              <ul className="border-t-[3px] border-ink">
                {lines.map((line) => {
                  const product = productById.get(line.productId);
                  const exceeds = product && Number(line.quantity) > product.currentStock;
                  return (
                    <li
                      key={line.key}
                      className="grid grid-cols-[minmax(0,1fr)_6rem] items-start gap-x-4 gap-y-2 border-b border-line py-4 sm:grid-cols-[minmax(0,1fr)_6rem_5rem]"
                    >
                      <div className="col-span-2 sm:col-span-1">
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
                              {candidate.name} ({candidate.sku})
                            </option>
                          ))}
                        </Select>
                        {product && (
                          <p className="mt-2 tabular-nums">
                            {formatCurrency(product.unitPrice)} each, {product.currentStock} in
                            stock.
                            {exceeds && (
                              <strong className="block font-bold text-alert">
                                More than we have: confirming will fail until stock arrives.
                              </strong>
                            )}
                          </p>
                        )}
                      </div>
                      <Input
                        aria-label="Quantity"
                        type="number"
                        min="1"
                        step="1"
                        required
                        className="tabular-nums"
                        value={line.quantity}
                        onChange={(e) => updateLine(line.key, { quantity: e.target.value })}
                      />
                      <Button
                        variant="danger"
                        className="self-start justify-self-end !py-2.5"
                        disabled={lines.length === 1}
                        onClick={() =>
                          setLines((current) => current.filter((item) => item.key !== line.key))
                        }
                      >
                        Remove
                      </Button>
                    </li>
                  );
                })}
              </ul>
              <Button
                variant="text"
                className="mt-4"
                onClick={() => setLines((current) => [...current, emptyLine()])}
              >
                Add another product
              </Button>
            </Section>
          </div>

          <div className="bg-mist p-6 lg:sticky lg:top-6">
            <p className="font-semibold">Subtotal</p>
            <p className="mt-1 font-display text-6xl font-extrabold leading-none text-pine">
              {formatCurrency(subtotal)}
            </p>
            <p className="mt-3 text-muted">Tax is added when the draft is saved.</p>
            {create.error && (
              <div className="mt-5">
                <ErrorAlert error={create.error} title="Could not create the order" />
              </div>
            )}
            <Button type="submit" className="mt-6 w-full" loading={create.isPending}>
              Save draft
            </Button>
          </div>
        </form>
      </PageBody>
    </>
  );
}
