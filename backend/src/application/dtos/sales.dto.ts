import { z } from 'zod';
import { ORDER_STATUSES } from '../../domain/entities';
import { pageQuerySchema } from './common.dto';

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullish()
    .transform((value) => (value ? value : null));

/** Request body for `POST /customers`. */
export const createCustomerSchema = z.object({
  name: z.string().trim().min(2).max(160),
  email: z.string().trim().toLowerCase().email(),
  taxId: optionalText(40),
  phone: optionalText(40),
  address: optionalText(300),
});
export type CreateCustomerInput = z.infer<typeof createCustomerSchema>;

/** Query string for `GET /customers`. */
export const customerQuerySchema = z.object({ search: z.string().trim().max(100).optional() });

/** Request body for `POST /orders`. */
export const createOrderSchema = z.object({
  customerId: z.string().uuid(),
  notes: optionalText(1000),
  items: z
    .array(
      z.object({
        productId: z.string().uuid(),
        quantity: z.number().int().positive().max(10_000),
      }),
    )
    .min(1, 'An order needs at least one line')
    .max(50),
});
export type CreateOrderInput = z.infer<typeof createOrderSchema>;

/** Query string for `GET /orders`. */
export const orderQuerySchema = pageQuerySchema.extend({
  status: z.enum(ORDER_STATUSES).optional(),
  customerId: z.string().uuid().optional(),
  search: z.string().trim().max(100).optional(),
});
export type OrderQuery = z.infer<typeof orderQuerySchema>;
