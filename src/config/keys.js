import dotenv from 'dotenv';
import { z } from 'zod';
dotenv.config();

const envSchema = z
  .object({
    /* =========================================
     SERVER
  ========================================= */

    PORT: z.coerce.number().int().min(1).max(65535).default(5000),

    NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),

    /* =========================================
     DATABASE
  ========================================= */

    MONGO_URI: z.string().min(1, 'MONGO_URI is required'),

    /* =========================================
     JWT
  ========================================= */

    JWT_SECRET: z.string().min(32, 'JWT_SECRET must contain at least 32 characters'),

    /* =========================================
     GATEWAY SECURITY
  ========================================= */

    GATEWAY_SECRET: z.string().min(32, 'GATEWAY_SECRET must contain at least 32 characters'),

    /* =========================================
     CORS
  ========================================= */

    CORS_ORIGINS: z
      .string()
      .min(1, 'CORS_ORIGINS is required')
      .transform((value) =>
        value
          .split(',')
          .map((origin) => origin.trim())
          .filter(Boolean)
      )
      .refine(
        (origins) =>
          origins.every((origin) => {
            try {
              const url = new URL(origin);

              return ['http:', 'https:'].includes(url.protocol) && url.origin === origin;
            } catch {
              return false;
            }
          }),
        'CORS_ORIGINS contains an invalid origin'
      ),

    /* =========================================
     REDIS
  ========================================= */

    REDIS_HOST: z.string().optional(),

    REDIS_PORT: z.coerce.number().int().min(1).max(65535).optional(),

    REDIS_PASSWORD: z.string().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.REDIS_HOST && !data.REDIS_PORT) {
      ctx.addIssue({
        code: 'custom',
        path: ['REDIS_PORT'],
        message: 'REDIS_PORT is required when REDIS_HOST is configured',
      });
    }

    if (
      data.NODE_ENV === 'production' &&
      data.CORS_ORIGINS.some((origin) => origin.startsWith('http://'))
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['CORS_ORIGINS'],
        message: 'Production origins must use HTTPS',
      });
    }
  });

export const env = envSchema.parse(process.env);
