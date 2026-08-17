import { forbidden, redirect } from 'next/navigation';

import {
  clearSessionCookies,
  getAccessTokenFromCookies,
  readJwtExpSeconds,
} from '~/lib/session-cookies';

export const USER_ROLES = [
  'SUPER_ADMIN',
  'FRANCHISEE',
  'ESTABLISHMENT_OWNER',
] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const FORBIDDEN_REASON = 'FORBIDDEN' as const;

export type SessionUser = {
  sub: string;
  email: string;
  role: UserRole;
};

export class ForbiddenError extends Error {
  readonly reason = FORBIDDEN_REASON;

  constructor(message = 'Forbidden') {
    super(message);
    this.name = 'ForbiddenError';
  }
}

function decodeAccessTokenPayload(
  token: string,
): { sub?: unknown; email?: unknown; role?: unknown; exp?: unknown } | null {
  const parts = token.split('.');
  if (parts.length !== 3) {
    return null;
  }

  try {
    const payloadJson = Buffer.from(
      parts[1].replace(/-/g, '+').replace(/_/g, '/'),
      'base64',
    ).toString('utf8');
    return JSON.parse(payloadJson) as {
      sub?: unknown;
      email?: unknown;
      role?: unknown;
      exp?: unknown;
    };
  } catch {
    return null;
  }
}

function isUserRole(value: unknown): value is UserRole {
  return typeof value === 'string' && USER_ROLES.includes(value as UserRole);
}

function isTokenExpired(token: string): boolean {
  const exp = readJwtExpSeconds(token);
  if (exp == null) {
    return true;
  }
  return exp <= Math.floor(Date.now() / 1000);
}

export function sessionUserFromAccessToken(token: string): SessionUser | null {
  if (isTokenExpired(token)) {
    return null;
  }

  const payload = decodeAccessTokenPayload(token);
  if (
    payload == null ||
    typeof payload.sub !== 'string' ||
    typeof payload.email !== 'string' ||
    !isUserRole(payload.role)
  ) {
    return null;
  }

  return {
    sub: payload.sub,
    email: payload.email,
    role: payload.role,
  };
}

export async function getSessionUser(): Promise<SessionUser | null> {
  const token = await getAccessTokenFromCookies();
  if (!token) {
    return null;
  }
  return sessionUserFromAccessToken(token);
}

async function redirectToLoginSessionExpired(): Promise<never> {
  await clearSessionCookies();
  redirect('/login?error=session');
}

export async function assertAuthenticated(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) {
    return redirectToLoginSessionExpired();
  }
  return user;
}

export async function assertRole(role: UserRole): Promise<SessionUser> {
  const user = await assertAuthenticated();
  if (user.role !== role) {
    forbidden();
  }
  return user;
}

export async function assertSuperAdmin(): Promise<SessionUser> {
  return assertRole('SUPER_ADMIN');
}

export async function assertFranchisee(): Promise<SessionUser> {
  return assertRole('FRANCHISEE');
}

export async function assertEstablishmentOwner(): Promise<SessionUser> {
  return assertRole('ESTABLISHMENT_OWNER');
}

export type HomeRoute = '/dashboard' | '/cidades' | '/estabelecimentos';

export function homeRouteForRole(role: UserRole | string): HomeRoute {
  if (role === 'FRANCHISEE') {
    return '/dashboard';
  }
  if (role === 'ESTABLISHMENT_OWNER') {
    return '/estabelecimentos';
  }
  return '/cidades';
}
