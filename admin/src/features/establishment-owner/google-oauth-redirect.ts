export type OwnerPostLoginProfile = {
  profileComplete: boolean;
};

export type OwnerPostLoginEstablishments = {
  total: number;
};

export type OwnerPostLoginRoute =
  | '/completar-perfil'
  | '/onboarding'
  | '/estabelecimentos';

export function resolveOwnerPostLoginRedirect(
  profile: OwnerPostLoginProfile,
  establishments: OwnerPostLoginEstablishments,
): OwnerPostLoginRoute {
  if (!profile.profileComplete) {
    return '/completar-perfil';
  }
  if (establishments.total === 0) {
    return '/onboarding';
  }
  return '/estabelecimentos';
}

export const ESTABLISHMENT_OWNER_EMAIL_ROLE_CONFLICT_REASON =
  'ESTABLISHMENT_OWNER_EMAIL_ROLE_CONFLICT' as const;

export function buildOwnerLoginErrorPath(email?: string): string {
  const params = new URLSearchParams({ reason: 'role_conflict' });
  if (email) {
    params.set('email', email);
  }
  return `/entrar/erro?${params.toString()}`;
}
