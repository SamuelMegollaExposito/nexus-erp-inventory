import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeftRight, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { catalogApi } from '../api/endpoints';
import type { Product } from '../api/types';
import { useAuth } from '../auth/useAuth';
import { MovementFormModal } from '../components/MovementFormModal';
import { ProductFormModal } from '../components/ProductFormModal';
import { StockBadge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { EmptyState, ErrorAlert, PageHeader, Pagination } from '../components/ui/Feedback';
import { Input, Select } from '../components/ui/Form';
import { SectionSpinner } from '../components/ui/Spinner';
import { formatCurrency } from '../lib/format';
import { invalidateStockQueries } from '../lib/queryKeys';
import { useDebouncedValue } from '../lib/useDebouncedValue';

const PAGE_SIZE = 12;

type Dialog =
  | { kind: 'create' }
  | { kind: 'edit'; product: Product }
  | { kind: 'movement'; product: Product }
  | null;

/** Catalog management: search, filter, create, edit, deactivate, move stock. */
export function ProductsPage() {
  const { hasRole } = useAuth();
  const canManage = hasRole('ADMIN', 'WAREHOUSE_MANAGER');
  const canDeactivate = hasRole('ADMIN');
  const queryClient = useQueryClient();

  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [lowStock, setLowStock] = useState(false);
  const [page, setPage] = useState(1);
  const [dialog, setDialog] = useState<Dialog>(null);
  const debouncedSearch = useDebouncedValue(search);

  const { data: categories = [] } = useQuery({
    queryKey: ['categories'],
    queryFn: catalogApi.categories,
  });
  const params = {
    search: debouncedSearch || undefined,
    categoryId: categoryId || undefined,
    lowStock: lowStock || undefined,
    page,
    pageSize: PAGE_SIZE,
  };
  const { data, isLoading, error } = useQuery({
    queryKey: ['products', params],
    queryFn: () => catalogApi.products(params),
    placeholderData: keepPreviousData,
  });

  const deactivate = useMutation({
    mutationFn: (id: string) => catalogApi.deactivateProduct(id),
    onSuccess: () => invalidateStockQueries(queryClient),
  });

  const resetPage =
    <T,>(setter: (value: T) => void) =>
    (value: T) => {
      setter(value);
      setPage(1);
    };

  return (
    <>
      <PageHeader
        title="Products"
        description="Electronics catalog with live stock levels and reorder thresholds."
        actions={
          canManage && (
            <Button
              icon={<Plus className="h-4 w-4" />}
              onClick={() => setDialog({ kind: 'create' })}
            >
              New product
            </Button>
          )
        }
      />

      <Card bodyClassName="p-0">
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 md:flex-row md:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              className="pl-9"
              placeholder="Search by name or SKU…"
              value={search}
              onChange={(e) => resetPage(setSearch)(e.target.value)}
            />
          </div>
          <Select
            className="md:w-56"
            value={categoryId}
            onChange={(e) => resetPage(setCategoryId)(e.target.value)}
          >
            <option value="">All categories</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name} ({category.productCount})
              </option>
            ))}
          </Select>
          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-600"
              checked={lowStock}
              onChange={(e) => resetPage(setLowStock)(e.target.checked)}
            />
            Low stock only
          </label>
        </div>

        {error && (
          <div className="p-4">
            <ErrorAlert error={error} />
          </div>
        )}
        {deactivate.error && (
          <div className="p-4">
            <ErrorAlert error={deactivate.error} title="Could not deactivate the product" />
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
                    <th>Product</th>
                    <th>Category</th>
                    <th className="text-right">Unit price</th>
                    <th className="text-right">Stock</th>
                    <th className="text-right">Min.</th>
                    <th>Status</th>
                    {canManage && <th className="text-right">Actions</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.data.map((product) => (
                    <tr key={product.id}>
                      <td>
                        <p className="font-medium text-slate-900">{product.name}</p>
                        <p className="font-mono text-xs text-slate-500">{product.sku}</p>
                      </td>
                      <td>{product.categoryName}</td>
                      <td className="text-right tabular-nums">
                        {formatCurrency(product.unitPrice)}
                      </td>
                      <td className="text-right font-semibold tabular-nums text-slate-900">
                        {product.currentStock}
                      </td>
                      <td className="text-right tabular-nums text-slate-500">
                        {product.minStockThreshold}
                      </td>
                      <td>
                        <StockBadge
                          stock={product.currentStock}
                          threshold={product.minStockThreshold}
                        />
                      </td>
                      {canManage && (
                        <td>
                          <div className="flex justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="sm"
                              title="Register movement"
                              icon={<ArrowLeftRight className="h-4 w-4" />}
                              onClick={() => setDialog({ kind: 'movement', product })}
                            />
                            <Button
                              variant="ghost"
                              size="sm"
                              title="Edit"
                              icon={<Pencil className="h-4 w-4" />}
                              onClick={() => setDialog({ kind: 'edit', product })}
                            />
                            {canDeactivate && (
                              <Button
                                variant="ghost"
                                size="sm"
                                title="Deactivate"
                                icon={<Trash2 className="h-4 w-4 text-rose-500" />}
                                onClick={() => {
                                  if (
                                    window.confirm(
                                      `Deactivate ${product.sku}? It will disappear from the catalog.`,
                                    )
                                  ) {
                                    deactivate.mutate(product.id);
                                  }
                                }}
                              />
                            )}
                          </div>
                        </td>
                      )}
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
          <EmptyState title="No products found" description="Try a different search or filter." />
        )}
      </Card>

      {dialog?.kind === 'create' && <ProductFormModal open onClose={() => setDialog(null)} />}
      {dialog?.kind === 'edit' && (
        <ProductFormModal open product={dialog.product} onClose={() => setDialog(null)} />
      )}
      {dialog?.kind === 'movement' && (
        <MovementFormModal open product={dialog.product} onClose={() => setDialog(null)} />
      )}
    </>
  );
}
