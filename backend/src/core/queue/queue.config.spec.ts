import {
  parseRedisConnection,
  resolveRedisConnectTimeoutMs,
} from './queue.config';

describe('queue.config', () => {
  it('defaults remote-friendly connect timeout to 60s', () => {
    expect(resolveRedisConnectTimeoutMs({})).toBe(60_000);
  });

  it('reads REDIS_CONNECT_TIMEOUT_MS from env', () => {
    expect(
      resolveRedisConnectTimeoutMs({ REDIS_CONNECT_TIMEOUT_MS: '45000' }),
    ).toBe(45_000);
  });

  it('falls back when REDIS_CONNECT_TIMEOUT_MS is invalid', () => {
    expect(
      resolveRedisConnectTimeoutMs({ REDIS_CONNECT_TIMEOUT_MS: 'abc' }),
    ).toBe(60_000);
  });

  it('maps redis url into bullmq connection options', () => {
    expect(
      parseRedisConnection('redis://default:secret@redis.example:4002/1'),
    ).toMatchObject({
      host: 'redis.example',
      port: 4002,
      username: 'default',
      password: 'secret',
      db: 1,
      connectTimeout: 60_000,
      maxRetriesPerRequest: null,
      enableReadyCheck: false,
      lazyConnect: true,
    });
  });
});
