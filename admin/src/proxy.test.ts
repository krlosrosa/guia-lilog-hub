const { mockApplyCityContextFromHostname } = vi.hoisted(() => ({
  mockApplyCityContextFromHostname: vi.fn(),
}));

vi.mock('~/lib/city-context', () => ({
  applyCityContextFromHostname: mockApplyCityContextFromHostname,
  isOwnerProtectedPath: (pathname: string) =>
    pathname === '/completar-perfil' ||
    pathname.startsWith('/completar-perfil/') ||
    pathname === '/onboarding' ||
    pathname.startsWith('/onboarding/') ||
    pathname === '/estabelecimentos' ||
    pathname.startsWith('/estabelecimentos/'),
  ownerLoginPath: () => '/entrar',
  shouldResolveCityContext: (pathname: string) =>
    pathname === '/entrar' ||
    pathname.startsWith('/entrar/') ||
    pathname === '/selecionar-cidade' ||
    pathname.startsWith('/selecionar-cidade/') ||
    pathname === '/completar-perfil' ||
    pathname.startsWith('/completar-perfil/') ||
    pathname === '/onboarding' ||
    pathname.startsWith('/onboarding/') ||
    pathname === '/estabelecimentos' ||
    pathname.startsWith('/estabelecimentos/'),
}));

import { proxy } from './proxy';

function createRequest(
  path: string,
  options?: { cookieValue?: string; host?: string },
) {
  return {
    url: `http://localhost:3000${path}`,
    cookies: {
      get: (name: string) =>
        name === 'access_token' && options?.cookieValue
          ? { name, value: options.cookieValue }
          : undefined,
    },
    headers: {
      get: (name: string) =>
        name === 'host' ? (options?.host ?? 'localhost:3000') : null,
    },
    nextUrl: { pathname: path },
  } as Parameters<typeof proxy>[0];
}

describe('proxy', () => {
  beforeEach(() => {
    mockApplyCityContextFromHostname.mockReset();
    mockApplyCityContextFromHostname.mockImplementation(
      async (_request, response) => {
        response.cookies.set('city_context', 'city-1');
        return response;
      },
    );
  });

  it('redirects to /login when access_token cookie is absent on super-admin routes', async () => {
    const response = await proxy(createRequest('/cidades'));
    expect(response.status).toBe(307);
    expect(response.headers.get('location')).toBe('http://localhost:3000/login');
  });

  it('allows request when cookie is present without decoding JWT', async () => {
    const response = await proxy(
      createRequest('/cidades/nova', { cookieValue: 'opaque.jwt.token' }),
    );
    expect(response.status).toBe(200);
    expect(response.headers.get('Cache-Control')).toBe('no-store');
  });

  it('redirects protected franchisee routes without cookie', async () => {
    const response = await proxy(createRequest('/dashboard'));
    expect(response.status).toBe(307);
    expect(response.headers.get('location')).toBe('http://localhost:3000/login');
  });

  it('redirects protected super-admin routes without cookie', async () => {
    const response = await proxy(createRequest('/franqueados/novo'));
    expect(response.status).toBe(307);
    expect(response.headers.get('location')).toBe('http://localhost:3000/login');
  });

  it('allows /alterar-senha when cookie is present', async () => {
    const response = await proxy(
      createRequest('/alterar-senha', { cookieValue: 'opaque.jwt.token' }),
    );
    expect(response.status).toBe(200);
  });

  it('redirects owner protected routes without cookie to /entrar', async () => {
    const response = await proxy(createRequest('/estabelecimentos'));
    expect(response.status).toBe(307);
    expect(response.headers.get('location')).toBe('http://localhost:3000/entrar');
  });

  it('allows public owner entry routes without cookie and applies city context', async () => {
    const response = await proxy(
      createRequest('/entrar', { host: 'bauru.guia.local:3000' }),
    );
    expect(response.status).toBe(200);
    expect(mockApplyCityContextFromHostname).toHaveBeenCalled();
    expect(response.cookies.get('city_context')?.value).toBe('city-1');
  });

  it('applies city context on owner routes when authenticated', async () => {
    const response = await proxy(
      createRequest('/estabelecimentos', {
        cookieValue: 'opaque.jwt.token',
        host: 'bauru.guia.local:3000',
      }),
    );
    expect(response.status).toBe(200);
    expect(mockApplyCityContextFromHostname).toHaveBeenCalled();
  });
});
