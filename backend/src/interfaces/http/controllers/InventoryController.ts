import type { Request, Response } from 'express';
import { toPaginatedResponse } from '../../../application/dtos/common.dto';
import { createMovementSchema, movementQuerySchema } from '../../../application/dtos/inventory.dto';
import type { InventoryService } from '../../../application/services/InventoryService';
import { currentUser } from '../middlewares/auth';

/** HTTP adapter for the inventory audit trail and manual stock movements. */
export class InventoryController {
  /** @param inventory - Inventory service. */
  constructor(private readonly inventory: InventoryService) {}

  /**
   * `GET /inventory/movements` — paginated audit trail, newest first.
   * Query: `productId`, `type`, `from`, `to`, `page`, `pageSize`.
   */
  listMovements = async (req: Request, res: Response): Promise<void> => {
    const query = movementQuerySchema.parse(req.query);
    const { items, total } = await this.inventory.listMovements(query);
    res.json(toPaginatedResponse(items, total, query.page, query.pageSize));
  };

  /**
   * `POST /inventory/movements` — registers an `IN`, `OUT` or `ADJUSTMENT` (`201`).
   * Responds `409 INSUFFICIENT_STOCK` when an `OUT` exceeds stock.
   */
  createMovement = async (req: Request, res: Response): Promise<void> => {
    const input = createMovementSchema.parse(req.body);
    res.status(201).json(await this.inventory.registerMovement(input, currentUser(req)));
  };
}
