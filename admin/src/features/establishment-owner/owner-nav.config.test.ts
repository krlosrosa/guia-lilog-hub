import { OWNER_NAV_ITEMS } from '~/features/establishment-owner/owner-nav.config';

describe('OWNER_NAV_ITEMS', () => {
  const establishmentsItem = OWNER_NAV_ITEMS.find(
    (item) => item.id === 'establishments',
  );

  it('includes Meus estabelecimentos', () => {
    expect(establishmentsItem?.label).toBe('Meus estabelecimentos');
    expect(establishmentsItem?.href).toBe('/estabelecimentos');
  });

  it('marks establishments routes as active', () => {
    expect(establishmentsItem?.isActive('/estabelecimentos')).toBe(true);
    expect(
      establishmentsItem?.isActive('/estabelecimentos/abc-123'),
    ).toBe(true);
    expect(establishmentsItem?.isActive('/estabelecimentos/novo')).toBe(true);
    expect(establishmentsItem?.isActive('/completar-perfil')).toBe(false);
    expect(establishmentsItem?.isActive('/onboarding')).toBe(false);
    expect(establishmentsItem?.isActive('/assinaturas')).toBe(false);
  });

  it('includes Assinaturas navigation item', () => {
    const subscriptionsItem = OWNER_NAV_ITEMS.find(
      (item) => item.id === 'subscriptions',
    );

    expect(subscriptionsItem?.label).toBe('Assinaturas');
    expect(subscriptionsItem?.href).toBe('/assinaturas');
    expect(subscriptionsItem?.isActive('/assinaturas')).toBe(true);
    expect(subscriptionsItem?.isActive('/assinaturas/contratar')).toBe(true);
    expect(subscriptionsItem?.isActive('/estabelecimentos')).toBe(false);
  });

  it('includes Faturas navigation item', () => {
    const invoicesItem = OWNER_NAV_ITEMS.find((item) => item.id === 'invoices');

    expect(invoicesItem?.label).toBe('Faturas');
    expect(invoicesItem?.href).toBe('/faturas');
    expect(invoicesItem?.isActive('/faturas')).toBe(true);
    expect(invoicesItem?.isActive('/assinaturas')).toBe(false);
  });

  it('includes Avaliações navigation item', () => {
    const reviewsItem = OWNER_NAV_ITEMS.find((item) => item.id === 'reviews');

    expect(reviewsItem?.label).toBe('Avaliações');
    expect(reviewsItem?.href).toBe('/avaliacoes');
    expect(reviewsItem?.isActive('/avaliacoes')).toBe(true);
    expect(reviewsItem?.isActive('/faturas')).toBe(false);
  });
});
