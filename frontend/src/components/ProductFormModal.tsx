import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { catalogApi, type ProductPayload } from '../api/endpoints';
import type { Product } from '../api/types';
import { invalidateStockQueries } from '../lib/queryKeys';
import { Button } from './ui/Button';
import { ErrorAlert } from './ui/Feedback';
import { Field, Input, Select, Textarea } from './ui/Form';
import { Modal } from './ui/Modal';

interface FormState {
  sku: string;
  name: string;
  description: string;
  categoryId: string;
  unitPrice: string;
  minStockThreshold: string;
  initialStock: string;
}

const toFormState = (product?: Product): FormState => ({
  sku: product?.sku ?? '',
  name: product?.name ?? '',
  description: product?.description ?? '',
  categoryId: product?.categoryId ?? '',
  unitPrice: product ? product.unitPrice.toFixed(2) : '',
  minStockThreshold: product ? String(product.minStockThreshold) : '5',
  initialStock: '0',
});

/**
 * @description Create/edit product dialog. Stock is read-only when editing:
 * it can only change through audited inventory movements.
 */
export function ProductFormModal({
  open,
  product,
  onClose,
}: {
  open: boolean;
  product?: Product;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const isEdit = Boolean(product);
  const [form, setForm] = useState<FormState>(() => toFormState(product));
  const { data: categories = [] } = useQuery({
    queryKey: ['categories'],
    queryFn: catalogApi.categories,
  });

  const mutation = useMutation({
    mutationFn: () => {
      const payload: ProductPayload = {
        sku: form.sku,
        name: form.name,
        description: form.description.trim() || null,
        categoryId: form.categoryId,
        unitPrice: Number(form.unitPrice),
        minStockThreshold: Number(form.minStockThreshold),
      };
      if (product) {
        const { sku: _sku, ...update } = payload;
        return catalogApi.updateProduct(product.id, update);
      }
      return catalogApi.createProduct({ ...payload, initialStock: Number(form.initialStock) });
    },
    onSuccess: async () => {
      await invalidateStockQueries(queryClient);
      onClose();
    },
  });

  const update = (key: keyof FormState) => (value: string) =>
    setForm((current) => ({ ...current, [key]: value }));

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    mutation.mutate();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEdit ? 'Edit product' : 'New product'}
      description={
        isEdit
          ? 'Stock levels are changed through inventory movements, not here.'
          : 'The opening stock is recorded as a goods receipt in the audit trail.'
      }
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="product-form" loading={mutation.isPending}>
            {isEdit ? 'Save changes' : 'Create product'}
          </Button>
        </>
      }
    >
      <form id="product-form" onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-2">
        <Field label="SKU" htmlFor="sku" hint="Letters, digits and dashes">
          <Input
            id="sku"
            required
            disabled={isEdit}
            value={form.sku}
            onChange={(e) => update('sku')(e.target.value.toUpperCase())}
            placeholder="LAP-DEL-XPS13"
          />
        </Field>
        <Field label="Category" htmlFor="category">
          <Select
            id="category"
            required
            value={form.categoryId}
            onChange={(e) => update('categoryId')(e.target.value)}
          >
            <option value="" disabled>
              Select a category
            </option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Name" htmlFor="name" className="sm:col-span-2">
          <Input
            id="name"
            required
            minLength={2}
            value={form.name}
            onChange={(e) => update('name')(e.target.value)}
          />
        </Field>
        <Field label="Description" htmlFor="description" className="sm:col-span-2">
          <Textarea
            id="description"
            value={form.description}
            onChange={(e) => update('description')(e.target.value)}
          />
        </Field>
        <Field label="Unit price (USD)" htmlFor="price">
          <Input
            id="price"
            type="number"
            min="0"
            step="0.01"
            required
            value={form.unitPrice}
            onChange={(e) => update('unitPrice')(e.target.value)}
          />
        </Field>
        <Field label="Minimum stock threshold" htmlFor="threshold" hint="Alert when stock ≤ this">
          <Input
            id="threshold"
            type="number"
            min="0"
            step="1"
            required
            value={form.minStockThreshold}
            onChange={(e) => update('minStockThreshold')(e.target.value)}
          />
        </Field>
        {!isEdit && (
          <Field label="Opening stock" htmlFor="initialStock">
            <Input
              id="initialStock"
              type="number"
              min="0"
              step="1"
              value={form.initialStock}
              onChange={(e) => update('initialStock')(e.target.value)}
            />
          </Field>
        )}
        {mutation.error && (
          <div className="sm:col-span-2">
            <ErrorAlert error={mutation.error} title="Could not save the product" />
          </div>
        )}
      </form>
    </Modal>
  );
}
