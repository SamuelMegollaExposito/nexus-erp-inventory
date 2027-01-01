import clsx from 'clsx';
import { Link } from 'react-router-dom';
import type { DashboardSummary, Product } from '../api/types';
import { formatCompactCurrency } from '../lib/format';
import { ProductArt } from './art/ProductArt';

const MAX_CARTONS = 10;
/** Cartons drawn when stock sits exactly at the reorder point. */
const CARTONS_AT_THRESHOLD = 2;

/**
 * @description Converts a stock level into cartons on the shelf, relative to
 * the product's own reorder point.
 * @param product - Product to draw.
 * @returns Number of cartons: 0 only when out of stock, at most 2 when low.
 */
function cartonCount({ currentStock, minStockThreshold }: Product): number {
  if (currentStock === 0) return 0;
  const ratio = currentStock / Math.max(minStockThreshold, 1);
  const cartons = Math.round(ratio * CARTONS_AT_THRESHOLD);
  const healthyMinimum = currentStock > minStockThreshold ? CARTONS_AT_THRESHOLD + 1 : 1;
  return Math.min(MAX_CARTONS, Math.max(healthyMinimum, cartons));
}

function Bay({ product }: { product: Product }) {
  const cartons = cartonCount(product);
  const isLow = product.currentStock <= product.minStockThreshold;
  return (
    <li className="min-w-0">
      <Link
        to={`/products?search=${encodeURIComponent(product.sku)}`}
        className="group block"
        title={`${product.name}: ${product.currentStock} in stock, reorder at ${product.minStockThreshold}`}
      >
        {/* Cartons stack upwards from the beam, two per row. */}
        <span className="flex h-[112px] flex-wrap-reverse content-start justify-center gap-0.5 px-2">
          {cartons === 0 ? (
            <span className="mb-1 self-end text-center text-[15px] font-bold leading-tight text-alert">
              Empty
            </span>
          ) : (
            Array.from({ length: cartons }, (_, index) => (
              <span
                key={index}
                className={clsx(
                  'relative h-5 w-[calc(50%-1px)] max-w-9',
                  isLow ? 'bg-ochre' : 'bg-pine-mid group-hover:bg-pine',
                )}
              >
                <span
                  className={clsx(
                    'absolute left-1/2 top-0 h-2 w-1.5 -translate-x-1/2',
                    isLow ? 'bg-white' : 'bg-pine-light',
                  )}
                />
              </span>
            ))
          )}
        </span>
        <span className="block h-2.5 bg-pine" />
        <span className="block pr-2 pt-2">
          <span className="block font-display text-3xl font-extrabold leading-none tabular-nums">
            {product.currentStock}
          </span>
          <span className="line-clamp-3 text-[13px] leading-tight [overflow-wrap:anywhere] sm:line-clamp-2 sm:text-[14px] group-hover:underline">
            {product.name}
          </span>
        </span>
      </Link>
    </li>
  );
}

/** Live stockroom: one shelf per category, one bay per product. */
export function StockRack({
  products,
  values,
}: {
  products: Product[];
  values: DashboardSummary['stockValueByCategory'];
}) {
  const shelves = new Map<string, Product[]>();
  for (const product of products) {
    shelves.set(product.categoryName, [...(shelves.get(product.categoryName) ?? []), product]);
  }
  const valueOf = (category: string) => values.find((row) => row.category === category)?.value ?? 0;
  const ordered = [...shelves].sort(([a], [b]) => valueOf(b) - valueOf(a));

  return (
    <div className="grid gap-x-14 gap-y-10 xl:grid-cols-2">
      {ordered.map(([category, items]) => (
        <div key={category} className="grid gap-5 sm:grid-cols-[8.5rem_minmax(0,1fr)]">
          <div className="flex items-end gap-4 sm:block">
            <ProductArt category={category} className="h-[72px] w-24 sm:h-[90px] sm:w-[120px]" />
            <div>
              <h3 className="text-2xl leading-none sm:mt-3">{category}</h3>
              <p className="mt-1 tabular-nums text-muted">
                {formatCompactCurrency(valueOf(category))} in stock
              </p>
            </div>
          </div>
          <ul className="grid grid-cols-4 gap-y-6">
            {items.map((product) => (
              <Bay key={product.id} product={product} />
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}
