vi.mock('server-only', () => ({}));

import { NextRequest } from 'next/server';

const { mockFetch, mockCookies, testSecret } = vi.hoisted(() => ({
  mockFetch: vi.fn(),
  mockCookies: vi.fn(),
  testSecret: 'vitest-oauth-state-secret-0123456789abc',
}));

vi.mock('next/headers', () => ({
  cookies: mockCookies,
}));

vi.mock('~/env', () => ({
  env: {
    BACKEND_BASE_URL: 'http://localhost:3002/api',
    APP_PUBLIC_ORIGIN: 'http://localhost:3000',
    NODE_ENV: 'test',
    E2E_MOCK_GOOGLE: 'true',
    GOOGLE_CLIENT_ID: 'test-client-id',
    GOOGLE_CLIENT_SECRET: 'test-client-secret',
    OAUTH_STATE_SECRET: testSecret,
    SESSION_COOKIE_DOMAIN: undefined,
  },
}));

import { GET as googleCallbackGet } from '~/app/api/auth/google/callback/route';
import { GET as googleStartGet } from '~/app/api/auth/google/route';
import {
  buildMockCallbackUrl,
  exchangeGoogleCodeForIdToken,
  fetchOwnerPostLoginRoute,
  oauthStateCookieOptions,
  postGoogleLoginToBackend,
} from '~/features/establishment-owner/google-oauth.server';
import {
  createOAuthNonce,
  encodeOAuthState,
} from '~/features/establishment-owner/oauth-state';

const CITY_ID = '11111111-1111-4111-8111-111111111111';
const SAO_PAULO_ORIGIN = 'http://sao-paulo.localhost:3000';
const CANONICAL_ORIGIN = 'http://app.guia.com.br';

const SAO_PAULO_CITY = {
  id: CITY_ID,
  name: 'São Paulo',
  stateCode: 'SP',
  slug: 'sao-paulo',
  hostname: 'sao-paulo.guia.com.br',
};

function createCookieStore(initial: Record<string, string> = {}) {
  const store = new Map(Object.entries(initial));
  return {
    get: (name: string) => {
      const value = store.get(name);
      return value ? { name, value } : undefined;
    },
    set: vi.fn((name: string, value: string) => {
      store.set(name, value);
    }),
    delete: vi.fn((name: string) => {
      store.delete(name);
    }),
  };
}

function mockPublicCities(cities: typeof SAO_PAULO_CITY[] = [SAO_PAULO_CITY]): void {
  mockFetch.mockResolvedValue(
    new Response(JSON.stringify({ data: cities }), { status: 200 }),
  );
}

function buildSignedState(
  origin: string,
  overrides: Partial<{ nonce: string; cityId: string }> = {},
): { signedState: string; nonce: string } {
  const nonce = overrides.nonce ?? createOAuthNonce();
  const signedState = encodeOAuthState({
    nonce,
    cityId: overrides.cityId ?? CITY_ID,
    returnOrigin: origin,
  });
  return { signedState, nonce };
}

describe('GET /api/auth/google', () => {
  beforeEach(() => {
    mockCookies.mockReset();
  });

  it('redirects to selecionar-cidade when city context is missing', async () => {
    mockCookies.mockResolvedValue(createCookieStore());

    const request = new NextRequest('http://localhost:3000/api/auth/google');
    const response = await googleStartGet(request);

    expect(response.status).toBe(307);
    expect(response.headers.get('location')).toBe(
      'http://localhost:3000/selecionar-cidade',
    );
  });

  it('redirects to mock callback on the same host as the request', async () => {
    mockCookies.mockResolvedValue(
      createCookieStore({ city_context: CITY_ID }),
    );

    const request = new NextRequest(`${SAO_PAULO_ORIGIN}/api/auth/google`);
    const response = await googleStartGet(request);

    expect(response.status).toBe(307);
    const location = response.headers.get('location');
    expect(location).toMatch(
      /^http:\/\/sao-paulo\.localhost:3000\/api\/auth\/google\/callback\?code=mock-google-code&state=/,
    );

    const setCookie = response.headers.get('set-cookie') ?? '';
    expect(setCookie).toContain('google_oauth_state=');
    expect(setCookie).not.toContain('google_oauth_city_id');
  });
});

describe('buildMockCallbackUrl', () => {
  it('uses the request origin instead of APP_PUBLIC_ORIGIN', () => {
    const { signedState } = buildSignedState(SAO_PAULO_ORIGIN);
    const url = new URL(buildMockCallbackUrl(signedState, SAO_PAULO_ORIGIN));

    expect(url.origin).toBe(SAO_PAULO_ORIGIN);
    expect(url.pathname).toBe('/api/auth/google/callback');
    expect(url.searchParams.get('code')).toBe('mock-google-code');
    expect(url.searchParams.get('state')).toBe(signedState);
  });
});

describe('GET /api/auth/google/callback', () => {
  beforeEach(() => {
    mockFetch.mockReset();
    global.fetch = mockFetch as typeof fetch;
    mockPublicCities();
  });

  it('sets session cookies and redirects to completar-perfil on happy path', async () => {
    const { signedState, nonce } = buildSignedState(SAO_PAULO_ORIGIN);
    const cookieStore = createCookieStore({
      google_oauth_state: nonce,
    });
    mockCookies.mockResolvedValue(cookieStore);

    mockFetch
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ accessToken: 'jwt-token', user: { email: 'o@x.com' } }),
          { status: 200 },
        ),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ profileComplete: false }), { status: 200 }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ meta: { total: 0 }, data: [] }), {
          status: 200,
        }),
      );

    const request = new NextRequest(
      `${SAO_PAULO_ORIGIN}/api/auth/google/callback?code=mock-google-code&state=${encodeURIComponent(signedState)}`,
    );
    const response = await googleCallbackGet(request);

    expect(response.status).toBe(307);
    expect(response.headers.get('location')).toBe(
      `${SAO_PAULO_ORIGIN}/completar-perfil`,
    );
    expect(cookieStore.set).toHaveBeenCalledWith(
      'access_token',
      'jwt-token',
      expect.objectContaining({ httpOnly: true }),
    );
    expect(cookieStore.set).toHaveBeenCalledWith(
      'city_context',
      CITY_ID,
      expect.objectContaining({ httpOnly: true }),
    );
  });

  it('redirects to erro page on role conflict using return origin', async () => {
    const { signedState, nonce } = buildSignedState(SAO_PAULO_ORIGIN);
    mockCookies.mockResolvedValue(
      createCookieStore({ google_oauth_state: nonce }),
    );

    mockFetch.mockResolvedValueOnce(
      new Response(
        JSON.stringify({ reason: 'ESTABLISHMENT_OWNER_EMAIL_ROLE_CONFLICT' }),
        { status: 409 },
      ),
    );

    const request = new NextRequest(
      `${SAO_PAULO_ORIGIN}/api/auth/google/callback?code=mock-google-code&state=${encodeURIComponent(signedState)}`,
    );
    const response = await googleCallbackGet(request);

    expect(response.status).toBe(307);
    expect(response.headers.get('location')).toBe(
      `${SAO_PAULO_ORIGIN}/entrar/erro?reason=role_conflict`,
    );
  });

  it('redirects to ?error=oauth when nonce cookie is missing', async () => {
    const { signedState } = buildSignedState(SAO_PAULO_ORIGIN);
    mockCookies.mockResolvedValue(createCookieStore());

    const request = new NextRequest(
      `${SAO_PAULO_ORIGIN}/api/auth/google/callback?code=mock-google-code&state=${encodeURIComponent(signedState)}`,
    );
    const response = await googleCallbackGet(request);

    expect(response.status).toBe(307);
    expect(response.headers.get('location')).toBe(
      `${SAO_PAULO_ORIGIN}/entrar?error=oauth`,
    );
  });

  it('redirects to ?error=oauth when nonce does not match', async () => {
    const { signedState } = buildSignedState(SAO_PAULO_ORIGIN);
    mockCookies.mockResolvedValue(
      createCookieStore({ google_oauth_state: 'different-nonce' }),
    );

    const request = new NextRequest(
      `${SAO_PAULO_ORIGIN}/api/auth/google/callback?code=mock-google-code&state=${encodeURIComponent(signedState)}`,
    );
    const response = await googleCallbackGet(request);

    expect(response.status).toBe(307);
    expect(response.headers.get('location')).toBe(
      `${SAO_PAULO_ORIGIN}/entrar?error=oauth`,
    );
  });

  it('hops back to the city subdomain when callback runs on the canonical host', async () => {
    const cityOrigin = 'https://sao-paulo.guia.com.br';
    const { signedState, nonce } = buildSignedState(cityOrigin);
    mockCookies.mockResolvedValue(
      createCookieStore({ google_oauth_state: nonce }),
    );

    mockFetch
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ data: [SAO_PAULO_CITY] }), {
          status: 200,
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ data: [SAO_PAULO_CITY] }), {
          status: 200,
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ accessToken: 'jwt-token' }), {
          status: 200,
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ profileComplete: true }), { status: 200 }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ meta: { total: 0 }, data: [] }), {
          status: 200,
        }),
      );

    const request = new NextRequest(
      `${CANONICAL_ORIGIN}/api/auth/google/callback?code=mock-google-code&state=${encodeURIComponent(signedState)}`,
    );
    const response = await googleCallbackGet(request);

    expect(response.status).toBe(307);
    expect(response.headers.get('location')).toBe(
      `${cityOrigin}/onboarding`,
    );
  });

  it('stays on canonical host when return origin is not allowlisted', async () => {
    const hostileOrigin = 'https://evil.com';
    const { signedState, nonce } = buildSignedState(hostileOrigin);
    mockCookies.mockResolvedValue(
      createCookieStore({ google_oauth_state: nonce }),
    );

    mockFetch
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ data: [SAO_PAULO_CITY] }), {
          status: 200,
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ data: [SAO_PAULO_CITY] }), {
          status: 200,
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ accessToken: 'jwt-token' }), {
          status: 200,
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ profileComplete: true }), { status: 200 }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ meta: { total: 0 }, data: [] }), {
          status: 200,
        }),
      );

    const request = new NextRequest(
      `${CANONICAL_ORIGIN}/api/auth/google/callback?code=mock-google-code&state=${encodeURIComponent(signedState)}`,
    );
    const response = await googleCallbackGet(request);

    expect(response.status).toBe(307);
    expect(response.headers.get('location')).toBe(
      `${CANONICAL_ORIGIN}/onboarding`,
    );
  });
});

describe('postGoogleLoginToBackend', () => {
  beforeEach(() => {
    mockFetch.mockReset();
    global.fetch = mockFetch as typeof fetch;
  });

  it('returns access token on success', async () => {
    mockFetch.mockResolvedValueOnce(
      new Response(JSON.stringify({ accessToken: 'abc' }), { status: 200 }),
    );

    await expect(postGoogleLoginToBackend('fixture-id-token')).resolves.toEqual({
      ok: true,
      accessToken: 'abc',
    });
  });
});

describe('exchangeGoogleCodeForIdToken', () => {
  it('returns fixture token for mock code', async () => {
    await expect(exchangeGoogleCodeForIdToken('mock-google-code')).resolves.toBe(
      'fixture-id-token',
    );
  });
});

describe('fetchOwnerPostLoginRoute', () => {
  beforeEach(() => {
    mockFetch.mockReset();
    global.fetch = mockFetch as typeof fetch;
  });

  it('returns onboarding when profile complete and no establishments', async () => {
    mockFetch
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ profileComplete: true }), { status: 200 }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ meta: { total: 0 }, data: [] }), {
          status: 200,
        }),
      );

    await expect(
      fetchOwnerPostLoginRoute('token', CITY_ID),
    ).resolves.toBe('/onboarding');
  });
});

describe('oauthStateCookieOptions', () => {
  it('omits domain when SESSION_COOKIE_DOMAIN is unset', () => {
    expect(oauthStateCookieOptions()).not.toHaveProperty('domain');
  });
});
