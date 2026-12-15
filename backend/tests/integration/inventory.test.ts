import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestProduct } from '../helpers/fixtures';
import { createTestContext, loginAs, resetWithSeed } from '../helpers/testApp';

const ctx = createTestContext();
let warehouseToken: string;
let salesToken: string;

const api = () => request(ctx.app);
const auth = (token: string) => ({ Authorization: `Bearer ${token}` });
const stockOf = async (id: string) =>
  (await ctx.prisma.product.findUniqueOrThrow({ where: { id } })).currentStock;

describe('Inventory movements and audit trail', () => {
  beforeAll(async () => {
    await resetWithSeed(ctx.prisma);
    [warehouseToken, salesToken] = await Promise.all([
      loginAs(ctx.app, 'WAREHOUSE_MANAGER'),
      loginAs(ctx.app, 'SALES'),
    ]);
  });

  afterAll(async () => {
    await ctx.prisma.$disconnect();
  });

  it('registers goods receipts (IN) with full audit data', async () => {
    const product = await createTestProduct(ctx.prisma, { stock: 3 });
    const response = await api()
      .post('/api/v1/inventory/movements')
      .set(auth(warehouseToken))
      .send({ type: 'IN', productId: product.id, quantity: 12, reason: 'PO-2026-9001 received' })
      .expect(201);

    expect(response.body).toEqual({
      productId: product.id,
      type: 'IN',
      quantity: 12,
      previousStock: 3,
      resultingStock: 15,
    });
    const [movement] = await ctx.prisma.inventoryMovement.findMany({
      where: { productId: product.id },
      include: { user: true },
    });
    expect(movement).toMatchObject({ reason: 'PO-2026-9001 received', quantity: 12 });
    expect(movement!.user.email).toBe('warehouse@nexus-erp.dev');
  });

  it('rejects an OUT that exceeds stock and leaves everything unchanged', async () => {
    const product = await createTestProduct(ctx.prisma, { stock: 2 });
    const response = await api()
      .post('/api/v1/inventory/movements')
      .set(auth(warehouseToken))
      .send({ type: 'OUT', productId: product.id, quantity: 3, reason: 'Damaged units' })
      .expect(409);

    expect(response.body.error.code).toBe('INSUFFICIENT_STOCK');
    expect(await stockOf(product.id)).toBe(2);
    expect(await ctx.prisma.inventoryMovement.count({ where: { productId: product.id } })).toBe(0);
  });

  it('applies cycle count adjustments as signed deltas', async () => {
    const product = await createTestProduct(ctx.prisma, { stock: 10 });
    const response = await api()
      .post('/api/v1/inventory/movements')
      .set(auth(warehouseToken))
      .send({
        type: 'ADJUSTMENT',
        productId: product.id,
        countedStock: 7,
        reason: 'Cycle count',
      })
      .expect(201);
    expect(response.body).toMatchObject({ quantity: -3, previousStock: 10, resultingStock: 7 });

    await api()
      .post('/api/v1/inventory/movements')
      .set(auth(warehouseToken))
      .send({ type: 'ADJUSTMENT', productId: product.id, countedStock: 7, reason: 'Recount' })
      .expect(400);
  });

  it('never loses updates under concurrent movements', async () => {
    const product = await createTestProduct(ctx.prisma, { stock: 0 });
    await Promise.all(
      Array.from({ length: 10 }, () =>
        api()
          .post('/api/v1/inventory/movements')
          .set(auth(warehouseToken))
          .send({ type: 'IN', productId: product.id, quantity: 5, reason: 'Parallel receipt' })
          .expect(201),
      ),
    );
    expect(await stockOf(product.id)).toBe(50);
  });

  it('forbids sales users from moving stock', async () => {
    const product = await createTestProduct(ctx.prisma, { stock: 5 });
    await api()
      .post('/api/v1/inventory/movements')
      .set(auth(salesToken))
      .send({ type: 'IN', productId: product.id, quantity: 1, reason: 'Not allowed' })
      .expect(403);
  });

  it('does not accept ORDER_DEDUCTION movements from clients', async () => {
    const product = await createTestProduct(ctx.prisma, { stock: 5 });
    await api()
      .post('/api/v1/inventory/movements')
      .set(auth(warehouseToken))
      .send({ type: 'ORDER_DEDUCTION', productId: product.id, quantity: 1, reason: 'Hack' })
      .expect(400);
  });

  it('lists the audit trail filtered by product and type', async () => {
    const response = await api()
      .get('/api/v1/inventory/movements?type=ORDER_DEDUCTION&pageSize=10')
      .set(auth(salesToken))
      .expect(200);
    expect(response.body.data.length).toBeGreaterThan(0);
    response.body.data.forEach((movement: { type: string; orderNumber: string | null }) => {
      expect(movement.type).toBe('ORDER_DEDUCTION');
      expect(movement.orderNumber).toMatch(/^SO-/);
    });
  });

  it('keeps the audit trail append-only at the database level', async () => {
    const movement = await ctx.prisma.inventoryMovement.findFirstOrThrow();
    await expect(
      ctx.prisma.inventoryMovement.update({
        where: { id: movement.id },
        data: { reason: 'tampered' },
      }),
    ).rejects.toThrow(/append-only/);
    await expect(
      ctx.prisma.inventoryMovement.delete({ where: { id: movement.id } }),
    ).rejects.toThrow(/append-only/);
  });
});
