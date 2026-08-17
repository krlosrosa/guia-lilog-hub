import { NextResponse, type NextRequest } from 'next/server';

import {
  buildGoogleAuthorizationUrl,
  buildMockCallbackUrl,
  GOOGLE_OAUTH_STATE_COOKIE,
  isE2EMockGoogleEnabled,
  oauthStateCookieOptions,
  resolveRequestOrigin,
} from '~/features/establishment-owner/google-oauth.server';
import {
  createOAuthNonce,
  encodeOAuthState,
} from '~/features/establishment-owner/oauth-state';
import { isValidCityContextId } from '~/lib/city-context';
import { getCityContextFromCookies } from '~/lib/session-cookies';

export async function GET(request: NextRequest) {
  const cityIdFromQuery = request.nextUrl.searchParams.get('cityId') ?? undefined;
  const cityIdFromCookie = await getCityContextFromCookies();

  const cityId =
    cityIdFromQuery && isValidCityContextId(cityIdFromQuery)
      ? cityIdFromQuery
      : cityIdFromCookie && isValidCityContextId(cityIdFromCookie)
        ? cityIdFromCookie
        : undefined;

  if (!cityId) {
    return NextResponse.redirect(new URL('/selecionar-cidade', request.url));
  }

  const returnOrigin = resolveRequestOrigin(request);
  const nonce = createOAuthNonce();
  const signedState = encodeOAuthState({
    nonce,
    cityId,
    returnOrigin,
  });

  if (isE2EMockGoogleEnabled()) {
    const response = NextResponse.redirect(
      buildMockCallbackUrl(signedState, returnOrigin),
    );
    response.cookies.set(
      GOOGLE_OAUTH_STATE_COOKIE,
      nonce,
      oauthStateCookieOptions(),
    );
    return response;
  }

  let authorizationUrl: string;
  try {
    authorizationUrl = buildGoogleAuthorizationUrl(signedState);
  } catch {
    return NextResponse.redirect(new URL('/entrar?error=config', request.url));
  }

  const response = NextResponse.redirect(authorizationUrl);
  response.cookies.set(
    GOOGLE_OAUTH_STATE_COOKIE,
    nonce,
    oauthStateCookieOptions(),
  );
  return response;
}
