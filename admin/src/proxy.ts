import type { NextRequest } from 'next/server';
import { NextResponse } from 'next/server';

import {
  applyCityContextFromHostname,
  isOwnerProtectedPath,
  ownerLoginPath,
  shouldResolveCityContext,
} from '~/lib/city-context';
import { ACCESS_TOKEN_COOKIE_NAME } from '~/lib/session-cookies';

function loginRedirectUrl(request: NextRequest): URL {
  if (isOwnerProtectedPath(request.nextUrl.pathname)) {
    return new URL(ownerLoginPath(), request.url);
  }
  return new URL('/login', request.url);
}

export async function proxy(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  const hasAccessToken = Boolean(
    request.cookies.get(ACCESS_TOKEN_COOKIE_NAME)?.value,
  );

  if (isOwnerProtectedPath(pathname) && !hasAccessToken) {
    return NextResponse.redirect(loginRedirectUrl(request));
  }

  if (!isOwnerProtectedPath(pathname) && !hasAccessToken) {
    if (shouldResolveCityContext(pathname)) {
      const response = NextResponse.next();
      response.headers.set('Cache-Control', 'no-store');
      return applyCityContextFromHostname(request, response);
    }

    if (
      pathname.startsWith('/cidades') ||
      pathname.startsWith('/franqueados') ||
      pathname === '/dashboard' ||
      pathname.startsWith('/comissoes') ||
      pathname.startsWith('/clientes') ||
      pathname === '/alterar-senha' ||
      pathname.startsWith('/taxonomia-cidade') ||
      pathname.startsWith('/agenda-cinema')
    ) {
      return NextResponse.redirect(loginRedirectUrl(request));
    }

    return NextResponse.next();
  }

  const response = NextResponse.next();
  response.headers.set('Cache-Control', 'no-store');

  if (shouldResolveCityContext(pathname)) {
    return applyCityContextFromHostname(request, response);
  }

  return response;
}

export const config = {
  matcher: [
    '/cidades',
    '/cidades/:path*',
    '/franqueados',
    '/franqueados/:path*',
    '/dashboard',
    '/comissoes',
    '/comissoes/:path*',
    '/clientes',
    '/clientes/:path*',
    '/taxonomia-cidade',
    '/taxonomia-cidade/:path*',
    '/agenda-cinema',
    '/agenda-cinema/:path*',
    '/alterar-senha',
    '/entrar',
    '/entrar/:path*',
    '/selecionar-cidade',
    '/completar-perfil',
    '/onboarding',
    '/estabelecimentos',
    '/estabelecimentos/:path*',
  ],
};
