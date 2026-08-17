vi.mock('server-only', () => ({}));

const {
  mockAssertEstablishmentOwner,
  mockApiGet,
  mockApiMutateJson,
  mockListEstablishments,
} = vi.hoisted(() => ({
  mockAssertEstablishmentOwner: vi.fn(),
  mockApiGet: vi.fn(),
  mockApiMutateJson: vi.fn(),
  mockListEstablishments: vi.fn(),
}));

vi.mock('~/lib/assert-role', () => ({
  assertEstablishmentOwner: mockAssertEstablishmentOwner,
}));

vi.mock('~/lib/api-client', async () => {
  const actual = await vi.importActual<typeof import('~/lib/api-client')>(
    '~/lib/api-client',
  );
  return {
    ...actual,
    apiClient: { get: mockApiGet },
    apiMutateJson: mockApiMutateJson,
  };
});

vi.mock('next/cache', () => ({
  revalidatePath: vi.fn(),
}));

vi.mock('~/actions/establishments.actions', () => ({
  listEstablishments: mockListEstablishments,
}));

describe('owner-billing.actions', () => {
  let getEstablishmentBillingOverview: typeof import('~/actions/owner-billing.actions').getEstablishmentBillingOverview;
  let prefetchOwnerSubscriptions: typeof import('~/actions/owner-billing.actions').prefetchOwnerSubscriptions;
  let listOwnerCatalogItems: typeof import('~/actions/owner-billing.actions').listOwnerCatalogItems;
  let createAddonHostedCheckout: typeof import('~/actions/owner-billing.actions').createAddonHostedCheckout;
  let cancelEstablishmentSubscription: typeof import('~/actions/owner-billing.actions').cancelEstablishmentSubscription;

  beforeAll(async () => {
    const mod = await import('~/actions/owner-billing.actions');
    getEstablishmentBillingOverview = mod.getEstablishmentBillingOverview;
    prefetchOwnerSubscriptions = mod.prefetchOwnerSubscriptions;
    listOwnerCatalogItems = mod.listOwnerCatalogItems;
    createAddonHostedCheckout = mod.createAddonHostedCheckout;
    cancelEstablishmentSubscription = mod.cancelEstablishmentSubscription;
  });

  beforeEach(() => {
    mockAssertEstablishmentOwner.mockResolvedValue({
      sub: 'owner-user',
      email: 'owner@example.com',
      role: 'ESTABLISHMENT_OWNER',
    });
    mockApiGet.mockReset();
    mockApiMutateJson.mockReset();
    mockListEstablishments.mockReset();
  });

  it('getEstablishmentBillingOverview fetches overview for establishment', async () => {
    mockApiGet.mockResolvedValue({
      overview: {
        establishmentId: 'est-1',
        status: 'TRIAL',
        trialDaysRemaining: 10,
        paidUntil: null,
        nextDueDate: null,
        graceEndsAt: null,
        isVitrineEligible: true,
        paymentMethod: {
          billingType: null,
          cardBrand: null,
          cardLast4: null,
        },
        activeModules: [],
        servicePurchases: [],
      },
    });

    const overview = await getEstablishmentBillingOverview('est-1');

    expect(mockApiGet).toHaveBeenCalledWith(
      '/v1/billing/establishments/est-1/overview',
    );
    expect(overview.status).toBe('TRIAL');
    expect(overview.trialDaysRemaining).toBe(10);
  });

  it('prefetchOwnerSubscriptions merges establishments with overviews', async () => {
    mockListEstablishments.mockResolvedValue({
      data: [
        {
          id: 'est-1',
          name: 'Loja A',
          category: 'RESTAURANT',
          addressSummary: 'Rua 1',
          isComplete: true,
          isActive: true,
          resumeGroupHint: null,
        },
      ],
      meta: { total: 1, page: 1, limit: 100, totalPages: 1 },
    });

    mockApiGet.mockResolvedValue({
      overview: {
        establishmentId: 'est-1',
        status: 'ACTIVE',
        trialDaysRemaining: null,
        paidUntil: null,
        nextDueDate: '2026-09-01T00:00:00.000Z',
        graceEndsAt: null,
        isVitrineEligible: true,
        paymentMethod: {
          billingType: 'CREDIT_CARD',
          cardBrand: 'Visa',
          cardLast4: '1234',
        },
        activeModules: [],
        servicePurchases: [],
      },
    });

    const cards = await prefetchOwnerSubscriptions();

    expect(cards).toHaveLength(1);
    expect(cards[0]?.establishmentName).toBe('Loja A');
    expect(cards[0]?.overview.status).toBe('ACTIVE');
  });

  it('listOwnerCatalogItems fetches active catalog entries', async () => {
    mockApiGet.mockResolvedValue({
      data: [
        {
          id: 'mod-1',
          type: 'MODULE',
          name: 'Destaque',
          description: null,
          price: 39,
          isActive: true,
          isContractable: true,
          createdAt: '2026-01-01T00:00:00.000Z',
          updatedAt: '2026-01-01T00:00:00.000Z',
        },
      ],
      meta: { total: 1, page: 1, limit: 100, totalPages: 1 },
    });

    const result = await listOwnerCatalogItems();

    expect(mockApiGet).toHaveBeenCalledWith(
      '/v1/billing/catalog?isActive=true&limit=100',
    );
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.data).toHaveLength(1);
    }
  });

  it('createAddonHostedCheckout posts checkout session for catalog items', async () => {
    mockApiMutateJson.mockResolvedValue({
      ok: true,
      data: {
        sessionId: 'sess-mod-1',
        checkoutUrl: 'https://sandbox.asaas.com/checkout/show/mod-1',
        expiresAt: '2026-08-15T00:00:00.000Z',
      },
    });

    const result = await createAddonHostedCheckout({
      establishmentId: 'est-1',
      intent: 'MODULE',
      catalogItemId: 'mod-1',
    });

    expect(mockApiMutateJson).toHaveBeenCalledWith(
      '/v1/billing/establishments/est-1/checkout-sessions',
      'POST',
      {
        intent: 'MODULE',
        catalogItemId: 'mod-1',
      },
    );
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.checkoutUrl).toContain('sandbox.asaas.com');
    }
  });

  it('cancelEstablishmentSubscription sends DELETE with optional reason', async () => {
    mockApiMutateJson.mockResolvedValue({
      ok: true,
      data: {
        result: {
          subscription: {
            id: 'sub-base-1',
            status: 'CANCELED',
            paidUntil: '2026-09-14',
          },
          canceledModuleSubscriptionIds: [],
        },
      },
    });

    const result = await cancelEstablishmentSubscription({
      subscriptionId: 'sub-base-1',
      reason: 'Preço acima do esperado',
      notes: 'Valor alto.',
    });

    expect(mockApiMutateJson).toHaveBeenCalledWith(
      '/v1/billing/subscriptions/sub-base-1',
      'DELETE',
      {
        reason: 'Preço acima do esperado',
        notes: 'Valor alto.',
      },
    );
    expect(result.ok).toBe(true);
  });
});
