import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestContext, loginAs, resetWithSeed } from '../helpers/testApp';

const ctx = createTestContext();
let adminToken: string;
let warehouseToken: string;
let salesToken: string;
let categoryId: string;

const api = () => request(ctx.app);
const auth = (token: string) => ({ Authorization: `Bearer ${token}` });

describe('Catalog, replenishment alerts and dashboard', () => {
  beforeAll(async () => {
    await resetWithSeed(ctx.prisma);
    [adminToken, warehouseToken, salesToken] = await Promise.all([
      loginAs(ctx.app, 'ADMIN'),
      loginAs(ctx.app, 'WAREHOUSE_MANAGER'),
      loginAs(ctx.app, 'SALES'),
    ]);
    categoryId = (await ctx.prisma.category.findFirstOrThrow({ where: { name: 'Audio' } })).id;
  });

  afterAll(async () => {
    await ctx.prisma.$disconnect();
  });

  it('lists products with search and pagination', async () => {
    const response = await api()
      .get('/api/v1/products?search=logitech&pageSize=2')
      .set(auth(salesToken))
      .expect(200);

    expect(response.body.meta).toEqual({ page: 1, pageSize: 2, total: 3, totalPages: 2 });
    expect(response.body.data[0]).toMatchObject({
      categoryName: 'Peripherals',
      unitPrice: expect.any(Number),
      isLowStock: expect.any(Boolean),
    });
  });

  it('creates a product with an opening balance recorded as an IN movement', async () => {
    const response = await api()
      .post('/api/v1/products')
      .set(auth(warehouseToken))
      .send({
        sku: 'aud-snd-ie300',
        name: 'Sennheiser IE 300 In-Ear Monitors',
        categoryId,
        unitPrice: 299.95,
        minStockThreshold: 4,
        initialStock: 10,
      })
      .expect(201);

    expect(response.body).toMatchObject({
      sku: 'AUD-SND-IE300',
      currentStock: 10,
      isLowStock: false,
    });
    const movements = await ctx.prisma.inventoryMovement.findMany({
      where: { productId: response.body.id },
    });
    expect(movements).toEqual([
      expect.objectContaining({ type: 'IN', quantity: 10, previousStock: 0, resultingStock: 10 }),
    ]);
  });

  it('rejects duplicate SKUs with 409', async () => {
    const response = await api()
      .post('/api/v1/products')
      .set(auth(adminToken))
      .send({
        sku: 'AUD-JBL-FLIP6',
        name: 'Duplicate',
        categoryId,
        unitPrice: 10,
        minStockThreshold: 1,
      })
      .expect(409);
    expect(response.body.error.code).toBe('UNIQUE_CONSTRAINT_VIOLATION');
  });

  it('does not allow editing stock directly through the product API', async () => {
    const product = await ctx.prisma.product.findFirstOrThrow();
    await api()
      .patch(`/api/v1/products/${product.id}`)
      .set(auth(adminToken))
      .send({ currentStock: 9999 })
      .expect(400);

    const updated = await api()
      .patch(`/api/v1/products/${product.id}`)
      .set(auth(adminToken))
      .send({ unitPrice: 1234.5, minStockThreshold: 2 })
      .expect(200);
    expect(updated.body).toMatchObject({ unitPrice: 1234.5, minStockThreshold: 2 });
  });

  it('restricts catalog writes by role', async () => {
    const product = await ctx.prisma.product.findFirstOrThrow();
    await api()
      .post('/api/v1/products')
      .set(auth(salesToken))
      .send({ sku: 'X-1', name: 'Nope', categoryId, unitPrice: 1, minStockThreshold: 0 })
      .expect(403);
    await api().delete(`/api/v1/products/${product.id}`).set(auth(warehouseToken)).expect(403);
    const deactivated = await api()
      .delete(`/api/v1/products/${product.id}`)
      .set(auth(adminToken))
      .expect(200);
    expect(deactivated.body.isActive).toBe(false);
  });

  it('reports every product at or below its threshold, most critical first', async () => {
    const response = await api().get('/api/v1/alerts/low-stock').set(auth(salesToken)).expect(200);
    const alerts = response.body.data as {
      currentStock: number;
      minStockThreshold: number;
      deficit: number;
    }[];

    expect(alerts.length).toBeGreaterThanOrEqual(8);
    alerts.forEach((alert) => {
      expect(alert.currentStock).toBeLessThanOrEqual(alert.minStockThreshold);
      expect(alert.deficit).toBe(alert.minStockThreshold - alert.currentStock);
    });
    const gaps = alerts.map((a) => a.currentStock - a.minStockThreshold);
    expect(gaps).toEqual([...gaps].sort((a, b) => a - b));
  });

  it('returns dashboard KPIs consistent with the catalog', async () => {
    const response = await api().get('/api/v1/dashboard/summary').set(auth(salesToken)).expect(200);
    const lowStock = await api().get('/api/v1/alerts/low-stock').set(auth(salesToken));

    expect(response.body.kpis).toMatchObject({
      activeProducts: expect.any(Number),
      inventoryValue: expect.any(Number),
      lowStockCount: lowStock.body.data.length,
      draftOrders: 3,
    });
    expect(response.body.kpis.revenueLast30Days).toBeGreaterThan(0);
    expect(response.body.revenueByDay).toHaveLength(30);
    expect(response.body.recentMovements.length).toBeGreaterThan(0);
  });
});
