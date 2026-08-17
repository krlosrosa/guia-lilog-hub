vi.mock('server-only', () => ({}));

const {
  mockGetAccessTokenFromCookies,
  mockRedirect,
  mockClearSessionCookies,
  mockGetCityContextFromCookies,
} = vi.hoisted(() => ({
  mockGetAccessTokenFromCookies: vi.fn(),
  mockRedirect: vi.fn(),
  mockClearSessionCookies: vi.fn(),
  mockGetCityContextFromCookies: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  redirect: mockRedirect,
  unstable_rethrow: vi.fn(),
}));

vi.mock('~/env', () => ({
  env: {
    BACKEND_BASE_URL: 'http://backend.test/api',
    NODE_ENV: 'test',
  },
}));

vi.mock('~/lib/session-cookies', () => ({
  getAccessTokenFromCookies: mockGetAccessTokenFromCookies,
  clearSessionCookies: mockClearSessionCookies,
  getCityContextFromCookies: mockGetCityContextFromCookies,
}));

describe('api-client', () => {
  let apiClient: typeof import('./api-client').apiClient;

  beforeAll(async () => {
    ({ apiClient } = await import('./api-client'));
  });

  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn());
    mockGetAccessTokenFromCookies.mockReset();
    mockGetCityContextFromCookies.mockReset();
    mockRedirect.mockReset();
    mockClearSessionCookies.mockReset();
    mockRedirect.mockImplementation((url: string) => {
      throw Object.assign(new Error('NEXT_REDIRECT'), {
        digest: `NEXT_REDIRECT;replace;${url};307;`,
      });
    });
  });

  it('attaches Authorization Bearer from cookie', async () => {
    mockGetAccessTokenFromCookies.mockResolvedValue('token-abc');

    const fetchMock = vi.mocked(globalThis.fetch);
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ ok: true }), { status: 200 }),
    );

    await apiClient.get('/v1/cities');

    const headers = fetchMock.mock.calls[0][1]?.headers as Headers;
    expect(headers.get('Authorization')).toBe('Bearer token-abc');
  });

  it('redirects to login on 401 for non-auth paths', async () => {
    mockGetAccessTokenFromCookies.mockResolvedValue('token-abc');

    vi.mocked(globalThis.fetch).mockResolvedValue(
      new Response('Unauthorized', { status: 401 }),
    );

    await expect(apiClient.get('/v1/cities')).rejects.toMatchObject({
      message: 'NEXT_REDIRECT',
    });

    expect(mockClearSessionCookies).toHaveBeenCalled();
  });

  it('does not redirect on 401 for auth login path', async () => {
    mockGetAccessTokenFromCookies.mockResolvedValue(undefined);

    vi.mocked(globalThis.fetch).mockResolvedValue(
      new Response(JSON.stringify({ reason: 'INVALID_CREDENTIALS' }), {
        status: 401,
      }),
    );

    await expect(
      apiClient.post('/v1/auth/login', { email: 'a', password: 'b' }),
    ).rejects.toThrow(/401/);

    expect(mockRedirect).not.toHaveBeenCalled();
  });

  it('omits Content-Type for FormData body', async () => {
    mockGetAccessTokenFromCookies.mockResolvedValue(undefined);

    const fetchMock = vi.mocked(globalThis.fetch);
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }));

    const form = new FormData();
    form.append('file', 'x');

    await apiClient.post('/v1/upload', form);

    const headers = fetchMock.mock.calls[0][1]?.headers as Headers;
    expect(headers.get('Content-Type')).toBeNull();
  });

  it('throws BackendFetchError when fetch fails', async () => {
    mockGetAccessTokenFromCookies.mockResolvedValue(undefined);

    vi.mocked(globalThis.fetch).mockRejectedValue(
      new TypeError('fetch failed', { cause: new AggregateError([]) }),
    );

    const { BackendFetchError, apiClient } = await import('./api-client');

    await expect(apiClient.get('/v1/cities')).rejects.toBeInstanceOf(
      BackendFetchError,
    );
  });

  it('attaches X-City-Context header on establishment requests', async () => {
    mockGetAccessTokenFromCookies.mockResolvedValue('token-abc');
    mockGetCityContextFromCookies.mockResolvedValue(
      '550e8400-e29b-41d4-a716-446655440000',
    );

    const fetchMock = vi.mocked(globalThis.fetch);
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ data: [] }), { status: 200 }),
    );

    await apiClient.get('/v1/establishments');

    const headers = fetchMock.mock.calls[0][1]?.headers as Headers;
    expect(headers.get('X-City-Context')).toBe(
      '550e8400-e29b-41d4-a716-446655440000',
    );
  });

  it('attaches X-City-Context header on billing establishment requests', async () => {
    mockGetAccessTokenFromCookies.mockResolvedValue('token-abc');
    mockGetCityContextFromCookies.mockResolvedValue(
      '550e8400-e29b-41d4-a716-446655440000',
    );

    const fetchMock = vi.mocked(globalThis.fetch);
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ overview: {} }), { status: 200 }),
    );

    await apiClient.get('/v1/billing/establishments/est-1/overview');

    const headers = fetchMock.mock.calls[0][1]?.headers as Headers;
    expect(headers.get('X-City-Context')).toBe(
      '550e8400-e29b-41d4-a716-446655440000',
    );
  });

  it('omits X-City-Context header on non-establishment requests', async () => {
    mockGetAccessTokenFromCookies.mockResolvedValue('token-abc');
    mockGetCityContextFromCookies.mockResolvedValue(
      '550e8400-e29b-41d4-a716-446655440000',
    );

    const fetchMock = vi.mocked(globalThis.fetch);
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ ok: true }), { status: 200 }),
    );

    await apiClient.get('/v1/cities');

    const headers = fetchMock.mock.calls[0][1]?.headers as Headers;
    expect(headers.get('X-City-Context')).toBeNull();
  });
});
