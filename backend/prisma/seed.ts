import { loadEnv } from '../src/config/env';
import { createPrismaClient } from '../src/infrastructure/database/prisma';
import { seedDatabase } from '../src/infrastructure/database/seed';

/**
 * CLI entry point for `npm run db:seed` / `prisma db seed`.
 * Wipes business tables and loads the deterministic demo dataset. With
 * `--if-empty` existing data is left untouched (used by deployments).
 */
async function run(): Promise<void> {
  const env = loadEnv();
  const prisma = createPrismaClient(env.DATABASE_URL);
  try {
    const onlyIfEmpty = process.argv.includes('--if-empty');
    const seeded = await seedDatabase(prisma, { onlyIfEmpty, taxRate: env.TAX_RATE });
    if (!seeded) {
      console.info('Seed skipped: database not empty');
      return;
    }
    const [products, movements, orders] = await Promise.all([
      prisma.product.count(),
      prisma.inventoryMovement.count(),
      prisma.order.count(),
    ]);
    console.info(`Seed complete: ${products} products, ${movements} movements, ${orders} orders`);
  } finally {
    await prisma.$disconnect();
  }
}

run().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
