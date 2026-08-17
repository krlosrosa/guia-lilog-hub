import { createEnv } from '@t3-oss/env-nextjs';
import { z } from 'zod';

export const env = createEnv({
  server: {
    BACKEND_BASE_URL: z.string().url(),
    BACKEND_ORIGIN: z.string().url(),
    APP_PUBLIC_ORIGIN: z.string().url(),
    NODE_ENV: z.enum(['development', 'test', 'production']),
    GOOGLE_CLIENT_ID: z.string().min(1).optional(),
    GOOGLE_CLIENT_SECRET: z.string().min(1).optional(),
    GOOGLE_OAUTH_REDIRECT_URI: z.string().url().optional(),
    OAUTH_STATE_SECRET: z.string().min(32),
    SESSION_COOKIE_DOMAIN: z.string().min(1).optional(),
    E2E_MOCK_GOOGLE: z.enum(['true', 'false']).optional(),
  },
  client: {
    NEXT_PUBLIC_GA_ID: z.string().min(1).optional(),
  },
  runtimeEnv: {
    NEXT_PUBLIC_GA_ID: process.env.NEXT_PUBLIC_GA_ID,
    BACKEND_BASE_URL: process.env.BACKEND_BASE_URL,
    BACKEND_ORIGIN: process.env.BACKEND_ORIGIN,
    APP_PUBLIC_ORIGIN: process.env.APP_PUBLIC_ORIGIN,
    NODE_ENV: process.env.NODE_ENV,
    GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID,
    GOOGLE_CLIENT_SECRET: process.env.GOOGLE_CLIENT_SECRET,
    GOOGLE_OAUTH_REDIRECT_URI: process.env.GOOGLE_OAUTH_REDIRECT_URI,
    OAUTH_STATE_SECRET: process.env.OAUTH_STATE_SECRET,
    SESSION_COOKIE_DOMAIN: process.env.SESSION_COOKIE_DOMAIN,
    E2E_MOCK_GOOGLE: process.env.E2E_MOCK_GOOGLE,
  },
  skipValidation: process.env.SKIP_ENV_VALIDATION === 'true',
  emptyStringAsUndefined: true,
});
