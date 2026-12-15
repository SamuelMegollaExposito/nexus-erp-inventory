import type { AuthenticatedUser, InventoryMovement, MovementType } from '../../domain/entities';
import {
  ConflictError,
  InsufficientStockError,
  NotFoundError,
  ValidationError,
} from '../../domain/errors';
import type { MovementRepository, Paginated, TransactionManager } from '../../domain/repositories';
import type { CreateMovementInput, MovementQuery } from '../dtos/inventory.dto';

/** Outcome of a manual stock movement. */
export interface MovementResult {
  productId: string;
  type: MovementType;
  quantity: number;
  previousStock: number;
  resultingStock: number;
}

/**
 * @description Manual stock operations (goods receipt, write-off, cycle count
 * adjustment) and read access to the immutable audit trail.
 */
export class InventoryService {
  /**
   * @param movements - Audit trail repository.
   * @param transactions - Transaction manager.
   */
  constructor(
    private readonly movements: MovementRepository,
    private readonly transactions: TransactionManager,
  ) {}

  /**
   * @param query - Filters and paging.
   * @returns A page of movements, newest first.
   */
  listMovements(query: MovementQuery): Promise<Paginated<InventoryMovement>> {
    return this.movements.findMany(query);
  }

  /**
   * @description Applies a manual movement inside a transaction that locks the
   * product row (`SELECT ... FOR UPDATE`), so concurrent movements and order
   * confirmations can never lose updates or drive stock negative.
   * @param input - Validated movement payload.
   * @param actor - User performing the operation (audited).
   * @returns Stock before and after the movement.
   * @throws {NotFoundError} When the product does not exist.
   * @throws {ConflictError} When the product is inactive.
   * @throws {InsufficientStockError} When an `OUT` exceeds the available stock.
   * @throws {ValidationError} When an adjustment does not change the stock.
   */
  registerMovement(input: CreateMovementInput, actor: AuthenticatedUser): Promise<MovementResult> {
    return this.transactions.run(async (tx) => {
      const [product] = await tx.lockProducts([input.productId]);
      if (!product) throw new NotFoundError('Product', input.productId);
      if (!product.isActive) {
        throw new ConflictError(`Product ${product.sku} is inactive`, 'PRODUCT_INACTIVE');
      }

      let delta: number;
      switch (input.type) {
        case 'IN':
          delta = input.quantity;
          break;
        case 'OUT':
          if (input.quantity > product.currentStock) {
            throw new InsufficientStockError([
              {
                productId: product.id,
                sku: product.sku,
                name: product.name,
                requested: input.quantity,
                available: product.currentStock,
              },
            ]);
          }
          delta = -input.quantity;
          break;
        case 'ADJUSTMENT':
          delta = input.countedStock - product.currentStock;
          if (delta === 0) {
            throw new ValidationError('Counted stock equals current stock: nothing to adjust');
          }
          break;
      }

      const resultingStock = product.currentStock + delta;
      await tx.setProductStock(product.id, resultingStock);
      await tx.recordMovement({
        productId: product.id,
        type: input.type,
        quantity: delta,
        previousStock: product.currentStock,
        resultingStock,
        reason: input.reason,
        userId: actor.id,
      });

      return {
        productId: product.id,
        type: input.type,
        quantity: delta,
        previousStock: product.currentStock,
        resultingStock,
      };
    });
  }
}
