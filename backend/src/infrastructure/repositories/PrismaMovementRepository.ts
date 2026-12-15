import type { Prisma, PrismaClient } from '@prisma/client';
import type { InventoryMovement } from '../../domain/entities';
import type { MovementFilter, MovementRepository, Paginated } from '../../domain/repositories';
import { movementInclude, toMovement } from './mappers';

/** Prisma-backed, read-only {@link MovementRepository}. */
export class PrismaMovementRepository implements MovementRepository {
  /** @param prisma - Prisma client. */
  constructor(private readonly prisma: PrismaClient) {}

  /** @inheritdoc */
  async findMany(filter: MovementFilter): Promise<Paginated<InventoryMovement>> {
    const where: Prisma.InventoryMovementWhereInput = {
      ...(filter.productId ? { productId: filter.productId } : {}),
      ...(filter.type ? { type: filter.type } : {}),
      ...(filter.from || filter.to
        ? {
            createdAt: {
              ...(filter.from ? { gte: filter.from } : {}),
              ...(filter.to ? { lte: filter.to } : {}),
            },
          }
        : {}),
    };

    const [records, total] = await this.prisma.$transaction([
      this.prisma.inventoryMovement.findMany({
        where,
        include: movementInclude,
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        skip: (filter.page - 1) * filter.pageSize,
        take: filter.pageSize,
      }),
      this.prisma.inventoryMovement.count({ where }),
    ]);
    return { items: records.map(toMovement), total };
  }
}
