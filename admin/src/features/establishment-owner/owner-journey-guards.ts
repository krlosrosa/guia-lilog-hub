export type OwnerJourneyContext = {
  profileComplete: boolean;
  establishmentsTotal: number;
};

export function isOwnerEstablishmentsPath(pathname: string): boolean {
  return (
    pathname === '/estabelecimentos' ||
    pathname.startsWith('/estabelecimentos/')
  );
}

export function resolveOwnerJourneyRedirectForPath(
  pathname: string,
  context: OwnerJourneyContext,
): string | null {
  if (isOwnerEstablishmentsPath(pathname) && !context.profileComplete) {
    return '/completar-perfil';
  }

  if (
    pathname === '/completar-perfil' ||
    pathname.startsWith('/completar-perfil/')
  ) {
    if (context.profileComplete) {
      return context.establishmentsTotal === 0
        ? '/onboarding'
        : '/estabelecimentos';
    }
    return null;
  }

  if (pathname === '/onboarding' || pathname.startsWith('/onboarding/')) {
    if (!context.profileComplete) {
      return '/completar-perfil';
    }
    if (context.establishmentsTotal > 0) {
      return '/estabelecimentos';
    }
    return null;
  }

  return null;
}
