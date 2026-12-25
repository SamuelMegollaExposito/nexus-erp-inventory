import { randomUUID } from 'node:crypto';
import { type MovementType, type OrderStatus, Prisma, type PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { calculateOrderTotals, formatDocumentNumber } from '../../domain/money';
import { SEED_CATEGORIES, SEED_CUSTOMERS, SEED_PRODUCTS, SEED_USERS } from './seed-data';

/** Options for {@link seedDatabase}. */
export interface SeedOptions {
  /** Skip seeding when users already exist (safe for container start-up). */
  onlyIfEmpty: boolean;
  /** Tax rate applied to seeded orders. */
  taxRate?: number;
  /** Reference "now"; history is generated backwards from it. */
  now?: Date;
}

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * @description Deterministic pseudo-random generator (mulberry32) so every
 * seed run produces the same demo dataset.
 * @param seed - Integer seed.
 * @returns A function returning floats in `[0, 1)`.
 */
function createRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * @description Empties every business table and resets document sequences.
 * `TRUNCATE` bypasses the row-level immutability trigger on purpose: it is
 * only used for development resets, test isolation and the public demo reset.
 * @param tx - Transaction client, so a failed reseed restores the previous data.
 */
async function resetDatabase(tx: Prisma.TransactionClient): Promise<void> {
  await tx.$executeRawUnsafe(
    'TRUNCATE TABLE inventory_movements, order_items, orders, customers, products, categories, users RESTART IDENTITY CASCADE',
  );
  await tx.$executeRawUnsafe('ALTER SEQUENCE order_number_seq RESTART WITH 1');
  await tx.$executeRawUnsafe('ALTER SEQUENCE invoice_number_seq RESTART WITH 1');
}

/**
 * @description Populates the database with a realistic, internally consistent
 * electronics-distribution dataset: users for every role, catalog, 90 days of
 * inventory history, confirmed/draft/cancelled orders and active low-stock alerts.
 * Every stock value equals the replay of its movement log. Wiping and reloading
 * happen in one transaction, so readers never observe an empty database.
 * @param prisma - Prisma client.
 * @param options - Seeding behaviour.
 * @returns `true` if data was written, `false` when skipped.
 */
export async function seedDatabase(prisma: PrismaClient, options: SeedOptions): Promise<boolean> {
  if (options.onlyIfEmpty && (await prisma.user.count()) > 0) return false;

  const random = createRandom(42);
  const pick = <T>(items: readonly T[]): T => items[Math.floor(random() * items.length)] as T;
  const randomInt = (min: number, max: number) => min + Math.floor(random() * (max - min + 1));
  const now = options.now ?? new Date();
  const taxRate = options.taxRate ?? 0.21;
  const daysAgo = (days: number, hour = 10) => {
    const date = new Date(now.getTime() - days * DAY_MS);
    date.setUTCHours(hour, randomInt(0, 59), 0, 0);
    return date;
  };

  // --- Users ---------------------------------------------------------------
  const users = await Promise.all(
    SEED_USERS.map(async (user) => ({
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      role: user.role,
      passwordHash: await bcrypt.hash(user.password, 10),
      createdAt: daysAgo(120),
    })),
  );
  const userByRole = (role: string) => users.find((user) => user.role === role)!;
  const warehouseUser = userByRole('WAREHOUSE_MANAGER');
  const salesUsers = users.filter((user) => user.role === 'SALES');

  // --- Catalog -------------------------------------------------------------
  const categories = SEED_CATEGORIES.map((category) => ({ id: randomUUID(), ...category }));
  const categoryId = (name: string) => categories.find((c) => c.name === name)!.id;
  const products = SEED_PRODUCTS.map((product) => ({
    id: randomUUID(),
    ...product,
    stock: 0,
  }));

  const customers = SEED_CUSTOMERS.map((customer) => ({
    id: randomUUID(),
    ...customer,
    createdAt: daysAgo(randomInt(70, 110)),
  }));

  // --- History simulation (in memory, chronological) -----------------------
  const movements: Prisma.InventoryMovementCreateManyInput[] = [];
  const record = (
    product: (typeof products)[number],
    type: MovementType,
    delta: number,
    reason: string,
    userId: string,
    createdAt: Date,
    orderId?: string,
  ) => {
    const previousStock = product.stock;
    product.stock += delta;
    movements.push({
      id: randomUUID(),
      productId: product.id,
      type,
      quantity: delta,
      previousStock,
      resultingStock: product.stock,
      reason,
      userId,
      orderId: orderId ?? null,
      createdAt,
    });
  };

  let purchaseOrder = 1040;
  products.forEach((product) =>
    record(
      product,
      'IN',
      product.openingStock,
      `Opening stock - PO-${now.getUTCFullYear()}-${purchaseOrder++} received`,
      warehouseUser.id,
      daysAgo(90, 8),
    ),
  );

  // Orders are simulated day by day together with replenishments and write-offs.
  interface SimOrder {
    id: string;
    customerId: string;
    createdById: string;
    status: OrderStatus;
    createdAt: Date;
    confirmedAt: Date | null;
    cancelledAt: Date | null;
    notes: string | null;
    lines: { productId: string; quantity: number; unitPrice: number }[];
  }
  const orders: SimOrder[] = [];
  const orderDays = [62, 58, 55, 51, 47, 44, 40, 36, 33, 29, 26, 22, 18, 15, 12, 9, 7, 5, 3, 2, 1];
  const draftDays = new Set([3, 2, 1]);
  const cancelledDays = new Set([33]);

  // Warehouse events scheduled on fixed days; they run in chronological order
  // between the orders so every movement chain replays consistently.
  const scheduledEvents: { day: number; run: () => void }[] = [
    {
      day: 45,
      run: () =>
        products
          .filter((product) => !product.forceLowStock)
          .forEach((product) =>
            record(
              product,
              'IN',
              Math.max(5, Math.round(product.openingStock * 0.4)),
              `Replenishment - PO-${now.getUTCFullYear()}-${purchaseOrder++} received`,
              warehouseUser.id,
              daysAgo(45, 9),
            ),
          ),
    },
    {
      day: 10,
      run: () =>
        products.slice(0, 6).forEach((product, index) => {
          const variance = index % 2 === 0 ? -1 : 1;
          if (product.stock + variance >= 0) {
            record(
              product,
              'ADJUSTMENT',
              variance,
              'Quarterly cycle count reconciliation',
              warehouseUser.id,
              daysAgo(10, 18),
            );
          }
        }),
    },
    {
      // Drive flagged products into alert territory to showcase replenishment alerts.
      day: 4,
      run: () =>
        products
          .filter((product) => product.forceLowStock)
          .forEach((product, index) => {
            const target =
              index === 0 ? 0 : Math.max(0, product.minStockThreshold - randomInt(1, 3));
            if (product.stock > target) {
              record(
                product,
                'OUT',
                target - product.stock,
                'Transfer to retail showroom (inter-company)',
                warehouseUser.id,
                daysAgo(4, 15),
              );
            }
          }),
    },
  ];
  const runEventsAfter = (day: number) => {
    while (scheduledEvents.length > 0 && scheduledEvents[0]!.day > day) {
      scheduledEvents.shift()!.run();
    }
  };

  for (const day of orderDays) {
    runEventsAfter(day);

    const status: OrderStatus = draftDays.has(day)
      ? 'DRAFT'
      : cancelledDays.has(day)
        ? 'CANCELLED'
        : 'CONFIRMED';
    const createdAt = daysAgo(day, randomInt(9, 16));
    const lineCount = randomInt(2, 4);
    const chosen = new Set<(typeof products)[number]>();
    while (chosen.size < lineCount) chosen.add(pick(products));

    const lines = [...chosen]
      .map((product) => {
        const desired = product.unitPrice > 500 ? randomInt(1, 3) : randomInt(2, 8);
        const quantity = status === 'CONFIRMED' ? Math.min(desired, product.stock) : desired;
        return { product, quantity };
      })
      .filter((line) => line.quantity > 0);
    if (lines.length === 0) continue;

    const order: SimOrder = {
      id: randomUUID(),
      customerId: pick(customers).id,
      createdById: pick(salesUsers).id,
      status,
      createdAt,
      confirmedAt: status === 'CONFIRMED' ? new Date(createdAt.getTime() + 2 * 3600_000) : null,
      cancelledAt: status === 'CANCELLED' ? new Date(createdAt.getTime() + 26 * 3600_000) : null,
      notes: status === 'CANCELLED' ? 'Cancelled at customer request: budget freeze' : null,
      lines: lines.map(({ product, quantity }) => ({
        productId: product.id,
        quantity,
        unitPrice: product.unitPrice,
      })),
    };
    orders.push(order);

    if (status === 'CONFIRMED') {
      lines.forEach(({ product, quantity }) =>
        record(
          product,
          'ORDER_DEDUCTION',
          -quantity,
          'Stock deducted on order confirmation',
          order.createdById,
          order.confirmedAt!,
          order.id,
        ),
      );
    }

    // Occasional damaged unit write-off.
    if (random() < 0.3) {
      const product = pick(products.filter((p) => p.stock > 2));
      record(
        product,
        'OUT',
        -1,
        pick(['Damaged in transit - written off', 'RMA: defective unit returned to vendor']),
        warehouseUser.id,
        daysAgo(day, 20),
      );
    }
  }
  runEventsAfter(-1);

  // --- Persist ---------------------------------------------------------------
  const realOrders = [...orders].sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());

  await prisma.$transaction(
    async (tx) => {
      if (!options.onlyIfEmpty) await resetDatabase(tx);
      await tx.user.createMany({ data: users });
      await tx.category.createMany({ data: categories });
      await tx.product.createMany({
        data: products.map((product) => ({
          id: product.id,
          sku: product.sku,
          name: product.name,
          description: product.description ?? null,
          categoryId: categoryId(product.category),
          unitPrice: new Prisma.Decimal(product.unitPrice.toFixed(2)),
          currentStock: product.stock,
          minStockThreshold: product.minStockThreshold,
          createdAt: daysAgo(95),
        })),
      });
      await tx.customer.createMany({ data: customers });

      for (const order of realOrders) {
        const [{ value: orderSeq }] = await tx.$queryRaw<
          { value: bigint }[]
        >`SELECT nextval('order_number_seq') AS value`;
        const invoiceSeq =
          order.status === 'CONFIRMED'
            ? (
                await tx.$queryRaw<
                  { value: bigint }[]
                >`SELECT nextval('invoice_number_seq') AS value`
              )[0]!.value
            : null;
        const totals = calculateOrderTotals(order.lines, taxRate);
        await tx.order.create({
          data: {
            id: order.id,
            orderNumber: formatDocumentNumber('SO', order.createdAt, Number(orderSeq)),
            invoiceNumber:
              invoiceSeq !== null && order.confirmedAt
                ? formatDocumentNumber('INV', order.confirmedAt, Number(invoiceSeq))
                : null,
            status: order.status,
            customerId: order.customerId,
            notes: order.notes,
            subtotal: totals.subtotal,
            taxRate,
            taxAmount: totals.taxAmount,
            total: totals.total,
            createdById: order.createdById,
            confirmedById: order.status === 'CONFIRMED' ? order.createdById : null,
            confirmedAt: order.confirmedAt,
            cancelledAt: order.cancelledAt,
            createdAt: order.createdAt,
            items: {
              create: order.lines.map((line, index) => ({
                productId: line.productId,
                quantity: line.quantity,
                unitPrice: line.unitPrice,
                lineTotal: totals.lineTotals[index]!,
              })),
            },
          },
        });
      }

      const orderNumberById = new Map<string, string>();
      (await tx.order.findMany({ select: { id: true, orderNumber: true } })).forEach((o) =>
        orderNumberById.set(o.id, o.orderNumber),
      );
      await tx.inventoryMovement.createMany({
        data: movements.map((movement) =>
          movement.orderId
            ? { ...movement, reason: `Order ${orderNumberById.get(movement.orderId)} confirmed` }
            : movement,
        ),
      });
    },
    { timeout: 60_000 },
  );

  return true;
}
