import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestContext, loginAs, resetWithSeed } from '../helpers/testApp';

const ctx = createTestContext();

describe('Authentication & RBAC', () => {
  beforeAll(async () => {
    await resetWithSeed(ctx.prisma);
  });

  afterAll(async () => {
    await ctx.prisma.$disconnect();
  });

  it('issues a JWT for valid credentials without leaking the password hash', async () => {
    const response = await request(ctx.app)
      .post('/api/v1/auth/login')
      .send({ email: 'ADMIN@nexus-erp.dev', password: 'Admin123!' })
      .expect(200);

    expect(response.body.tokenType).toBe('Bearer');
    expect(response.body.accessToken).toEqual(expect.any(String));
    expect(response.body.user).toMatchObject({ email: 'admin@nexus-erp.dev', role: 'ADMIN' });
    expect(response.body.user).not.toHaveProperty('passwordHash');
  });

  it('rejects a wrong password with a generic 401', async () => {
    const response = await request(ctx.app)
      .post('/api/v1/auth/login')
      .send({ email: 'admin@nexus-erp.dev', password: 'wrong-password' })
      .expect(401);

    expect(response.body.error).toEqual({
      code: 'UNAUTHORIZED',
      message: 'Invalid email or password',
    });
  });

  it('validates the login payload', async () => {
    const response = await request(ctx.app)
      .post('/api/v1/auth/login')
      .send({ email: 'not-an-email' })
      .expect(400);

    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('requires a bearer token on protected routes', async () => {
    await request(ctx.app).get('/api/v1/auth/me').expect(401);
    await request(ctx.app)
      .get('/api/v1/auth/me')
      .set('Authorization', 'Bearer tampered.token.value')
      .expect(401);
  });

  it('returns the current profile for an authenticated user', async () => {
    const token = await loginAs(ctx.app, 'WAREHOUSE_MANAGER');
    const response = await request(ctx.app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(response.body).toMatchObject({
      email: 'warehouse@nexus-erp.dev',
      role: 'WAREHOUSE_MANAGER',
    });
  });
});
