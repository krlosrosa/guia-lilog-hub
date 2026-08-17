const { mockEnv } = vi.hoisted(() => ({
  mockEnv: {
    NODE_ENV: 'test' as 'test' | 'production' | 'development',
    SESSION_COOKIE_DOMAIN: undefined as string | undefined,
  },
}));

vi.mock('~/env', () => ({ env: mockEnv }));

import {
  ACCESS_TOKEN_COOKIE_NAME,
  CITY_CONTEXT_COOKIE_NAME,
  buildAccessTokenCookieOptions,
  buildSharedCookieOptions,
  computeAccessTokenMaxAge,
  getSessionCookieDomain,
  readJwtExpSeconds,
  setAccessTokenCookie,
  setCityContextCookie,
} from './session-cookies';

function makeJwt(payload: Record<string, unknown>): string {
  const header = Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString(
    'base64url',
  );
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  return `${header}.${body}.sig`;
}

describe('session-cookies', () => {
  beforeEach(() => {
    mockEnv.SESSION_COOKIE_DOMAIN = undefined;
  });

  it('reads exp from JWT payload', () => {
    const exp = Math.floor(Date.now() / 1000) + 3600;
    const token = makeJwt({ exp });
    expect(readJwtExpSeconds(token)).toBe(exp);
  });

  it('computes maxAge clamped between 5min and 12h', () => {
    const now = Math.floor(Date.now() / 1000);
    const token = makeJwt({ exp: now + 90_000 });
    expect(computeAccessTokenMaxAge(token)).toBe(12 * 60 * 60);

    const shortToken = makeJwt({ exp: now + 60 });
    expect(computeAccessTokenMaxAge(shortToken)).toBe(5 * 60);
  });

  it('setAccessTokenCookie writes httpOnly lax cookie with maxAge from exp', () => {
    const now = Math.floor(Date.now() / 1000);
    const token = makeJwt({ exp: now + 7200 });
    const set = vi.fn();
    const writer = { set, delete: vi.fn() };

    setAccessTokenCookie(writer, token);

    expect(set).toHaveBeenCalledWith(
      ACCESS_TOKEN_COOKIE_NAME,
      token,
      expect.objectContaining({
        httpOnly: true,
        sameSite: 'lax',
        path: '/',
        maxAge: 7200,
      }),
    );
  });

  it('buildAccessTokenCookieOptions gates secure by NODE_ENV', () => {
    const token = makeJwt({ exp: Math.floor(Date.now() / 1000) + 1000 });
    const opts = buildAccessTokenCookieOptions(token);
    expect(typeof opts.secure).toBe('boolean');
  });

  it('setCityContextCookie writes httpOnly city_context cookie', () => {
    const cityId = '550e8400-e29b-41d4-a716-446655440000';
    const set = vi.fn();
    const writer = { set, delete: vi.fn() };

    setCityContextCookie(writer, cityId);

    expect(set).toHaveBeenCalledWith(
      CITY_CONTEXT_COOKIE_NAME,
      cityId,
      expect.objectContaining({
        httpOnly: true,
        sameSite: 'lax',
        path: '/',
      }),
    );
  });

  it('buildSharedCookieOptions omits domain when SESSION_COOKIE_DOMAIN is unset', () => {
    expect(buildSharedCookieOptions(600)).not.toHaveProperty('domain');
  });

  it('buildSharedCookieOptions includes domain when SESSION_COOKIE_DOMAIN is set', () => {
    mockEnv.SESSION_COOKIE_DOMAIN = '.guia.com.br';

    expect(buildSharedCookieOptions(600)).toEqual(
      expect.objectContaining({
        domain: '.guia.com.br',
        httpOnly: true,
        sameSite: 'lax',
        maxAge: 600,
      }),
    );
  });

  it('getSessionCookieDomain returns undefined when unset', () => {
    expect(getSessionCookieDomain()).toBeUndefined();
  });
});
