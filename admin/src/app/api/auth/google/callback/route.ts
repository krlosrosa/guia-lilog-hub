import { cookies } from 'next/headers';
import { NextResponse, type NextRequest } from 'next/server';

import {
  buildAbsoluteRedirectUrl,
  exchangeGoogleCodeForIdToken,
  fetchOwnerPostLoginRoute,
  GOOGLE_OAUTH_STATE_COOKIE,
  mapGoogleLoginFailureToPath,
  postGoogleLoginToBackend,
  resolveRequestOrigin,
} from '~/features/establishment-owner/google-oauth.server';
import { decodeOAuthState } from '~/features/establishment-owner/oauth-state';
import { isValidCityContextId } from '~/lib/city-context';
import { resolveReturnOrigin } from '~/lib/city-origins';
import {
  setAccessTokenCookie,
  setCityContextCookie,
} from '~/lib/session-cookies';

async function oauthRedirectBase(
  returnOrigin: string | undefined,
  requestOrigin: string,
): Promise<string> {
  return resolveReturnOrigin(returnOrigin, requestOrigin);
}

export async function GET(request: NextRequest) {
  const cookieStore = await cookies();
  const code = request.nextUrl.searchParams.get('code');
  const stateParam = request.nextUrl.searchParams.get('state');
  const storedNonce = cookieStore.get(GOOGLE_OAUTH_STATE_COOKIE)?.value;
  const requestOrigin = resolveRequestOrigin(request);

  cookieStore.delete(GOOGLE_OAUTH_STATE_COOKIE);

  const decoded = stateParam ? decodeOAuthState(stateParam) : null;
  const returnOriginHint =
    decoded?.ok === true ? decoded.payload.returnOrigin : undefined;
  const redirectBase = await oauthRedirectBase(returnOriginHint, requestOrigin);

  if (!code || !stateParam || !storedNonce || !decoded?.ok) {
    return NextResponse.redirect(
      buildAbsoluteRedirectUrl(redirectBase, '/entrar?error=oauth'),
    );
  }

  const { nonce, cityId, returnOrigin } = decoded.payload;

  if (nonce !== storedNonce) {
    return NextResponse.redirect(
      buildAbsoluteRedirectUrl(redirectBase, '/entrar?error=oauth'),
    );
  }

  const cityRedirectBase = await oauthRedirectBase(returnOrigin, requestOrigin);

  if (!isValidCityContextId(cityId)) {
    return NextResponse.redirect(
      buildAbsoluteRedirectUrl(cityRedirectBase, '/selecionar-cidade'),
    );
  }

  const idToken = await exchangeGoogleCodeForIdToken(code);
  if (!idToken) {
    return NextResponse.redirect(
      buildAbsoluteRedirectUrl(cityRedirectBase, '/entrar?error=oauth'),
    );
  }

  const loginResult = await postGoogleLoginToBackend(idToken);
  if (!loginResult.ok) {
    const errorPath = mapGoogleLoginFailureToPath(
      loginResult.reason,
      loginResult.status,
      loginResult.email,
    );
    return NextResponse.redirect(
      buildAbsoluteRedirectUrl(cityRedirectBase, errorPath),
    );
  }

  setAccessTokenCookie(cookieStore, loginResult.accessToken);
  setCityContextCookie(cookieStore, cityId);

  const redirectPath = await fetchOwnerPostLoginRoute(
    loginResult.accessToken,
    cityId,
  );

  return NextResponse.redirect(
    buildAbsoluteRedirectUrl(cityRedirectBase, redirectPath),
  );
}
