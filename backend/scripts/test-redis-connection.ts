import { config } from 'dotenv';
import Redis from 'ioredis';
import path from 'node:path';

import { parseRedisConnection } from '~/core/queue/queue.config';

config({ path: path.resolve(process.cwd(), '.env.local') });

async function testSingle(redisUrl: string): Promise<number> {
  const client = new Redis(redisUrl, {
    connectTimeout: 10_000,
    maxRetriesPerRequest: 1,
    lazyConnect: true,
  });

  const startedAt = Date.now();
  await client.connect();
  await client.ping();
  await client.quit();
  return Date.now() - startedAt;
}

async function testParallel(
  redisUrl: string,
  connectionCount: number,
): Promise<void> {
  const bullLikeOptions = {
    ...parseRedisConnection(redisUrl),
    lazyConnect: false,
  };

  const startedAt = Date.now();
  const results = await Promise.allSettled(
    Array.from({ length: connectionCount }, async () => {
      const client = new Redis(redisUrl, bullLikeOptions);
      try {
        await client.ping();
        await client.quit();
      } catch (error) {
        client.disconnect();
        throw error;
      }
    }),
  );

  const failures = results.filter(
    (result): result is PromiseRejectedResult => result.status === 'rejected',
  );

  console.log('Parallel connections (BullMQ-like options):', connectionCount);
  console.log(
    'OK:',
    results.length - failures.length,
    'FAIL:',
    failures.length,
  );

  for (const failure of failures.slice(0, 5)) {
    const error = failure.reason as NodeJS.ErrnoException;
    console.log('  -', error.code ?? error.message);
  }

  console.log('ElapsedMs:', Date.now() - startedAt);
}

async function main(): Promise<void> {
  const redisUrl = process.env.REDIS_URL;

  if (!redisUrl) {
    console.error('REDIS_URL ausente em .env.local');
    process.exit(1);
  }

  const parsed = new URL(redisUrl);
  console.log('Host:', parsed.hostname);
  console.log('Port:', parsed.port || '6379');
  console.log('User:', parsed.username || '(none)');

  try {
    const latencyMs = await testSingle(redisUrl);
    console.log('Single PING: PONG');
    console.log('Single latencyMs:', latencyMs);
    await testParallel(redisUrl, 16);
  } catch (error) {
    const err = error as NodeJS.ErrnoException;
    console.error('Status: FALHOU');
    console.error('Code:', err.code ?? 'unknown');
    console.error('Message:', err.message ?? String(error));
    process.exit(1);
  }
}

main();
