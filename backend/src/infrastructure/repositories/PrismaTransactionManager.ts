import { Prisma, type PrismaClient } from '@prisma/client';
import type { OrderStatus } from '../../domain/entities';
import { formatDocumentNumber } from '../../domain/money';
import type {
  LockedOrder,
  LockedProduct,
  NewMovement,
  NewProductData,
  TransactionContext,
  TransactionManager,
} from '../../domain/repositories';

/**
 * @description {@link TransactionContext} bound to one interactive Prisma
 * transaction (a single PostgreSQL connection). Row locks acquired through
 * `SELECT ... FOR UPDATE` are held until the transaction commits or rolls back.
 */
class PrismaTransactionContext implements TransactionContext {
  /** @param tx - Interactive transaction client. */
  constructor(private readonly tx: Prisma.TransactionClient) {}

  /** @inheritdoc */
  async lockProducts(ids: string[]): Promise<LockedProduct[]> {
    const uniqueIds = [...new Set(ids)].sort();
    if (uniqueIds.length === 0) return [];
    // ORDER BY id gives every transaction the same lock acquisition order,
    // which rules out deadlocks between concurrent confirmations.
    return this.tx.$queryRaw<LockedProduct[]>`
      SELECT id::text AS id, sku, name, current_stock AS "currentStock", is_active AS "isActive"
      FROM products
      WHERE id = ANY(${uniqueIds}::uuid[])
      ORDER BY id
      FOR UPDATE`;
  }

  /** @inheritdoc */
  async lockOrder(id: string): Promise<LockedOrder | null> {
    const rows = await this.tx.$queryRaw<
      { id: string; orderNumber: string; status: OrderStatus }[]
    >`
      SELECT id::text AS id, order_number AS "orderNumber", status::text AS status
      FROM orders
      WHERE id = ${id}::uuid
      FOR UPDATE`;
    const order = rows[0];
    if (!order) return null;
    const items = await this.tx.orderItem.findMany({
      where: { orderId: id },
      select: { productId: true, quantity: true },
    });
    return { ...order, items };
  }

  /** @inheritdoc */
  async setProductStock(id: string, stock: number): Promise<void> {
    await this.tx.product.update({ where: { id }, data: { currentStock: stock } });
  }

  /** @inheritdoc */
  async recordMovement(movement: NewMovement): Promise<void> {
    // Stamp the wall-clock time *after* the row locks were acquired. A column
    // default would use the transaction start time (PostgreSQL `now()`), which
    // can order a blocked transaction's movement before the one it waited for.
    await this.tx.inventoryMovement.create({
      data: { ...movement, orderId: movement.orderId ?? null, createdAt: new Date() },
    });
  }

  /** @inheritdoc */
  async insertProduct(data: NewProductData): Promise<string> {
    const product = await this.tx.product.create({
      data: { ...data, unitPrice: data.unitPrice.toFixed(2), currentStock: 0 },
      select: { id: true },
    });
    return product.id;
  }

  /** @inheritdoc */
  async nextInvoiceNumber(issuedAt: Date): Promise<string> {
    const [row] = await this.tx.$queryRaw<
      { value: bigint }[]
    >`SELECT nextval('invoice_number_seq') AS value`;
    return formatDocumentNumber('INV', issuedAt, Number(row!.value));
  }

  /** @inheritdoc */
  async markOrderConfirmed(
    id: string,
    data: { invoiceNumber: string; confirmedById: string; confirmedAt: Date },
  ): Promise<void> {
    await this.tx.order.update({ where: { id }, data: { status: 'CONFIRMED', ...data } });
  }
}

/**
 * @description Runs units of work in PostgreSQL transactions (READ COMMITTED
 * plus explicit row locks, the standard pattern for inventory decrements).
 */
export class PrismaTransactionManager implements TransactionManager {
  /** @param prisma - Prisma client. */
  constructor(private readonly prisma: PrismaClient) {}

  /** @inheritdoc */
  run<T>(work: (ctx: TransactionContext) => Promise<T>): Promise<T> {
    return this.prisma.$transaction((tx) => work(new PrismaTransactionContext(tx)), {
      isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted,
      maxWait: 10_000,
      timeout: 20_000,
    });
  }
}
