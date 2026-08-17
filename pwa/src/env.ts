const requiredServerEnv = ['BACKEND_BASE_URL'] as const;

type ServerEnvKey = (typeof requiredServerEnv)[number];

function readServerEnv(key: ServerEnvKey): string {
  const value = process.env[key]?.trim();

  if (!value) {
    throw new Error(`Missing required environment variable: ${key}`);
  }

  return value;
}

export const env = {
  BACKEND_BASE_URL: readServerEnv('BACKEND_BASE_URL'),
  NODE_ENV: process.env.NODE_ENV ?? 'development',
} as const;
