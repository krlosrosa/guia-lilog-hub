vi.mock('server-only', () => ({}));

const { mockFetch, mockEnv } = vi.hoisted(() => ({
  mockFetch: vi.fn(),
  mockEnv: {
    BACKEND_BASE_URL: 'http://localhost:3002/api',
    APP_PUBLIC_ORIGIN: 'http://localhost:3000',
    NODE_ENV: 'test' as 'test' | 'production',
  },
}));

vi.mock('~/env', () => ({ env: mockEnv }));

import type { PublicCity } from '~/lib/city-context';
import {
  isAllowedReturnOrigin,
  resolveReturnOrigin,
} from '~/lib/city-origins';

const CITY_ORIGIN = 'https://sao-paulo.guia.com.br';
const CITY_DEV_ORIGIN = 'http://sao-paulo.localhost:3000';
const FALLBACK_ORIGIN = 'http://localhost:3000';
const HOSTILE_ORIGIN = 'https://evil.com';

const SAO_PAULO: PublicCity = {
  id: '11111111-1111-4111-8111-111111111111',
  name: 'São Paulo',
  stateCode: 'SP',
  slug: 'sao-paulo',
  hostname: 'sao-paulo.guia.com.br',
};

function respondWithCities(cities: PublicCity[]): void {
  mockFetch.mockResolvedValue(
    new Response(JSON.stringify({ data: cities }), { status: 200 }),
  );
}

describe('isAllowedReturnOrigin', () => {
  beforeEach(() => {
    mockFetch.mockReset();
    global.fetch = mockFetch as typeof fetch;
    mockEnv.NODE_ENV = 'test';
  });

  it('accepts the hostname of an active city', async () => {
    respondWithCities([SAO_PAULO]);

    await expect(isAllowedReturnOrigin(CITY_ORIGIN)).resolves.toBe(true);
  });

  it('accepts a {slug}.localhost origin outside production', async () => {
    respondWithCities([]);

    await expect(isAllowedReturnOrigin(CITY_DEV_ORIGIN)).resolves.toBe(true);
  });

  it('rejects a {slug}.localhost origin in production', async () => {
    mockEnv.NODE_ENV = 'production';
    respondWithCities([SAO_PAULO]);

    await expect(isAllowedReturnOrigin(CITY_DEV_ORIGIN)).resolves.toBe(false);
  });

  it('accepts the configured APP_PUBLIC_ORIGIN', async () => {
    respondWithCities([]);

    await expect(isAllowedReturnOrigin(FALLBACK_ORIGIN)).resolves.toBe(true);
  });

  it('rejects an arbitrary hostile origin', async () => {
    respondWithCities([SAO_PAULO]);

    await expect(isAllowedReturnOrigin(HOSTILE_ORIGIN)).resolves.toBe(false);
  });

  it('rejects an origin whose userinfo mimics an allowed host', async () => {
    respondWithCities([SAO_PAULO]);

    await expect(
      isAllowedReturnOrigin('https://sao-paulo.guia.com.br@evil.com'),
    ).resolves.toBe(false);
  });

  it('rejects a malformed origin', async () => {
    respondWithCities([SAO_PAULO]);

    await expect(isAllowedReturnOrigin('not-an-origin')).resolves.toBe(false);
  });

  it('fails closed when the city listing request fails', async () => {
    mockFetch.mockRejectedValue(new Error('network down'));

    await expect(isAllowedReturnOrigin(CITY_ORIGIN)).resolves.toBe(false);
  });
});

describe('resolveReturnOrigin', () => {
  beforeEach(() => {
    mockFetch.mockReset();
    global.fetch = mockFetch as typeof fetch;
    mockEnv.NODE_ENV = 'test';
  });

  it('returns the fallback when no candidate is provided', async () => {
    respondWithCities([SAO_PAULO]);

    await expect(
      resolveReturnOrigin(undefined, FALLBACK_ORIGIN),
    ).resolves.toBe(FALLBACK_ORIGIN);
  });

  it('returns the fallback for a hostile candidate', async () => {
    respondWithCities([SAO_PAULO]);

    await expect(
      resolveReturnOrigin(HOSTILE_ORIGIN, FALLBACK_ORIGIN),
    ).resolves.toBe(FALLBACK_ORIGIN);
  });

  it('returns the normalized origin of an allowed candidate', async () => {
    respondWithCities([SAO_PAULO]);

    await expect(
      resolveReturnOrigin(`${CITY_ORIGIN}/entrar`, FALLBACK_ORIGIN),
    ).resolves.toBe(CITY_ORIGIN);
  });
});
