vi.mock('server-only', () => ({}));

const { mockCookies, mockRedirect, mockApiRaw } = vi.hoisted(
  () => ({
    mockCookies: vi.fn(),
    mockRedirect: vi.fn(),
    mockApiRaw: vi.fn(),
  }),
);

vi.mock('next/headers', () => ({
  cookies: mockCookies,
}));

vi.mock('next/navigation', () => ({
  redirect: mockRedirect,
}));

vi.mock('~/lib/api-client', () => ({
  apiRaw: mockApiRaw,
  BackendFetchError: class BackendFetchError extends Error {
    readonly reason = 'BACKEND_UNAVAILABLE';
    constructor(cause?: unknown) {
      super('fetch failed');
      this.name = 'BackendFetchError';
      this.cause = cause;
    }
  },
  readApiErrorPayload: async (response: Response) => {
    try {
      return (await response.json()) as { reason?: string };
    } catch {
      return {};
    }
  },
}));

vi.mock('~/lib/session-cookies', async (importOriginal) => {
  const actual = await importOriginal<typeof import('~/lib/session-cookies')>();
  return {
    ...actual,
    setAccessTokenCookie: vi.fn(),
    setMustChangePasswordCookie: vi.fn(),
    clearAccessTokenCookie: vi.fn(),
    clearMustChangePasswordCookie: vi.fn(),
  };
});

import {
  BACKEND_UNAVAILABLE_MESSAGE,
  GENERIC_LOGIN_ERROR,
  LOGIN_LOCKED_MESSAGE,
} from '~/features/auth/auth.messages';
import { BackendFetchError } from '~/lib/api-client';
import {
  loginAction,
} from '~/actions/auth.actions';

describe('loginAction', () => {
  beforeEach(() => {
    mockCookies.mockResolvedValue({ set: vi.fn(), delete: vi.fn() });
    mockRedirect.mockImplementation((url: string) => {
      throw Object.assign(new Error('NEXT_REDIRECT'), { url });
    });
    mockApiRaw.mockReset();
  });

  it('returns backend unavailable when api is down', async () => {
    mockApiRaw.mockRejectedValue(new BackendFetchError(new TypeError('fetch failed')));

    const result = await loginAction(null, {
      get: (key: string) =>
        key === 'email' ? 'a@b.com' : key === 'password' ? 'x' : null,
    } as FormData);

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.message).toBe(BACKEND_UNAVAILABLE_MESSAGE);
      expect(result.error.reason).toBe('BACKEND_UNAVAILABLE');
      expect(result.error.statusCode).toBe(503);
    }
  });

  it('returns generic error on invalid credentials', async () => {
    mockApiRaw.mockResolvedValue(
      new Response(JSON.stringify({ reason: 'INVALID_CREDENTIALS' }), {
        status: 401,
      }),
    );

    const result = await loginAction(null, {
      get: (key: string) =>
        key === 'email' ? 'a@b.com' : key === 'password' ? 'x' : null,
    } as FormData);

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.message).toBe(GENERIC_LOGIN_ERROR);
    }
  });

  it('returns lockout message on 429 LOGIN_LOCKED', async () => {
    mockApiRaw.mockResolvedValue(
      new Response(JSON.stringify({ reason: 'LOGIN_LOCKED' }), {
        status: 429,
      }),
    );

    const result = await loginAction(null, {
      get: (key: string) =>
        key === 'email' ? 'a@b.com' : key === 'password' ? 'x' : null,
    } as FormData);

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.message).toBe(LOGIN_LOCKED_MESSAGE);
    }
  });

  it('redirects to /alterar-senha when mustChangePassword is true', async () => {
    mockApiRaw.mockResolvedValue(
      new Response(
        JSON.stringify({
          accessToken: 'token',
          user: {
            id: '1',
            email: 'a@b.com',
            role: 'SUPER_ADMIN',
            mustChangePassword: true,
          },
        }),
        { status: 200 },
      ),
    );

    await expect(
      loginAction(null, {
        get: (key: string) =>
          key === 'email' ? 'a@b.com' : key === 'password' ? 'secret' : null,
      } as FormData),
    ).rejects.toMatchObject({ url: '/alterar-senha' });
  });

  it('redirects FRANCHISEE to /dashboard after login', async () => {
    mockApiRaw.mockResolvedValue(
      new Response(
        JSON.stringify({
          accessToken: 'token',
          user: {
            id: '2',
            email: 'f@b.com',
            role: 'FRANCHISEE',
            mustChangePassword: false,
          },
        }),
        { status: 200 },
      ),
    );

    await expect(
      loginAction(null, {
        get: (key: string) =>
          key === 'email' ? 'f@b.com' : key === 'password' ? 'secret' : null,
      } as FormData),
    ).rejects.toMatchObject({ url: '/dashboard' });
  });

  it('redirects SUPER_ADMIN to /cidades after login', async () => {
    mockApiRaw.mockResolvedValue(
      new Response(
        JSON.stringify({
          accessToken: 'token',
          user: {
            id: '1',
            email: 'a@b.com',
            role: 'SUPER_ADMIN',
            mustChangePassword: false,
          },
        }),
        { status: 200 },
      ),
    );

    await expect(
      loginAction(null, {
        get: (key: string) =>
          key === 'email' ? 'a@b.com' : key === 'password' ? 'secret' : null,
      } as FormData),
    ).rejects.toMatchObject({ url: '/cidades' });
  });
});
