const { mockGetCityContextFromCookies } = vi.hoisted(() => ({
  mockGetCityContextFromCookies: vi.fn(),
}));

vi.mock('server-only', () => ({}));

vi.mock('~/env', () => ({
  env: {
    BACKEND_BASE_URL: 'http://backend.test/api',
    NODE_ENV: 'test',
  },
}));

vi.mock('~/lib/session-cookies', () => ({
  CITY_CONTEXT_COOKIE_NAME: 'city_context',
  getCityContextFromCookies: mockGetCityContextFromCookies,
  setCityContextCookie: vi.fn(),
}));

import {
  fetchCityByHostname,
  fetchPublicCities,
  isValidCityContextId,
  normalizeHostname,
  shouldResolveCityContext,
} from './city-context';

describe('city-context', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn());
    mockGetCityContextFromCookies.mockReset();
  });

  it('normalizes hostname stripping port and lowercasing', () => {
    expect(normalizeHostname('Bauru.Guia.Local:3000')).toBe('bauru.guia.local');
  });

  it('validates city context UUIDs', () => {
    expect(
      isValidCityContextId('550e8400-e29b-41d4-a716-446655440000'),
    ).toBe(true);
    expect(isValidCityContextId('not-a-uuid')).toBe(false);
  });

  it('fetchCityByHostname returns city payload on 200', async () => {
    vi.mocked(globalThis.fetch).mockResolvedValue(
      new Response(
        JSON.stringify({
          city: {
            id: '550e8400-e29b-41d4-a716-446655440000',
            name: 'Bauru',
            stateCode: 'SP',
            slug: 'bauru',
            hostname: 'bauru.guia.local',
          },
        }),
        { status: 200 },
      ),
    );

    const city = await fetchCityByHostname('bauru.guia.local');
    expect(city?.name).toBe('Bauru');
    expect(globalThis.fetch).toHaveBeenCalledWith(
      'http://backend.test/api/v1/cities/by-hostname/bauru.guia.local',
      { cache: 'no-store' },
    );
  });

  it('fetchCityByHostname returns null on 404', async () => {
    vi.mocked(globalThis.fetch).mockResolvedValue(
      new Response(null, { status: 404 }),
    );

    await expect(fetchCityByHostname('unknown.guia.local')).resolves.toBeNull();
  });

  it('fetchPublicCities returns active cities list', async () => {
    vi.mocked(globalThis.fetch).mockResolvedValue(
      new Response(
        JSON.stringify({
          data: [
            {
              id: '1',
              name: 'Bauru',
              stateCode: 'SP',
              slug: 'bauru',
              hostname: 'bauru.guia.local',
            },
          ],
        }),
        { status: 200 },
      ),
    );

    const cities = await fetchPublicCities();
    expect(cities).toHaveLength(1);
    expect(cities[0]?.slug).toBe('bauru');
  });

  it('shouldResolveCityContext matches owner entry and app routes', () => {
    expect(shouldResolveCityContext('/entrar')).toBe(true);
    expect(shouldResolveCityContext('/selecionar-cidade')).toBe(true);
    expect(shouldResolveCityContext('/estabelecimentos/novo')).toBe(true);
    expect(shouldResolveCityContext('/login')).toBe(false);
  });
});
