import { createApp } from './app';
import { loadEnv } from './config/env';
import { createContainer } from './container';
import { createPrismaClient } from './infrastructure/database/prisma';
import { seedDatabase } from './infrastructure/database/seed';

/**
 * @description Process entry point: validates configuration, optionally seeds
 * an empty database, starts the HTTP server and handles graceful shutdown.
 */
async function main(): Promise<void> {
  const env = loadEnv();
  const prisma = createPrismaClient(env.DATABASE_URL);
  await prisma.$connect();

  if (env.SEED_ON_START) {
    const seeded = await seedDatabase(prisma, { onlyIfEmpty: true });
    console.info(seeded ? 'Database seeded with demo data' : 'Seed skipped: database not empty');
  }

  const app = createApp(createContainer(env, prisma));
  const server = app.listen(env.PORT, () => {
    console.info(`Nexus ERP API listening on port ${env.PORT} (${env.NODE_ENV})`);
  });

  const shutdown = (signal: string) => {
    console.info(`${signal} received, shutting down`);
    server.close(() => {
      prisma
        .$disconnect()
        .catch((error: unknown) => console.error(error))
        .finally(() => process.exit(0));
    });
  };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

main().catch((error: unknown) => {
  console.error('Fatal startup error', error);
  process.exit(1);
});
