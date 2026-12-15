import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { catalogApi, inventoryApi, type MovementPayload } from '../api/endpoints';
import type { Product } from '../api/types';
import { formatSigned } from '../lib/format';
import { invalidateStockQueries } from '../lib/queryKeys';
import { Button } from './ui/Button';
import { ErrorAlert } from './ui/Feedback';
import { Field, Input, Select, Textarea } from './ui/Form';
import { Modal } from './ui/Modal';

type ManualType = 'IN' | 'OUT' | 'ADJUSTMENT';

const TYPE_OPTIONS: { value: ManualType; label: string; hint: string }[] = [
  { value: 'IN', label: 'Goods receipt (IN)', hint: 'Units received from a supplier' },
  { value: 'OUT', label: 'Stock out (OUT)', hint: 'Damaged, lost or transferred units' },
  {
    value: 'ADJUSTMENT',
    label: 'Cycle count adjustment',
    hint: 'Set stock to the counted quantity',
  },
];

/**
 * @description Registers a manual inventory movement. When `product` is given
 * the product picker is locked to it.
 */
export function MovementFormModal({
  open,
  product,
  defaultType = 'IN',
  onClose,
}: {
  open: boolean;
  product?: Product;
  defaultType?: ManualType;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const [type, setType] = useState<ManualType>(defaultType);
  const [productId, setProductId] = useState(product?.id ?? '');
  const [quantity, setQuantity] = useState('');
  const [reason, setReason] = useState('');

  const { data: productPage } = useQuery({
    queryKey: ['products', 'picker'],
    queryFn: () => catalogApi.products({ pageSize: 100 }),
    enabled: open && !product,
  });
  const products = product ? [product] : (productPage?.data ?? []);
  const selected = products.find((candidate) => candidate.id === productId);

  const amount = Number(quantity);
  const preview =
    selected && quantity !== '' && Number.isFinite(amount)
      ? type === 'ADJUSTMENT'
        ? amount
        : selected.currentStock + (type === 'IN' ? amount : -amount)
      : null;

  const mutation = useMutation({
    mutationFn: () => {
      const payload: MovementPayload =
        type === 'ADJUSTMENT'
          ? { type, productId, countedStock: amount, reason }
          : { type, productId, quantity: amount, reason };
      return inventoryApi.createMovement(payload);
    },
    onSuccess: async () => {
      await invalidateStockQueries(queryClient);
      onClose();
    },
  });

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    mutation.mutate();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Register inventory movement"
      description="Every movement is stored in an immutable audit trail with your name."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="movement-form" loading={mutation.isPending}>
            Register movement
          </Button>
        </>
      }
    >
      <form id="movement-form" onSubmit={handleSubmit} className="space-y-4">
        <Field
          label="Movement type"
          htmlFor="type"
          hint={TYPE_OPTIONS.find((o) => o.value === type)?.hint}
        >
          <Select id="type" value={type} onChange={(e) => setType(e.target.value as ManualType)}>
            {TYPE_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Product" htmlFor="product">
          <Select
            id="product"
            required
            disabled={Boolean(product)}
            value={productId}
            onChange={(e) => setProductId(e.target.value)}
          >
            <option value="" disabled>
              Select a product
            </option>
            {products.map((candidate) => (
              <option key={candidate.id} value={candidate.id}>
                {candidate.sku} — {candidate.name} (stock {candidate.currentStock})
              </option>
            ))}
          </Select>
        </Field>
        <Field
          label={type === 'ADJUSTMENT' ? 'Counted stock' : 'Quantity'}
          htmlFor="quantity"
          hint={
            preview !== null && selected
              ? `Stock ${selected.currentStock} → ${preview} (${formatSigned(preview - selected.currentStock)})`
              : undefined
          }
        >
          <Input
            id="quantity"
            type="number"
            required
            min={type === 'ADJUSTMENT' ? 0 : 1}
            step="1"
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
          />
        </Field>
        <Field
          label="Reason"
          htmlFor="reason"
          hint="Required for auditing (e.g. PO number, RMA, count sheet)"
        >
          <Textarea
            id="reason"
            required
            minLength={3}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        </Field>
        {mutation.error && <ErrorAlert error={mutation.error} title="Movement rejected" />}
      </form>
    </Modal>
  );
}
