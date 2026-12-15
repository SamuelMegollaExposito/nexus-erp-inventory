import { randomUUID } from 'node:crypto';
import type { PrismaClient } from '@prisma/client';

/**
 * @description Inserts an isolated product with a known stock level directly
 * in the database (bypassing the API) so tests control preconditions exactly.
 * @param prisma - Prisma client bound to the test database.
 * @param overrides - Stock, threshold and price overrides.
 * @returns The created product id and SKU.
 */
export async function createTestProduct(
  prisma: PrismaClient,
  overrides: { stock: number; threshold?: number; price?: number; isActive?: boolean },
): Promise<{ id: string; sku: string }> {
  const category = await prisma.category.findFirstOrThrow();
  const sku = `TST-${randomUUID().slice(0, 8).toUpperCase()}`;
  const product = await prisma.product.create({
    data: {
      sku,
      name: `Test product ${sku}`,
      categoryId: category.id,
      unitPrice: (overrides.price ?? 100).toFixed(2),
      currentStock: overrides.stock,
      minStockThreshold: overrides.threshold ?? 1,
      isActive: overrides.isActive ?? true,
    },
  });
  return { id: product.id, sku };
}

/**
 * @param prisma - Prisma client.
 * @returns The id of any seeded customer.
 */
export async function anyCustomerId(prisma: PrismaClient): Promise<string> {
  return (await prisma.customer.findFirstOrThrow()).id;
}
