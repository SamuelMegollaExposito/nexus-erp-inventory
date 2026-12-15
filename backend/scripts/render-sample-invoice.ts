import { writeFileSync } from 'node:fs';
import { loadEnv } from '../src/config/env';
import { createContainer } from '../src/container';
import { createPrismaClient } from '../src/infrastructure/database/prisma';

/**
 * Developer utility: renders the invoice of the most recent confirmed order
 * to a local file. Usage: `npx tsx scripts/render-sample-invoice.ts [output.pdf]`.
 */
async function run(): Promise<void> {
  const env = loadEnv();
  const prisma = createPrismaClient(env.DATABASE_URL);
  try {
    const order = await prisma.order.findFirstOrThrow({
      where: { status: 'CONFIRMED' },
      orderBy: { confirmedAt: 'desc' },
    });
    const invoice = await createContainer(env, prisma).invoiceService.generate(order.id);
    const output = process.argv[2] ?? invoice.fileName;
    writeFileSync(output, invoice.content);
    console.info(`Invoice written to ${output}`);
  } finally {
    await prisma.$disconnect();
  }
}

run().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
