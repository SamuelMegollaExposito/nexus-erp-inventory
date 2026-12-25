import type { PrismaClient } from '@prisma/client';
import type { DemoDataResetter } from '../../application/ports/demo';
import { seedDatabase } from './seed';

/** Reloads the demo dataset with the deterministic seed. */
export class SeedDemoDataResetter implements DemoDataResetter {
  /**
   * @param prisma - Prisma client.
   * @param taxRate - Tax rate applied to the seeded orders.
   */
  constructor(
    private readonly prisma: PrismaClient,
    private readonly taxRate: number,
  ) {}

  /** @inheritdoc */
  async reset(): Promise<void> {
    await seedDatabase(this.prisma, { onlyIfEmpty: false, taxRate: this.taxRate });
  }
}
