import type { PrismaClient } from '@prisma/client';
import type { Express } from 'express';
import request from 'supertest';
import { createApp } from '../../src/app';
import { loadEnv } from '../../src/config/env';
import { createContainer, type Container } from '../../src/container';
import type { Role } from '../../src/domain/entities';
import { createPrismaClient } from '../../src/infrastructure/database/prisma';
import { seedDatabase } from '../../src/infrastructure/database/seed';
import { SEED_USERS } from '../../src/infrastructure/database/seed-data';
import { resolveTestDatabaseUrl } from './testDatabase';

/** Everything an integration test needs. */
export interface TestContext {
  app: Express;
  prisma: PrismaClient;
  container: Container;
}

/**
 * @description Builds an application instance wired to the test database.
 * @param overrides - Environment variables that differ from the test defaults.
 * @returns The app, its Prisma client and container.
 */
export function createTestContext(overrides: NodeJS.ProcessEnv = {}): TestContext {
  const env = loadEnv({
    ...process.env,
    NODE_ENV: 'test',
    DATABASE_URL: resolveTestDatabaseUrl(),
    JWT_SECRET: 'integration-test-secret-value',
    TAX_RATE: '0.21',
    SEED_ON_START: 'false',
    ...overrides,
  });
  const prisma = createPrismaClient(env.DATABASE_URL);
  const container = createContainer(env, prisma);
  return { app: createApp(container), prisma, container };
}

/**
 * @description Wipes the test database and loads the deterministic demo dataset.
 * @param prisma - Prisma client bound to the test database.
 */
export async function resetWithSeed(prisma: PrismaClient): Promise<void> {
  await seedDatabase(prisma, { onlyIfEmpty: false, taxRate: 0.21 });
}

/**
 * @description Logs in with the seeded account of the given role.
 * @param app - Express app under test.
 * @param role - Role to impersonate.
 * @returns A bearer token.
 */
export async function loginAs(app: Express, role: Role): Promise<string> {
  const user = SEED_USERS.find((candidate) => candidate.role === role);
  if (!user) throw new Error(`No seed user with role ${role}`);
  const response = await request(app)
    .post('/api/v1/auth/login')
    .send({ email: user.email, password: user.password })
    .expect(200);
  return (response.body as { accessToken: string }).accessToken;
}
