import { z } from 'zod';

/** Request body for `POST /auth/login`. */
export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1, 'Password is required'),
});

/** Validated login payload. */
export type LoginInput = z.infer<typeof loginSchema>;
