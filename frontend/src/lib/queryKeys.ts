import type { QueryClient } from '@tanstack/react-query';

/**
 * @description Invalidates every query whose data depends on stock levels.
 * Call after any mutation that changes stock (movements, order confirmation,
 * product creation).
 * @param client - React Query client.
 */
export function invalidateStockQueries(client: QueryClient): Promise<void> {
  return Promise.all(
    ['products', 'alerts', 'dashboard', 'movements', 'orders', 'order'].map((key) =>
      client.invalidateQueries({ queryKey: [key] }),
    ),
  ).then(() => undefined);
}
