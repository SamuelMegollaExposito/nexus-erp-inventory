import type { Request, Response } from 'express';
import {
  createCategorySchema,
  createProductSchema,
  productQuerySchema,
  updateProductSchema,
} from '../../../application/dtos/catalog.dto';
import { idParamSchema, toPaginatedResponse } from '../../../application/dtos/common.dto';
import type { CatalogService } from '../../../application/services/CatalogService';
import { currentUser } from '../middlewares/auth';

/** HTTP adapter for categories, products and replenishment alerts. */
export class CatalogController {
  /** @param catalog - Catalog service. */
  constructor(private readonly catalog: CatalogService) {}

  /** `GET /categories` — all categories with active product counts. */
  listCategories = async (_req: Request, res: Response): Promise<void> => {
    res.json({ data: await this.catalog.listCategories() });
  };

  /** `POST /categories` — creates a category (`201`). */
  createCategory = async (req: Request, res: Response): Promise<void> => {
    const input = createCategorySchema.parse(req.body);
    res.status(201).json(await this.catalog.createCategory(input));
  };

  /**
   * `GET /products` — paginated catalog.
   * Query: `search`, `categoryId`, `lowStock`, `includeInactive`, `page`, `pageSize`.
   */
  listProducts = async (req: Request, res: Response): Promise<void> => {
    const query = productQuerySchema.parse(req.query);
    const { items, total } = await this.catalog.listProducts(query);
    res.json(toPaginatedResponse(items, total, query.page, query.pageSize));
  };

  /** `GET /products/:id` — a single product. */
  getProduct = async (req: Request, res: Response): Promise<void> => {
    const { id } = idParamSchema.parse(req.params);
    res.json(await this.catalog.getProduct(id));
  };

  /** `POST /products` — creates a product with an optional opening stock (`201`). */
  createProduct = async (req: Request, res: Response): Promise<void> => {
    const input = createProductSchema.parse(req.body);
    res.status(201).json(await this.catalog.createProduct(input, currentUser(req)));
  };

  /** `PATCH /products/:id` — updates descriptive and pricing fields (never stock). */
  updateProduct = async (req: Request, res: Response): Promise<void> => {
    const { id } = idParamSchema.parse(req.params);
    const input = updateProductSchema.parse(req.body);
    res.json(await this.catalog.updateProduct(id, input));
  };

  /** `DELETE /products/:id` — soft-deletes (deactivates) a product. */
  deactivateProduct = async (req: Request, res: Response): Promise<void> => {
    const { id } = idParamSchema.parse(req.params);
    res.json(await this.catalog.deactivateProduct(id));
  };

  /** `GET /alerts/low-stock` — products at or below their reorder threshold. */
  lowStock = async (_req: Request, res: Response): Promise<void> => {
    const products = await this.catalog.listLowStock();
    res.json({
      data: products.map((product) => ({
        ...product,
        deficit: Math.max(0, product.minStockThreshold - product.currentStock),
        suggestedReorderQuantity: Math.max(1, product.minStockThreshold * 2 - product.currentStock),
      })),
    });
  };
}
