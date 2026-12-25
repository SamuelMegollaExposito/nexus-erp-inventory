import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { seedDatabase } from '../../src/infrastructure/database/seed';
import { createTestContext, loginAs, resetWithSeed } from '../helpers/testApp';

const CRON_SECRET = 'integration-cron-secret-value';
const PATH = '/api/v1/internal/demo-reset';

const ctx = createTestContext({ CRON_SECRET });
const withoutSecret = createTestContext({ CRON_SECRET: undefined });

describe('Scheduled demo reset', () => {
  beforeEach(async () => {
    await resetWithSeed(ctx.prisma);
  });

  afterAll(async () => {
    await Promise.all([ctx.prisma.$disconnect(), withoutSecret.prisma.$disconnect()]);
  });

  it('discards visitor changes and keeps existing sessions valid', async () => {
    const token = await loginAs(ctx.app, 'SALES');
    const createCustomer = (name: string, email: string) =>
      request(ctx.app)
        .post('/api/v1/customers')
        .set('Authorization', `Bearer ${token}`)
        .send({ name, email });
    const customersBefore = await ctx.prisma.customer.count();
    await createCustomer('Visitor Corp', 'visitor@example.com').expect(201);

    await request(ctx.app).get(PATH).set('Authorization', `Bearer ${CRON_SECRET}`).expect(200);

    expect(await ctx.prisma.customer.count()).toBe(customersBefore);
    const me = await request(ctx.app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    expect(me.body.email).toBe('sales@nexus-erp.dev');
  });

  it('keeps the previous data when reseeding fails', async () => {
    const productsBefore = await ctx.prisma.product.count();
    // An out-of-range tax rate overflows its NUMERIC column midway through the reseed.

    await expect(
      seedDatabase(ctx.prisma, { onlyIfEmpty: false, taxRate: 1_000_000 }),
    ).rejects.toThrow();

    expect(await ctx.prisma.product.count()).toBe(productsBefore);
  });

  it('rejects missing, wrong and user credentials without touching data', async () => {
    const reset = vi.spyOn(ctx.container.demoDataResetter, 'reset');
    const adminToken = await loginAs(ctx.app, 'ADMIN');

    await request(ctx.app).get(PATH).expect(401);
    await request(ctx.app).get(PATH).set('Authorization', 'Bearer wrong').expect(401);
    await request(ctx.app).get(PATH).set('Authorization', `Bearer ${adminToken}`).expect(401);

    expect(reset).not.toHaveBeenCalled();
    reset.mockRestore();
  });

  it('does not exist when no secret is configured', async () => {
    const token = await loginAs(withoutSecret.app, 'ADMIN');

    await request(withoutSecret.app).get(PATH).set('Authorization', `Bearer ${token}`).expect(404);
  });
});
