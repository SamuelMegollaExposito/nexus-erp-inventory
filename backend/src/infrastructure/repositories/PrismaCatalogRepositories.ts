import type { Prisma, PrismaClient } from '@prisma/client';
import type { Category, Product } from '../../domain/entities';
import type {
  CategoryRepository,
  Paginated,
  ProductFilter,
  ProductRepository,
  ProductUpdateData,
} from '../../domain/repositories';
import { productInclude, toProduct } from './mappers';

/** Prisma-backed {@link CategoryRepository}. */
export class PrismaCategoryRepository implements CategoryRepository {
  /** @param prisma - Prisma client. */
  constructor(private readonly prisma: PrismaClient) {}

  /** @inheritdoc */
  async findAll(): Promise<Category[]> {
    const records = await this.prisma.category.findMany({
      orderBy: { name: 'asc' },
      include: { _count: { select: { products: { where: { isActive: true } } } } },
    });
    return records.map((record) => ({
      id: record.id,
      name: record.name,
      description: record.description,
      productCount: record._count.products,
    }));
  }

  /** @inheritdoc */
  async findById(id: string): Promise<Category | null> {
    const record = await this.prisma.category.findUnique({ where: { id } });
    return record
      ? { id: record.id, name: record.name, description: record.description, productCount: 0 }
      : null;
  }

  /** @inheritdoc */
  async create(data: { name: string; description: string | null }): Promise<Category> {
    const record = await this.prisma.category.create({ data });
    return { id: record.id, name: record.name, description: record.description, productCount: 0 };
  }
}

/** Prisma-backed {@link ProductRepository}. */
export class PrismaProductRepository implements ProductRepository {
  /** @param prisma - Prisma client. */
  constructor(private readonly prisma: PrismaClient) {}

  /** @inheritdoc */
  async findMany(filter: ProductFilter): Promise<Paginated<Product>> {
    const where: Prisma.ProductWhereInput = {
      ...(filter.includeInactive ? {} : { isActive: true }),
      ...(filter.categoryId ? { categoryId: filter.categoryId } : {}),
      ...(filter.lowStockOnly
        ? { currentStock: { lte: this.prisma.product.fields.minStockThreshold } }
        : {}),
      ...(filter.search
        ? {
            OR: [
              { name: { contains: filter.search, mode: 'insensitive' } },
              { sku: { contains: filter.search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [records, total] = await this.prisma.$transaction([
      this.prisma.product.findMany({
        where,
        include: productInclude,
        orderBy: [{ name: 'asc' }],
        skip: (filter.page - 1) * filter.pageSize,
        take: filter.pageSize,
      }),
      this.prisma.product.count({ where }),
    ]);
    return { items: records.map(toProduct), total };
  }

  /** @inheritdoc */
  async findById(id: string): Promise<Product | null> {
    const record = await this.prisma.product.findUnique({ where: { id }, include: productInclude });
    return record ? toProduct(record) : null;
  }

  /** @inheritdoc */
  async findByIds(ids: string[]): Promise<Product[]> {
    const records = await this.prisma.product.findMany({
      where: { id: { in: ids } },
      include: productInclude,
    });
    return records.map(toProduct);
  }

  /** @inheritdoc */
  async update(id: string, data: ProductUpdateData): Promise<Product> {
    const record = await this.prisma.product.update({
      where: { id },
      data: {
        ...data,
        ...(data.unitPrice !== undefined ? { unitPrice: data.unitPrice.toFixed(2) } : {}),
      },
      include: productInclude,
    });
    return toProduct(record);
  }

  /** @inheritdoc */
  async findLowStock(): Promise<Product[]> {
    const records = await this.prisma.product.findMany({
      where: {
        isActive: true,
        currentStock: { lte: this.prisma.product.fields.minStockThreshold },
      },
      include: productInclude,
    });
    return records
      .map(toProduct)
      .sort(
        (a, b) =>
          a.currentStock - a.minStockThreshold - (b.currentStock - b.minStockThreshold) ||
          a.currentStock - b.currentStock ||
          a.name.localeCompare(b.name),
      );
  }
}
