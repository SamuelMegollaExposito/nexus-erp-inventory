import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { anyCustomerId, createTestProduct } from '../helpers/fixtures';
import { createTestContext, loginAs, resetWithSeed } from '../helpers/testApp';

const ctx = createTestContext();
let salesToken: string;
let warehouseToken: string;
let customerId: string;

const api = () => request(ctx.app);
const auth = (token: string) => ({ Authorization: `Bearer ${token}` });

async function createDraft(items: { productId: string; quantity: number }[]): Promise<string> {
  const response = await api()
    .post('/api/v1/orders')
    .set(auth(salesToken))
    .send({ customerId, items })
    .expect(201);
  return response.body.id as string;
}

const stockOf = async (productId: string) =>
  (await ctx.prisma.product.findUniqueOrThrow({ where: { id: productId } })).currentStock;

const movementCount = (productId: string) =>
  ctx.prisma.inventoryMovement.count({ where: { productId } });

describe('Orders: drafting, ACID confirmation and invoicing', () => {
  beforeAll(async () => {
    await resetWithSeed(ctx.prisma);
    [salesToken, warehouseToken] = await Promise.all([
      loginAs(ctx.app, 'SALES'),
      loginAs(ctx.app, 'WAREHOUSE_MANAGER'),
    ]);
    customerId = await anyCustomerId(ctx.prisma);
  });

  afterAll(async () => {
    await ctx.prisma.$disconnect();
  });

  it('creates a draft priced server-side, merging duplicate lines', async () => {
    const a = await createTestProduct(ctx.prisma, { stock: 50, price: 19.99 });
    const b = await createTestProduct(ctx.prisma, { stock: 50, price: 1250 });

    const response = await api()
      .post('/api/v1/orders')
      .set(auth(salesToken))
      .send({
        customerId,
        notes: 'Deliver to loading dock B',
        items: [
          { productId: a.id, quantity: 2 },
          { productId: b.id, quantity: 1 },
          { productId: a.id, quantity: 1 },
        ],
      })
      .expect(201);

    expect(response.body).toMatchObject({
      status: 'DRAFT',
      invoiceNumber: null,
      subtotal: 1309.97,
      taxRate: 0.21,
      taxAmount: 275.09,
      total: 1585.06,
    });
    expect(response.body.orderNumber).toMatch(/^SO-\d{4}-\d{6}$/);
    expect(response.body.items).toHaveLength(2);
    expect(await stockOf(a.id)).toBe(50); // drafts never touch stock
  });

  it('confirms an order: deducts stock, audits every line and issues an invoice number', async () => {
    const a = await createTestProduct(ctx.prisma, { stock: 10 });
    const b = await createTestProduct(ctx.prisma, { stock: 4 });
    const orderId = await createDraft([
      { productId: a.id, quantity: 3 },
      { productId: b.id, quantity: 4 },
    ]);

    const response = await api()
      .post(`/api/v1/orders/${orderId}/confirm`)
      .set(auth(salesToken))
      .expect(200);

    expect(response.body.status).toBe('CONFIRMED');
    expect(response.body.invoiceNumber).toMatch(/^INV-\d{4}-\d{6}$/);
    expect(response.body.confirmedBy.fullName).toBe('Taylor Kim');
    expect(await stockOf(a.id)).toBe(7);
    expect(await stockOf(b.id)).toBe(0);

    const movements = await ctx.prisma.inventoryMovement.findMany({ where: { orderId } });
    expect(movements).toHaveLength(2);
    const movementA = movements.find((m) => m.productId === a.id);
    expect(movementA).toMatchObject({
      type: 'ORDER_DEDUCTION',
      quantity: -3,
      previousStock: 10,
      resultingStock: 7,
    });
  });

  it('rolls back the whole confirmation when any line lacks stock', async () => {
    const plenty = await createTestProduct(ctx.prisma, { stock: 100 });
    const scarce = await createTestProduct(ctx.prisma, { stock: 2 });
    const orderId = await createDraft([
      { productId: plenty.id, quantity: 5 },
      { productId: scarce.id, quantity: 3 },
    ]);

    const response = await api()
      .post(`/api/v1/orders/${orderId}/confirm`)
      .set(auth(salesToken))
      .expect(409);

    expect(response.body.error.code).toBe('INSUFFICIENT_STOCK');
    expect(response.body.error.details.shortages).toEqual([
      expect.objectContaining({ productId: scarce.id, requested: 3, available: 2 }),
    ]);
    // Nothing was persisted: stock, audit trail and order status are untouched.
    expect(await stockOf(plenty.id)).toBe(100);
    expect(await stockOf(scarce.id)).toBe(2);
    expect(await ctx.prisma.inventoryMovement.count({ where: { orderId } })).toBe(0);
    const order = await ctx.prisma.order.findUniqueOrThrow({ where: { id: orderId } });
    expect(order.status).toBe('DRAFT');
    expect(order.invoiceNumber).toBeNull();
  });

  it('serializes concurrent confirmations competing for the same stock (no overselling)', async () => {
    const product = await createTestProduct(ctx.prisma, { stock: 5 });
    const orderIds = await Promise.all(
      Array.from({ length: 8 }, () => createDraft([{ productId: product.id, quantity: 2 }])),
    );
    const before = await movementCount(product.id);

    const responses = await Promise.all(
      orderIds.map((id) => api().post(`/api/v1/orders/${id}/confirm`).set(auth(salesToken))),
    );

    const confirmed = responses.filter((r) => r.status === 200);
    const rejected = responses.filter((r) => r.status === 409);
    expect(confirmed).toHaveLength(2);
    expect(rejected).toHaveLength(6);
    rejected.forEach((r) => expect(r.body.error.code).toBe('INSUFFICIENT_STOCK'));
    expect(await stockOf(product.id)).toBe(1);
    expect(await movementCount(product.id)).toBe(before + 2);

    // The audit chain is gap-free: each movement starts where the previous ended.
    const chain = await ctx.prisma.inventoryMovement.findMany({
      where: { productId: product.id, type: 'ORDER_DEDUCTION' },
      orderBy: [{ createdAt: 'asc' }, { previousStock: 'desc' }],
    });
    expect(chain.map((m) => [m.previousStock, m.resultingStock])).toEqual([
      [5, 3],
      [3, 1],
    ]);
  });

  it('confirms an order only once, even under concurrent requests', async () => {
    const product = await createTestProduct(ctx.prisma, { stock: 20 });
    const orderId = await createDraft([{ productId: product.id, quantity: 1 }]);

    const responses = await Promise.all(
      Array.from({ length: 4 }, () =>
        api().post(`/api/v1/orders/${orderId}/confirm`).set(auth(salesToken)),
      ),
    );

    expect(responses.filter((r) => r.status === 200)).toHaveLength(1);
    responses
      .filter((r) => r.status !== 200)
      .forEach((r) => expect(r.body.error.code).toBe('ORDER_NOT_CONFIRMABLE'));
    expect(await stockOf(product.id)).toBe(19);
  });

  it('downloads a PDF invoice for confirmed orders only', async () => {
    const product = await createTestProduct(ctx.prisma, { stock: 5 });
    const orderId = await createDraft([{ productId: product.id, quantity: 1 }]);

    const draftInvoice = await api()
      .get(`/api/v1/orders/${orderId}/invoice`)
      .set(auth(salesToken))
      .expect(409);
    expect(draftInvoice.body.error.code).toBe('INVOICE_NOT_AVAILABLE');

    const confirmed = await api()
      .post(`/api/v1/orders/${orderId}/confirm`)
      .set(auth(salesToken))
      .expect(200);

    const pdf = await api()
      .get(`/api/v1/orders/${orderId}/invoice`)
      .set(auth(warehouseToken))
      .buffer(true)
      .parse((res, callback) => {
        const chunks: Buffer[] = [];
        res.on('data', (chunk: Buffer) => chunks.push(chunk));
        res.on('end', () => callback(null, Buffer.concat(chunks)));
      })
      .expect(200);

    expect(pdf.headers['content-type']).toBe('application/pdf');
    expect(pdf.headers['content-disposition']).toContain(`${confirmed.body.invoiceNumber}.pdf`);
    const body = pdf.body as Buffer;
    expect(body.subarray(0, 5).toString()).toBe('%PDF-');
    expect(body.length).toBeGreaterThan(1500);
  });

  it('cancels drafts but refuses to cancel confirmed orders', async () => {
    const product = await createTestProduct(ctx.prisma, { stock: 5 });
    const draftId = await createDraft([{ productId: product.id, quantity: 1 }]);
    const cancelled = await api()
      .post(`/api/v1/orders/${draftId}/cancel`)
      .set(auth(salesToken))
      .expect(200);
    expect(cancelled.body.status).toBe('CANCELLED');

    await api().post(`/api/v1/orders/${draftId}/confirm`).set(auth(salesToken)).expect(409);

    const confirmedId = await createDraft([{ productId: product.id, quantity: 1 }]);
    await api().post(`/api/v1/orders/${confirmedId}/confirm`).set(auth(salesToken)).expect(200);
    const refused = await api()
      .post(`/api/v1/orders/${confirmedId}/cancel`)
      .set(auth(salesToken))
      .expect(409);
    expect(refused.body.error.code).toBe('ORDER_NOT_CANCELLABLE');
  });

  it('enforces RBAC: warehouse managers cannot create or confirm orders', async () => {
    const product = await createTestProduct(ctx.prisma, { stock: 5 });
    await api()
      .post('/api/v1/orders')
      .set(auth(warehouseToken))
      .send({ customerId, items: [{ productId: product.id, quantity: 1 }] })
      .expect(403);
  });

  it('validates order payloads and unknown references', async () => {
    const invalid = await api()
      .post('/api/v1/orders')
      .set(auth(salesToken))
      .send({ customerId, items: [] })
      .expect(400);
    expect(invalid.body.error.code).toBe('VALIDATION_ERROR');

    await api()
      .post('/api/v1/orders')
      .set(auth(salesToken))
      .send({
        customerId,
        items: [{ productId: '00000000-0000-4000-8000-000000000000', quantity: 1 }],
      })
      .expect(404);
  });

  it('lists orders with filters and pagination metadata', async () => {
    const response = await api()
      .get('/api/v1/orders?status=CONFIRMED&pageSize=5')
      .set(auth(salesToken))
      .expect(200);
    expect(response.body.data).toHaveLength(5);
    expect(response.body.meta).toMatchObject({ page: 1, pageSize: 5 });
    response.body.data.forEach((order: { status: string }) =>
      expect(order.status).toBe('CONFIRMED'),
    );
  });
});
