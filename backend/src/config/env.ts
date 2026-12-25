import 'dotenv/config';
import { z } from 'zod';

/**
 * @description Schema describing every environment variable the API relies on.
 * Values are coerced and validated once at boot so the rest of the code can
 * consume a fully typed configuration object.
 */
const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  JWT_SECRET: z.string().min(16, 'JWT_SECRET must be at least 16 characters long'),
  JWT_EXPIRES_IN: z.string().default('8h'),
  TAX_RATE: z.coerce.number().min(0).max(1).default(0.21),
  CURRENCY: z.string().length(3).default('USD'),
  CORS_ORIGIN: z.string().default('http://localhost:5173'),
  SEED_ON_START: z
    .enum(['true', 'false'])
    .default('false')
    .transform((value) => value === 'true'),
  /** Enables the scheduled demo reset endpoint. Leave unset outside public demos. */
  CRON_SECRET: z.string().min(16, 'CRON_SECRET must be at least 16 characters long').optional(),
  COMPANY_NAME: z.string().default('Nexus Electronics Distribution Ltd.'),
  COMPANY_ADDRESS: z.string().default('400 Market Street, Suite 12, San Francisco, CA 94105'),
  COMPANY_TAX_ID: z.string().default('US-94-7712034'),
  COMPANY_EMAIL: z.string().default('billing@nexus-electronics.example'),
});

/** Fully validated runtime configuration. */
export type Env = z.infer<typeof envSchema>;

/**
 * @description Parses and validates environment variables.
 * @param source - Raw variables to validate (defaults to `process.env`).
 * @returns The typed configuration object.
 * @throws {Error} When one or more variables are missing or invalid.
 */
export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const result = envSchema.safeParse(source);
  if (!result.success) {
    const issues = result.error.issues
      .map((issue) => `  - ${issue.path.join('.')}: ${issue.message}`)
      .join('\n');
    throw new Error(`Invalid environment configuration:\n${issues}`);
  }
  return result.data;
}
