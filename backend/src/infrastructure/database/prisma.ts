import { PrismaClient } from '@prisma/client';

/**
 * @description Creates a Prisma client bound to the given connection string.
 * @param databaseUrl - PostgreSQL connection URL.
 * @returns A new, lazily connected Prisma client.
 */
export function createPrismaClient(databaseUrl: string): PrismaClient {
  return new PrismaClient({
    datasources: { db: { url: databaseUrl } },
    // Query errors are surfaced through the centralized HTTP error handler;
    // logging them here as well would duplicate every expected failure.
    log: ['warn'],
  });
}
