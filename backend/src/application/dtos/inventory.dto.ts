import { z } from 'zod';
import { MOVEMENT_TYPES } from '../../domain/entities';
import { pageQuerySchema } from './common.dto';

const reason = z.string().trim().min(3, 'A reason is required for auditing').max(500);

/**
 * Request body for `POST /inventory/movements`.
 * - `IN` / `OUT`: `quantity` is the positive number of units received or removed.
 * - `ADJUSTMENT`: `countedStock` is the physical count; the delta is computed.
 * `ORDER_DEDUCTION` movements are created exclusively by order confirmation.
 */
export const createMovementSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.enum(['IN', 'OUT']),
    productId: z.string().uuid(),
    quantity: z.number().int().positive().max(1_000_000),
    reason,
  }),
  z.object({
    type: z.literal('ADJUSTMENT'),
    productId: z.string().uuid(),
    countedStock: z.number().int().min(0).max(1_000_000),
    reason,
  }),
]);
export type CreateMovementInput = z.infer<typeof createMovementSchema>;

/** Query string for `GET /inventory/movements`. */
export const movementQuerySchema = pageQuerySchema.extend({
  productId: z.string().uuid().optional(),
  type: z.enum(MOVEMENT_TYPES).optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
});
export type MovementQuery = z.infer<typeof movementQuerySchema>;
