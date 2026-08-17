import type { ConnectionOptions } from 'bullmq';

const DEFAULT_REDIS_CONNECT_TIMEOUT_MS = 60_000;

export function resolveRedisConnectTimeoutMs(
  env: NodeJS.ProcessEnv = process.env,
): number {
  const raw = env.REDIS_CONNECT_TIMEOUT_MS?.trim();
  if (!raw) {
    return DEFAULT_REDIS_CONNECT_TIMEOUT_MS;
  }

  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed) || parsed < 1_000) {
    return DEFAULT_REDIS_CONNECT_TIMEOUT_MS;
  }

  return parsed;
}

export function parseRedisConnection(redisUrl: string): ConnectionOptions {
  const url = new URL(redisUrl);
  const connectTimeout = resolveRedisConnectTimeoutMs();

  return {
    host: url.hostname,
    port: url.port ? Number.parseInt(url.port, 10) : 6_379,
    password: url.password || undefined,
    username: url.username || undefined,
    db: url.pathname.length > 1 ? Number.parseInt(url.pathname.slice(1), 10) : 0,
    maxRetriesPerRequest: null,
    enableReadyCheck: false,
    lazyConnect: true,
    connectTimeout,
    retryStrategy(times) {
      if (times > 10) {
        return null;
      }

      return Math.min(times * 1_000, 5_000);
    },
  };
}
