import { Establishment } from '~/modules/establishments/domain/establishment.entity';

describe('Establishment', () => {
  const ownerId = '11111111-1111-1111-1111-111111111111';
  const cityId = '22222222-2222-2222-2222-222222222222';

  it('creates a new establishment incomplete with generated slug', () => {
    const establishment = Establishment.createNew({
      ownerId,
      cityId,
      name: 'Padaria Central',
      slug: 'padaria-central',
    });

    expect(establishment.ownerId).toBe(ownerId);
    expect(establishment.cityId).toBe(cityId);
    expect(establishment.name).toBe('Padaria Central');
    expect(establishment.slug.toString()).toBe('padaria-central');
    expect(establishment.isComplete).toBe(false);
    expect(establishment.isActive).toBe(true);
  });

  it('recalculates completeness after incremental profile and contact updates', () => {
    const establishment = Establishment.createNew({
      ownerId,
      cityId,
      name: 'Padaria Central',
      slug: 'padaria-central',
    });

    establishment.applyClassification({
      leafCategoryId: '33333333-3333-4333-8333-333333333333',
      categoryId: '33333333-3333-4333-8333-333333333333',
      subcategoryId: null,
      categoryName: 'Restaurante',
      subcategoryName: null,
      categorySource: 'OWNER',
    });
    establishment.updateProfile({
      address: {
        cep: '17015-010',
        street: 'Av. Nações Unidas',
        number: '100',
        neighborhood: 'Centro',
      },
    });

    expect(establishment.isComplete).toBe(false);

    establishment.updateContact({ phone: '(14) 99999-8888' });

    expect(establishment.isComplete).toBe(true);
    expect(establishment.phone?.toString()).toBe('14999998888');
    expect(establishment.addressSummary()).toBe(
      'Av. Nações Unidas, 100 — Centro',
    );
  });

  it('stores and validates business hours JSON', () => {
    const establishment = Establishment.createNew({
      ownerId,
      cityId,
      name: 'Padaria Central',
      slug: 'padaria-central',
    });

    establishment.updateBusinessHours({
      monday: { closed: true },
      tuesday: {
        intervals: [{ open: '08:00', close: '18:00' }],
      },
    });

    expect(establishment.businessHours?.toPlain()).toEqual({
      monday: { closed: true },
      tuesday: {
        intervals: [{ open: '08:00', close: '18:00' }],
      },
    });
  });

  it('maps entity state to dto', () => {
    const establishment = Establishment.createNew({
      ownerId,
      cityId,
      name: 'Padaria Central',
      slug: 'padaria-central',
    });

    const dto = establishment.toDto();

    expect(dto).toMatchObject({
      id: establishment.id,
      ownerId,
      cityId,
      name: 'Padaria Central',
      slug: 'padaria-central',
      isComplete: false,
      isActive: true,
      category: null,
      phone: null,
      businessHours: null,
      lat: null,
      lng: null,
      addressCity: null,
      addressState: null,
    });
  });

  it('maps coordinates and display fields to dto when present', () => {
    const establishment = new Establishment({
      id: '66666666-6666-6666-6666-666666666666',
      ownerId,
      cityId,
      name: 'Padaria Central',
      slug: 'padaria-central',
      cep: '17015010',
      street: 'Av. Nações Unidas',
      number: '100',
      neighborhood: 'Centro',
      lat: -23.55052,
      lng: -46.633308,
      addressCity: 'São Paulo',
      addressState: 'SP',
    });

    expect(establishment.toDto()).toMatchObject({
      lat: -23.55052,
      lng: -46.633308,
      addressCity: 'São Paulo',
      addressState: 'SP',
    });
  });

  it('rejects invalid slug on identity update', () => {
    const establishment = Establishment.createNew({
      ownerId,
      cityId,
      name: 'Padaria Central',
      slug: 'padaria-central',
    });

    expect(() =>
      establishment.updateIdentity({ slug: 'Invalid Slug' }),
    ).toThrow();
  });

  it('updates billing eligibility fields without changing manual active flag', () => {
    const establishment = Establishment.createNew({
      ownerId,
      cityId,
      name: 'Padaria Central',
      slug: 'padaria-central',
    });

    establishment.setActive(false);
    const eligibleUntil = new Date('2026-03-01T23:59:59.999Z');

    establishment.applyBillingEligibility({
      status: 'GRACE',
      eligible: true,
      eligibleUntil,
      source: 'WEBHOOK',
    });

    expect(establishment.billingStatus).toBe('GRACE');
    expect(establishment.billingEligible).toBe(true);
    expect(establishment.billingEligibleUntil).toEqual(eligibleUntil);
    expect(establishment.billingStatusSource).toBe('WEBHOOK');
    expect(establishment.billingStatusUpdatedAt).toBeInstanceOf(Date);
    expect(establishment.isActive).toBe(false);
  });
});
