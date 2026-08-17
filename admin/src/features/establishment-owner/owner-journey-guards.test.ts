import {
  isOwnerEstablishmentsPath,
  resolveOwnerJourneyRedirectForPath,
} from '~/features/establishment-owner/owner-journey-guards';

describe('isOwnerEstablishmentsPath', () => {
  it('matches list and nested establishment routes', () => {
    expect(isOwnerEstablishmentsPath('/estabelecimentos')).toBe(true);
    expect(isOwnerEstablishmentsPath('/estabelecimentos/novo')).toBe(true);
    expect(isOwnerEstablishmentsPath('/estabelecimentos/abc/editar')).toBe(true);
    expect(isOwnerEstablishmentsPath('/onboarding')).toBe(false);
  });
});

describe('resolveOwnerJourneyRedirectForPath', () => {
  it('blocks establishment routes when phone is missing', () => {
    expect(
      resolveOwnerJourneyRedirectForPath('/estabelecimentos', {
        profileComplete: false,
        establishmentsTotal: 0,
      }),
    ).toBe('/completar-perfil');

    expect(
      resolveOwnerJourneyRedirectForPath('/estabelecimentos/novo', {
        profileComplete: false,
        establishmentsTotal: 2,
      }),
    ).toBe('/completar-perfil');
  });

  it('redirects away from completar-perfil when profile is complete', () => {
    expect(
      resolveOwnerJourneyRedirectForPath('/completar-perfil', {
        profileComplete: true,
        establishmentsTotal: 0,
      }),
    ).toBe('/onboarding');

    expect(
      resolveOwnerJourneyRedirectForPath('/completar-perfil', {
        profileComplete: true,
        establishmentsTotal: 3,
      }),
    ).toBe('/estabelecimentos');
  });

  it('guards onboarding when profile is incomplete or list is non-empty', () => {
    expect(
      resolveOwnerJourneyRedirectForPath('/onboarding', {
        profileComplete: false,
        establishmentsTotal: 0,
      }),
    ).toBe('/completar-perfil');

    expect(
      resolveOwnerJourneyRedirectForPath('/onboarding', {
        profileComplete: true,
        establishmentsTotal: 2,
      }),
    ).toBe('/estabelecimentos');
  });

  it('allows onboarding when profile is complete and there are no establishments', () => {
    expect(
      resolveOwnerJourneyRedirectForPath('/onboarding', {
        profileComplete: true,
        establishmentsTotal: 0,
      }),
    ).toBeNull();
  });

  it('allows completar-perfil when profile is incomplete', () => {
    expect(
      resolveOwnerJourneyRedirectForPath('/completar-perfil', {
        profileComplete: false,
        establishmentsTotal: 5,
      }),
    ).toBeNull();
  });
});
