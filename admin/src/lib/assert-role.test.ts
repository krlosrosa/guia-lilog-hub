const { mockGetAccessTokenFromCookies, mockClearSessionCookies, mockRedirect, mockForbidden } =
  vi.hoisted(() => ({
    mockGetAccessTokenFromCookies: vi.fn(),
    mockClearSessionCookies: vi.fn(),
    mockRedirect: vi.fn(),
    mockForbidden: vi.fn(),
  }));

vi.mock('~/lib/session-cookies', () => ({
  getAccessTokenFromCookies: mockGetAccessTokenFromCookies,
  clearSessionCookies: mockClearSessionCookies,
  readJwtExpSeconds: (token: string) => {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const payload = JSON.parse(
      Buffer.from(parts[1], 'base64url').toString('utf8'),
    ) as { exp?: number };
    return payload.exp ?? null;
  },
}));

vi.mock('next/navigation', () => ({
  redirect: mockRedirect,
  forbidden: mockForbidden,
  unstable_rethrow: vi.fn(),
}));

function makeJwt(payload: Record<string, unknown>): string {
  const header = Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString(
    'base64url',
  );
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  return `${header}.${body}.sig`;
}

describe('assert-role', () => {
  let assertAuthenticated: typeof import('./assert-role').assertAuthenticated;
  let assertRole: typeof import('./assert-role').assertRole;
  let assertSuperAdmin: typeof import('./assert-role').assertSuperAdmin;
  let assertFranchisee: typeof import('./assert-role').assertFranchisee;
  let assertEstablishmentOwner: typeof import('./assert-role').assertEstablishmentOwner;
  let homeRouteForRole: typeof import('./assert-role').homeRouteForRole;
  let sessionUserFromAccessToken: typeof import('./assert-role').sessionUserFromAccessToken;
  let ForbiddenError: typeof import('./assert-role').ForbiddenError;

  beforeAll(async () => {
    const mod = await import('./assert-role');
    assertAuthenticated = mod.assertAuthenticated;
    assertRole = mod.assertRole;
    assertSuperAdmin = mod.assertSuperAdmin;
    assertFranchisee = mod.assertFranchisee;
    assertEstablishmentOwner = mod.assertEstablishmentOwner;
    homeRouteForRole = mod.homeRouteForRole;
    sessionUserFromAccessToken = mod.sessionUserFromAccessToken;
    ForbiddenError = mod.ForbiddenError;
  });

  beforeEach(() => {
    mockGetAccessTokenFromCookies.mockReset();
    mockClearSessionCookies.mockReset();
    mockClearSessionCookies.mockResolvedValue(undefined);
    mockRedirect.mockReset();
    mockRedirect.mockImplementation((url: string) => {
      throw Object.assign(new Error('NEXT_REDIRECT'), {
        digest: `NEXT_REDIRECT;replace;${url};307;`,
      });
    });
    mockForbidden.mockImplementation(() => {
      throw Object.assign(new Error('NEXT_FORBIDDEN'), {
        digest: 'NEXT_FORBIDDEN',
      });
    });
  });

  it('parses session user from valid access token', () => {
    const exp = Math.floor(Date.now() / 1000) + 3600;
    const token = makeJwt({
      sub: 'user-1',
      email: 'admin@test.com',
      role: 'SUPER_ADMIN',
      exp,
    });

    expect(sessionUserFromAccessToken(token)).toEqual({
      sub: 'user-1',
      email: 'admin@test.com',
      role: 'SUPER_ADMIN',
    });
  });

  it('assertAuthenticated redirects when token is missing', async () => {
    mockGetAccessTokenFromCookies.mockResolvedValue(null);

    await expect(assertAuthenticated()).rejects.toMatchObject({
      message: 'NEXT_REDIRECT',
    });
    expect(mockClearSessionCookies).toHaveBeenCalled();
  });

  it('assertSuperAdmin redirects when token role is invalid', async () => {
    const exp = Math.floor(Date.now() / 1000) + 3600;
    const token = makeJwt({
      sub: 'user-1',
      email: 'x@test.com',
      role: 'OTHER',
      exp,
    });
    mockGetAccessTokenFromCookies.mockResolvedValue(token);

    await expect(assertSuperAdmin()).rejects.toMatchObject({
      message: 'NEXT_REDIRECT',
    });
  });

  it('ForbiddenError exposes FORBIDDEN reason', () => {
    expect(new ForbiddenError().reason).toBe('FORBIDDEN');
  });

  it('assertRole returns user when role matches', async () => {
    const exp = Math.floor(Date.now() / 1000) + 3600;
    const token = makeJwt({
      sub: 'user-1',
      email: 'admin@test.com',
      role: 'SUPER_ADMIN',
      exp,
    });
    mockGetAccessTokenFromCookies.mockResolvedValue(token);

    await expect(assertRole('SUPER_ADMIN')).resolves.toEqual({
      sub: 'user-1',
      email: 'admin@test.com',
      role: 'SUPER_ADMIN',
    });
  });

  it('parses FRANCHISEE role from valid access token', () => {
    const exp = Math.floor(Date.now() / 1000) + 3600;
    const token = makeJwt({
      sub: 'user-2',
      email: 'franchisee@test.com',
      role: 'FRANCHISEE',
      exp,
    });

    expect(sessionUserFromAccessToken(token)).toEqual({
      sub: 'user-2',
      email: 'franchisee@test.com',
      role: 'FRANCHISEE',
    });
  });

  it('assertSuperAdmin calls forbidden for FRANCHISEE', async () => {
    const exp = Math.floor(Date.now() / 1000) + 3600;
    const token = makeJwt({
      sub: 'user-2',
      email: 'franchisee@test.com',
      role: 'FRANCHISEE',
      exp,
    });
    mockGetAccessTokenFromCookies.mockResolvedValue(token);

    await expect(assertSuperAdmin()).rejects.toMatchObject({
      message: 'NEXT_FORBIDDEN',
    });
    expect(mockForbidden).toHaveBeenCalled();
  });

  it('assertFranchisee calls forbidden for SUPER_ADMIN', async () => {
    const exp = Math.floor(Date.now() / 1000) + 3600;
    const token = makeJwt({
      sub: 'user-1',
      email: 'admin@test.com',
      role: 'SUPER_ADMIN',
      exp,
    });
    mockGetAccessTokenFromCookies.mockResolvedValue(token);

    await expect(assertFranchisee()).rejects.toMatchObject({
      message: 'NEXT_FORBIDDEN',
    });
    expect(mockForbidden).toHaveBeenCalled();
  });

  it('assertFranchisee returns user when role matches', async () => {
    const exp = Math.floor(Date.now() / 1000) + 3600;
    const token = makeJwt({
      sub: 'user-2',
      email: 'franchisee@test.com',
      role: 'FRANCHISEE',
      exp,
    });
    mockGetAccessTokenFromCookies.mockResolvedValue(token);

    await expect(assertFranchisee()).resolves.toEqual({
      sub: 'user-2',
      email: 'franchisee@test.com',
      role: 'FRANCHISEE',
    });
  });

  it('homeRouteForRole maps roles to default routes', () => {
    expect(homeRouteForRole('FRANCHISEE')).toBe('/dashboard');
    expect(homeRouteForRole('SUPER_ADMIN')).toBe('/cidades');
    expect(homeRouteForRole('ESTABLISHMENT_OWNER')).toBe('/estabelecimentos');
  });

  it('parses ESTABLISHMENT_OWNER role from valid access token', () => {
    const exp = Math.floor(Date.now() / 1000) + 3600;
    const token = makeJwt({
      sub: 'user-3',
      email: 'owner@test.com',
      role: 'ESTABLISHMENT_OWNER',
      exp,
    });

    expect(sessionUserFromAccessToken(token)).toEqual({
      sub: 'user-3',
      email: 'owner@test.com',
      role: 'ESTABLISHMENT_OWNER',
    });
  });

  it('assertEstablishmentOwner returns user when role matches', async () => {
    const exp = Math.floor(Date.now() / 1000) + 3600;
    const token = makeJwt({
      sub: 'user-3',
      email: 'owner@test.com',
      role: 'ESTABLISHMENT_OWNER',
      exp,
    });
    mockGetAccessTokenFromCookies.mockResolvedValue(token);

    await expect(assertEstablishmentOwner()).resolves.toEqual({
      sub: 'user-3',
      email: 'owner@test.com',
      role: 'ESTABLISHMENT_OWNER',
    });
  });

  it('assertEstablishmentOwner calls forbidden for SUPER_ADMIN', async () => {
    const exp = Math.floor(Date.now() / 1000) + 3600;
    const token = makeJwt({
      sub: 'user-1',
      email: 'admin@test.com',
      role: 'SUPER_ADMIN',
      exp,
    });
    mockGetAccessTokenFromCookies.mockResolvedValue(token);

    await expect(assertEstablishmentOwner()).rejects.toMatchObject({
      message: 'NEXT_FORBIDDEN',
    });
    expect(mockForbidden).toHaveBeenCalled();
  });
});
