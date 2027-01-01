import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import clsx from 'clsx';
import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { catalogApi } from '../api/endpoints';
import type { Product } from '../api/types';
import { useAuth } from '../auth/useAuth';
import { ProductArt } from '../components/art/ProductArt';
import { PageBody, PageHeader } from '../components/layout/Page';
import { MovementFormModal } from '../components/MovementFormModal';
import { ProductFormModal } from '../components/ProductFormModal';
import { StockGauge, StockStatus } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { EmptyState, ErrorAlert, Pagination } from '../components/ui/Feedback';
import { Field, Input } from '../components/ui/Form';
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
  const [searchParams] = useSearchParams();

  const [search, setSearch] = useState(searchParams.get('search') ?? '');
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

  const confirmDeactivation = (product: Product) => {
    if (window.confirm(`Retire ${product.name}? It will disappear from the catalog.`)) {
      deactivate.mutate(product.id);
    }
  };

  return (
    <>
      <PageHeader
        title="Products"
        description="Prices, stock on hand and reorder points."
        actions={
          canManage && <Button onClick={() => setDialog({ kind: 'create' })}>New product</Button>
        }
      />

      <PageBody>
        <ul className="grid grid-cols-2 gap-1 sm:grid-cols-4 xl:grid-cols-8">
          {categories.map((category) => {
            const selected = category.id === categoryId;
            return (
              <li key={category.id}>
                <button
                  type="button"
                  aria-pressed={selected}
                  onClick={() => resetPage(setCategoryId)(selected ? '' : category.id)}
                  className={clsx(
                    'flex h-full w-full items-center gap-2 p-2.5 text-left sm:flex-col sm:items-start sm:px-4 sm:pt-5',
                    selected ? 'bg-foam' : 'bg-mist hover:bg-foam-light',
                  )}
                >
                  <ProductArt
                    category={category.name}
                    className="h-9 w-12 flex-none sm:h-[60px] sm:w-20"
                  />
                  <span className="min-w-0">
                    <span className="block text-[15px] font-semibold leading-tight sm:text-[17px]">
                      {category.name}
                    </span>
                    <span className="text-[15px] text-muted">{category.productCount} products</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>

        <div className="mb-8 mt-8 flex flex-col gap-5 sm:flex-row sm:items-end">
          <Field label="Search" htmlFor="product-search" className="sm:w-96">
            <Input
              id="product-search"
              type="search"
              placeholder="Name or SKU"
              value={search}
              onChange={(e) => resetPage(setSearch)(e.target.value)}
            />
          </Field>
          <label className="flex cursor-pointer items-center gap-3 py-2.5 font-semibold">
            <input
              type="checkbox"
              className="h-5 w-5 accent-pine"
              checked={lowStock}
              onChange={(e) => resetPage(setLowStock)(e.target.checked)}
            />
            Only what needs reordering
          </label>
        </div>

        <div className="space-y-4">
          {error && <ErrorAlert error={error} />}
          {deactivate.error && (
            <ErrorAlert error={deactivate.error} title="Could not retire the product" />
          )}
        </div>

        {isLoading ? (
          <SectionSpinner />
        ) : data && data.data.length > 0 ? (
          <>
            <div className="relative overflow-x-auto">
              <table className="ledger">
                <thead>
                  <tr>
                    <th>Product</th>
                    <th className="num">Price</th>
                    <th className="num">Stock</th>
                    <th>Level</th>
                    <th className="num">Reorder at</th>
                    {canManage && (
                      <th>
                        <span className="sr-only">Actions</span>
                      </th>
                    )}
                  </tr>
                </thead>
                <tbody>
                  {data.data.map((product) => (
                    <tr key={product.id}>
                      <td>
                        <div className="flex items-center gap-4">
                          <ProductArt
                            category={product.categoryName}
                            className="hidden h-9 w-12 flex-none md:block"
                          />
                          <div>
                            <p className="font-semibold leading-snug">{product.name}</p>
                            <p className="text-[15px] text-muted">{product.sku}</p>
                          </div>
                        </div>
                      </td>
                      <td className="num">{formatCurrency(product.unitPrice)}</td>
                      <td className="num font-display text-3xl font-extrabold leading-none">
                        {product.currentStock}
                      </td>
                      <td className="whitespace-nowrap">
                        <StockGauge
                          stock={product.currentStock}
                          threshold={product.minStockThreshold}
                        />
                        <span className="mt-1.5 block text-[15px] leading-tight">
                          <StockStatus
                            stock={product.currentStock}
                            threshold={product.minStockThreshold}
                          />
                        </span>
                      </td>
                      <td className="num">{product.minStockThreshold}</td>
                      {canManage && (
                        <td>
                          <div className="flex justify-end gap-5">
                            <Button
                              variant="text"
                              aria-label={`Move stock of ${product.name}`}
                              onClick={() => setDialog({ kind: 'movement', product })}
                            >
                              Move stock
                            </Button>
                            <Button
                              variant="text"
                              aria-label={`Edit ${product.name}`}
                              onClick={() => setDialog({ kind: 'edit', product })}
                            >
                              Edit
                            </Button>
                            {canDeactivate && (
                              <Button
                                variant="danger"
                                aria-label={`Retire ${product.name}`}
                                onClick={() => confirmDeactivation(product)}
                              >
                                Retire
                              </Button>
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
          !error && (
            <EmptyState title="No products found" description="Try a different search or filter." />
          )
        )}
      </PageBody>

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
