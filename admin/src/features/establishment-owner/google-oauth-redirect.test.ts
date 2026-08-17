import {
  buildOwnerLoginErrorPath,
  ESTABLISHMENT_OWNER_EMAIL_ROLE_CONFLICT_REASON,
  resolveOwnerPostLoginRedirect,
} from '~/features/establishment-owner/google-oauth-redirect';
import {
  mapGoogleLoginFailureToPath,
  MOCK_GOOGLE_CODE,
  MOCK_GOOGLE_ID_TOKEN,
} from '~/features/establishment-owner/google-oauth.server';

describe('resolveOwnerPostLoginRedirect', () => {
  it('redirects to completar-perfil when profile is incomplete', () => {
    expect(
      resolveOwnerPostLoginRedirect(
        { profileComplete: false },
        { total: 3 },
      ),
    ).toBe('/completar-perfil');
  });

  it('redirects to onboarding when profile is complete but no establishments', () => {
    expect(
      resolveOwnerPostLoginRedirect(
        { profileComplete: true },
        { total: 0 },
      ),
    ).toBe('/onboarding');
  });

  it('redirects to listagem when profile is complete and establishments exist', () => {
    expect(
      resolveOwnerPostLoginRedirect(
        { profileComplete: true },
        { total: 2 },
      ),
    ).toBe('/estabelecimentos');
  });
});

describe('buildOwnerLoginErrorPath', () => {
  it('includes email query param when provided', () => {
    expect(buildOwnerLoginErrorPath('ana@guia.com.br')).toBe(
      '/entrar/erro?reason=role_conflict&email=ana%40guia.com.br',
    );
  });
});

describe('mapGoogleLoginFailureToPath', () => {
  it('maps role conflict to erro page', () => {
    expect(
      mapGoogleLoginFailureToPath(
        ESTABLISHMENT_OWNER_EMAIL_ROLE_CONFLICT_REASON,
        409,
        'ana@guia.com.br',
      ),
    ).toBe('/entrar/erro?reason=role_conflict&email=ana%40guia.com.br');
  });

  it('maps generic failures to entrar login error', () => {
    expect(mapGoogleLoginFailureToPath('INVALID_CREDENTIALS', 401)).toBe(
      '/entrar?error=login',
    );
  });
});

describe('mock google constants', () => {
  it('uses stable mock code and id token for E2E', () => {
    expect(MOCK_GOOGLE_CODE).toBe('mock-google-code');
    expect(MOCK_GOOGLE_ID_TOKEN).toBe('fixture-id-token');
  });
});
