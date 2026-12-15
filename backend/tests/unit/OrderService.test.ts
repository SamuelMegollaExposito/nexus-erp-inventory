import { describe, expect, it, vi } from 'vitest';
import { OrderService } from '../../src/application/services/OrderService';
import type { AuthenticatedUser, Order } from '../../src/domain/entities';
import { ConflictError, InsufficientStockError } from '../../src/domain/errors';
import type {
  CustomerRepository,
  LockedOrder,
  LockedProduct,
  OrderRepository,
  ProductRepository,
  TransactionContext,
  TransactionManager,
} from '../../src/domain/repositories';

const actor: AuthenticatedUser = {
  id: 'user-1',
  email: 'sales@nexus-erp.dev',
  fullName: 'Taylor Kim',
  role: 'SALES',
};

/** Builds an OrderService wired to in-memory fakes. */
function setup(order: LockedOrder, products: LockedProduct[]) {
  const ctx: TransactionContext = {
    lockOrder: vi.fn(async () => order),
    lockProducts: vi.fn(async () => products),
    setProductStock: vi.fn(async () => undefined),
    recordMovement: vi.fn(async () => undefined),
    insertProduct: vi.fn(),
    nextInvoiceNumber: vi.fn(async () => 'INV-2026-000001'),
    markOrderConfirmed: vi.fn(async () => undefined),
  };
  const transactions: TransactionManager = { run: (work) => work(ctx) };
  const orders = {
    findById: vi.fn(async () => ({ id: order.id, status: 'CONFIRMED' }) as Order),
  } as unknown as OrderRepository;
  const service = new OrderService(
    orders,
    {} as ProductRepository,
    {} as CustomerRepository,
    transactions,
    0.21,
    () => new Date('2026-06-01T12:00:00Z'),
  );
  return { service, ctx };
}

const product = (id: string, stock: number): LockedProduct => ({
  id,
  sku: id.toUpperCase(),
  name: `Product ${id}`,
  currentStock: stock,
  isActive: true,
});

describe('OrderService.confirm (unit)', () => {
  it('validates every line before writing anything', async () => {
    const { service, ctx } = setup(
      {
        id: 'o-1',
        orderNumber: 'SO-2026-000001',
        status: 'DRAFT',
        items: [
          { productId: 'a', quantity: 1 },
          { productId: 'b', quantity: 5 },
          { productId: 'c', quantity: 9 },
        ],
      },
      [product('a', 10), product('b', 4), product('c', 0)],
    );

    const error = await service.confirm('o-1', actor).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(InsufficientStockError);
    expect((error as InsufficientStockError).shortages.map((s) => s.productId)).toEqual(['b', 'c']);
    expect(ctx.setProductStock).not.toHaveBeenCalled();
    expect(ctx.recordMovement).not.toHaveBeenCalled();
    expect(ctx.markOrderConfirmed).not.toHaveBeenCalled();
  });

  it('deducts stock, records movements and stamps the invoice when stock suffices', async () => {
    const { service, ctx } = setup(
      {
        id: 'o-2',
        orderNumber: 'SO-2026-000002',
        status: 'DRAFT',
        items: [{ productId: 'a', quantity: 3 }],
      },
      [product('a', 10)],
    );

    await service.confirm('o-2', actor);

    expect(ctx.setProductStock).toHaveBeenCalledWith('a', 7);
    expect(ctx.recordMovement).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'ORDER_DEDUCTION',
        quantity: -3,
        previousStock: 10,
        resultingStock: 7,
        orderId: 'o-2',
      }),
    );
    expect(ctx.markOrderConfirmed).toHaveBeenCalledWith('o-2', {
      invoiceNumber: 'INV-2026-000001',
      confirmedById: 'user-1',
      confirmedAt: new Date('2026-06-01T12:00:00Z'),
    });
  });

  it('refuses to confirm an order that is not a draft', async () => {
    const { service } = setup(
      { id: 'o-3', orderNumber: 'SO-2026-000003', status: 'CONFIRMED', items: [] },
      [],
    );
    await expect(service.confirm('o-3', actor)).rejects.toBeInstanceOf(ConflictError);
  });
});
