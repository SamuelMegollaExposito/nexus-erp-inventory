import type { AuthenticatedUser, Order, OrderSummary } from '../../domain/entities';
import {
  ConflictError,
  InsufficientStockError,
  NotFoundError,
  type StockShortage,
} from '../../domain/errors';
import { calculateOrderTotals } from '../../domain/money';
import type {
  CustomerRepository,
  OrderRepository,
  Paginated,
  ProductRepository,
  TransactionManager,
} from '../../domain/repositories';
import type { CreateOrderInput, OrderQuery } from '../dtos/sales.dto';

/** Clock abstraction to keep time-dependent logic testable. */
export type Clock = () => Date;

/**
 * @description Order lifecycle: draft creation, ACID confirmation with stock
 * deduction, and cancellation.
 */
export class OrderService {
  /**
   * @param orders - Order repository.
   * @param products - Product repository (pricing and validation at draft time).
   * @param customers - Customer repository.
   * @param transactions - Transaction manager used for confirmation.
   * @param taxRate - Tax rate applied to new orders (fraction, e.g. `0.21`).
   * @param clock - Time source.
   */
  constructor(
    private readonly orders: OrderRepository,
    private readonly products: ProductRepository,
    private readonly customers: CustomerRepository,
    private readonly transactions: TransactionManager,
    private readonly taxRate: number,
    private readonly clock: Clock = () => new Date(),
  ) {}

  /** @param query - Filters and paging. @returns A page of order summaries. */
  list(query: OrderQuery): Promise<Paginated<OrderSummary>> {
    return this.orders.findMany(query);
  }

  /**
   * @param id - Order identifier.
   * @returns The full order.
   * @throws {NotFoundError} When the order does not exist.
   */
  async get(id: string): Promise<Order> {
    const order = await this.orders.findById(id);
    if (!order) throw new NotFoundError('Order', id);
    return order;
  }

  /**
   * @description Creates a `DRAFT` order. Duplicate product lines are merged,
   * prices are snapshotted from the catalog and totals are computed server-side.
   * Stock is *not* reserved: availability is enforced at confirmation time.
   * @param input - Validated order payload.
   * @param actor - Sales user creating the order.
   * @returns The created draft order.
   * @throws {NotFoundError} When the customer or a product does not exist.
   * @throws {ConflictError} When a product is inactive.
   */
  async createDraft(input: CreateOrderInput, actor: AuthenticatedUser): Promise<Order> {
    if (!(await this.customers.findById(input.customerId))) {
      throw new NotFoundError('Customer', input.customerId);
    }

    const quantities = new Map<string, number>();
    for (const item of input.items) {
      quantities.set(item.productId, (quantities.get(item.productId) ?? 0) + item.quantity);
    }

    const products = await this.products.findByIds([...quantities.keys()]);
    const byId = new Map(products.map((product) => [product.id, product]));
    const lines = [...quantities.entries()].map(([productId, quantity]) => {
      const product = byId.get(productId);
      if (!product) throw new NotFoundError('Product', productId);
      if (!product.isActive) {
        throw new ConflictError(`Product ${product.sku} is inactive`, 'PRODUCT_INACTIVE');
      }
      return { productId, quantity, unitPrice: product.unitPrice };
    });

    const totals = calculateOrderTotals(lines, this.taxRate);
    return this.orders.createDraft({
      customerId: input.customerId,
      createdById: actor.id,
      notes: input.notes,
      taxRate: this.taxRate,
      subtotal: totals.subtotal,
      taxAmount: totals.taxAmount,
      total: totals.total,
      items: lines.map((line, index) => ({ ...line, lineTotal: totals.lineTotals[index]! })),
    });
  }

  /**
   * @description Confirms a draft order in a single ACID transaction:
   * 1. Locks the order row (`FOR UPDATE`) so it can only be confirmed once.
   * 2. Locks every product row in id order (`FOR UPDATE`) — deadlock-free and
   *    immune to lost updates from concurrent confirmations.
   * 3. Validates stock for *all* lines; if any line is short, throws
   *    {@link InsufficientStockError} listing every shortage and the whole
   *    transaction is rolled back.
   * 4. Deducts stock, appends one `ORDER_DEDUCTION` movement per line, assigns
   *    a sequential invoice number and marks the order `CONFIRMED`.
   * @param id - Order identifier.
   * @param actor - User confirming the order.
   * @returns The confirmed order.
   * @throws {NotFoundError} When the order does not exist.
   * @throws {ConflictError} When the order is not a draft or a product is inactive.
   * @throws {InsufficientStockError} When any line cannot be fulfilled.
   */
  async confirm(id: string, actor: AuthenticatedUser): Promise<Order> {
    await this.transactions.run(async (tx) => {
      const order = await tx.lockOrder(id);
      if (!order) throw new NotFoundError('Order', id);
      if (order.status !== 'DRAFT') {
        throw new ConflictError(
          `Order ${order.orderNumber} is ${order.status} and cannot be confirmed`,
          'ORDER_NOT_CONFIRMABLE',
          { status: order.status },
        );
      }

      const lockedProducts = await tx.lockProducts(order.items.map((item) => item.productId));
      const productById = new Map(lockedProducts.map((product) => [product.id, product]));

      const shortages: StockShortage[] = [];
      for (const item of order.items) {
        const product = productById.get(item.productId);
        if (!product) throw new NotFoundError('Product', item.productId);
        if (!product.isActive) {
          throw new ConflictError(`Product ${product.sku} is inactive`, 'PRODUCT_INACTIVE');
        }
        if (product.currentStock < item.quantity) {
          shortages.push({
            productId: product.id,
            sku: product.sku,
            name: product.name,
            requested: item.quantity,
            available: product.currentStock,
          });
        }
      }
      if (shortages.length > 0) throw new InsufficientStockError(shortages);

      for (const item of order.items) {
        const product = productById.get(item.productId)!;
        const resultingStock = product.currentStock - item.quantity;
        await tx.setProductStock(product.id, resultingStock);
        await tx.recordMovement({
          productId: product.id,
          type: 'ORDER_DEDUCTION',
          quantity: -item.quantity,
          previousStock: product.currentStock,
          resultingStock,
          reason: `Order ${order.orderNumber} confirmed`,
          userId: actor.id,
          orderId: order.id,
        });
      }

      const confirmedAt = this.clock();
      await tx.markOrderConfirmed(order.id, {
        invoiceNumber: await tx.nextInvoiceNumber(confirmedAt),
        confirmedById: actor.id,
        confirmedAt,
      });
    });

    return this.get(id);
  }

  /**
   * @description Cancels a draft order. Confirmed orders cannot be cancelled
   * here because their stock has already left the warehouse (a return flow
   * would be required).
   * @param id - Order identifier.
   * @returns The cancelled order.
   * @throws {NotFoundError} When the order does not exist.
   * @throws {ConflictError} When the order is not a draft.
   */
  async cancel(id: string): Promise<Order> {
    const order = await this.get(id);
    const cancelled = await this.orders.cancelDraft(id);
    if (!cancelled) {
      throw new ConflictError(
        `Order ${order.orderNumber} is ${order.status} and cannot be cancelled`,
        'ORDER_NOT_CANCELLABLE',
        { status: order.status },
      );
    }
    return this.get(id);
  }
}
