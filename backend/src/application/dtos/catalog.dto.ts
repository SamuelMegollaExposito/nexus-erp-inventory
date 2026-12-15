import { z } from 'zod';
import { booleanQueryFlag, pageQuerySchema } from './common.dto';

const money = z
  .number()
  .nonnegative()
  .max(10_000_000)
  .refine((value) => Math.abs(value * 100 - Math.round(value * 100)) < 1e-6, {
    message: 'Must have at most two decimal places',
  });

/** Request body for `POST /categories`. */
export const createCategorySchema = z.object({
  name: z.string().trim().min(2).max(80),
  description: z
    .string()
    .trim()
    .max(500)
    .nullish()
    .transform((value) => value ?? null),
});
export type CreateCategoryInput = z.infer<typeof createCategorySchema>;

/** Request body for `POST /products`. */
export const createProductSchema = z.object({
  sku: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9][A-Z0-9-]{2,39}$/, 'SKU must be 3-40 characters: letters, digits and dashes'),
  name: z.string().trim().min(2).max(160),
  description: z
    .string()
    .trim()
    .max(2000)
    .nullish()
    .transform((value) => value ?? null),
  categoryId: z.string().uuid(),
  unitPrice: money,
  minStockThreshold: z.number().int().min(0).max(1_000_000),
  initialStock: z.number().int().min(0).max(1_000_000).default(0),
});
export type CreateProductInput = z.infer<typeof createProductSchema>;

/** Request body for `PATCH /products/:id`. Stock is intentionally not editable. */
export const updateProductSchema = z
  .object({
    name: z.string().trim().min(2).max(160),
    description: z.string().trim().max(2000).nullable(),
    categoryId: z.string().uuid(),
    unitPrice: money,
    minStockThreshold: z.number().int().min(0).max(1_000_000),
    isActive: z.boolean(),
  })
  .partial()
  .strict()
  .refine((value) => Object.keys(value).length > 0, { message: 'At least one field is required' });
export type UpdateProductInput = z.infer<typeof updateProductSchema>;

/** Query string for `GET /products`. */
export const productQuerySchema = pageQuerySchema.extend({
  search: z.string().trim().max(100).optional(),
  categoryId: z.string().uuid().optional(),
  lowStock: booleanQueryFlag,
  includeInactive: booleanQueryFlag,
});
export type ProductQuery = z.infer<typeof productQuerySchema>;
