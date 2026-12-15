import type { AuthenticatedUser, Category, Product } from '../../domain/entities';
import { NotFoundError } from '../../domain/errors';
import type {
  CategoryRepository,
  Paginated,
  ProductRepository,
  TransactionManager,
} from '../../domain/repositories';
import type {
  CreateCategoryInput,
  CreateProductInput,
  ProductQuery,
  UpdateProductInput,
} from '../dtos/catalog.dto';

/**
 * @description Use cases for categories and products. Stock levels are never
 * edited directly here: the only stock-changing operation is the optional
 * opening balance, which is recorded as an `IN` movement in the same transaction.
 */
export class CatalogService {
  /**
   * @param categories - Category repository.
   * @param products - Product repository.
   * @param transactions - Transaction manager for atomic product creation.
   */
  constructor(
    private readonly categories: CategoryRepository,
    private readonly products: ProductRepository,
    private readonly transactions: TransactionManager,
  ) {}

  /** @returns All categories with their product counts. */
  listCategories(): Promise<Category[]> {
    return this.categories.findAll();
  }

  /**
   * @param input - Validated category payload.
   * @returns The created category.
   * @throws Prisma `P2002` (mapped to `409`) when the name already exists.
   */
  createCategory(input: CreateCategoryInput): Promise<Category> {
    return this.categories.create(input);
  }

  /**
   * @param query - Filters and paging.
   * @returns A page of products.
   */
  listProducts(query: ProductQuery): Promise<Paginated<Product>> {
    return this.products.findMany({
      page: query.page,
      pageSize: query.pageSize,
      search: query.search,
      categoryId: query.categoryId,
      lowStockOnly: query.lowStock,
      includeInactive: query.includeInactive,
    });
  }

  /**
   * @param id - Product identifier.
   * @returns The product.
   * @throws {NotFoundError} When the product does not exist.
   */
  async getProduct(id: string): Promise<Product> {
    const product = await this.products.findById(id);
    if (!product) throw new NotFoundError('Product', id);
    return product;
  }

  /**
   * @description Creates a product and, when `initialStock > 0`, records the
   * opening balance as an `IN` movement atomically.
   * @param input - Validated product payload.
   * @param actor - User performing the operation (audited).
   * @returns The created product.
   * @throws {NotFoundError} When the category does not exist.
   * @throws Prisma `P2002` (mapped to `409`) when the SKU is already used.
   */
  async createProduct(input: CreateProductInput, actor: AuthenticatedUser): Promise<Product> {
    await this.assertCategoryExists(input.categoryId);

    const productId = await this.transactions.run(async (tx) => {
      const id = await tx.insertProduct({
        sku: input.sku,
        name: input.name,
        description: input.description,
        categoryId: input.categoryId,
        unitPrice: input.unitPrice,
        minStockThreshold: input.minStockThreshold,
      });
      if (input.initialStock > 0) {
        await tx.setProductStock(id, input.initialStock);
        await tx.recordMovement({
          productId: id,
          type: 'IN',
          quantity: input.initialStock,
          previousStock: 0,
          resultingStock: input.initialStock,
          reason: 'Opening balance on product creation',
          userId: actor.id,
        });
      }
      return id;
    });

    return this.getProduct(productId);
  }

  /**
   * @param id - Product identifier.
   * @param input - Fields to update (stock excluded).
   * @returns The updated product.
   * @throws {NotFoundError} When the product or the target category does not exist.
   */
  async updateProduct(id: string, input: UpdateProductInput): Promise<Product> {
    await this.getProduct(id);
    if (input.categoryId) await this.assertCategoryExists(input.categoryId);
    return this.products.update(id, input);
  }

  /**
   * @description Soft-deletes a product. Hard deletion is impossible by design
   * because the audit trail and historical orders reference it.
   * @param id - Product identifier.
   * @returns The deactivated product.
   * @throws {NotFoundError} When the product does not exist.
   */
  async deactivateProduct(id: string): Promise<Product> {
    await this.getProduct(id);
    return this.products.update(id, { isActive: false });
  }

  /** @returns Products at or below their minimum stock threshold. */
  listLowStock(): Promise<Product[]> {
    return this.products.findLowStock();
  }

  private async assertCategoryExists(categoryId: string): Promise<void> {
    if (!(await this.categories.findById(categoryId))) {
      throw new NotFoundError('Category', categoryId);
    }
  }
}
