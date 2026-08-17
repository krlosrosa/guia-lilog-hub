vi.mock('server-only', () => ({}));

const mocks = vi.hoisted(() => ({
  mockAssertEstablishmentOwner: vi.fn(),
  mockGetOverview: vi.fn(),
  mockGetOwner: vi.fn(),
  mockListEstablishments: vi.fn(),
  mockGetCityContext: vi.fn(),
  mockApiClientGet: vi.fn(),
  mockApiMutateJson: vi.fn(),
  mockApiRaw: vi.fn(),
}));

vi.mock('~/lib/assert-role', () => ({
  assertEstablishmentOwner: mocks.mockAssertEstablishmentOwner,
}));

vi.mock('~/actions/owner-billing.actions', () => ({
  getEstablishmentBillingOverview: (...args: unknown[]) =>
    mocks.mockGetOverview(...args),
}));

vi.mock('~/actions/establishment-owner.actions', () => ({
  getEstablishmentOwnerMe: (...args: unknown[]) => mocks.mockGetOwner(...args),
}));

vi.mock('~/actions/establishments.actions', () => ({
  listEstablishments: (...args: unknown[]) => mocks.mockListEstablishments(...args),
}));

vi.mock('~/lib/city-context', () => ({
  getResolvedCityContextId: (...args: unknown[]) =>
    mocks.mockGetCityContext(...args),
}));

vi.mock('~/lib/api-client', () => ({
  apiClient: {
    get: (...args: unknown[]) => mocks.mockApiClientGet(...args),
  },
  apiMutateJson: (...args: unknown[]) => mocks.mockApiMutateJson(...args),
  apiRaw: (...args: unknown[]) => mocks.mockApiRaw(...args),
  readApiErrorPayload: vi.fn(async (response: Response) => response.json()),
  BackendFetchError: class BackendFetchError extends Error {
    readonly reason = 'BACKEND_UNAVAILABLE';
  },
}));

vi.mock('next/cache', () => ({
  revalidatePath: vi.fn(),
}));

import {
  createHostedCheckout,
  getCheckoutSessionStatus,
  prefetchCheckoutPage,
} from '~/actions/checkout.actions';

describe('checkout.actions', () => {
  beforeEach(() => {
    mocks.mockAssertEstablishmentOwner.mockResolvedValue(undefined);
    mocks.mockGetCityContext.mockResolvedValue('city-1');
  });

  it('prefetchCheckoutPage returns checkout data when quote is available', async () => {
    mocks.mockGetOverview.mockResolvedValue({
      establishmentId: 'est-1',
      status: 'TRIAL',
      trialDaysRemaining: 5,
      paidUntil: null,
      nextDueDate: null,
      graceEndsAt: null,
      isVitrineEligible: true,
      paymentMethod: { billingType: null, cardBrand: null, cardLast4: null },
      activeModules: [],
      servicePurchases: [],
    });
    mocks.mockGetOwner.mockResolvedValue({
      name: 'Carlos',
      email: 'carlos@example.com',
      phone: '14999990000',
      profileComplete: true,
    });
    mocks.mockListEstablishments.mockResolvedValue({
      data: [
        {
          id: 'est-1',
          name: 'Restaurante',
          addressSummary: null,
          category: 'RESTAURANT',
          isComplete: true,
          isActive: true,
          resumeGroupHint: null,
        },
      ],
    });
    mocks.mockApiClientGet.mockImplementation(async (path: string) => {
      if (path.includes('checkout-preview')) {
        return {
          quote: {
            monthlyPrice: 99,
            nextCycleDate: '2026-09-13T00:00:00.000Z',
            split: null,
          },
        };
      }
      throw new Error('not found');
    });

    const data = await prefetchCheckoutPage('est-1', {
      cityName: 'Bauru',
      stateCode: 'SP',
    });

    expect(data?.quote.monthlyPrice).toBe(99);
    expect(data?.establishment.id).toBe('est-1');
  });

  it('createHostedCheckout returns session when backend succeeds and URL is allowlisted', async () => {
    mocks.mockGetOverview.mockResolvedValue({
      establishmentId: 'est-1',
      status: 'TRIAL',
      trialDaysRemaining: 5,
      paidUntil: null,
      nextDueDate: null,
      graceEndsAt: null,
      isVitrineEligible: true,
      paymentMethod: { billingType: null, cardBrand: null, cardLast4: null },
      activeModules: [],
      servicePurchases: [],
    });
    mocks.mockApiMutateJson.mockResolvedValue({
      ok: true,
      status: 201,
      data: {
        sessionId: 'sess-1',
        checkoutUrl: 'https://sandbox.asaas.com/checkout/show/abc',
        expiresAt: '2026-08-15T00:00:00.000Z',
      },
    });

    const result = await createHostedCheckout({ establishmentId: 'est-1' });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.sessionId).toBe('sess-1');
      expect(result.data.checkoutUrl).toContain('sandbox.asaas.com');
    }
    expect(mocks.mockApiMutateJson).toHaveBeenCalledWith(
      '/v1/billing/establishments/est-1/checkout-sessions',
      'POST',
      { intent: 'BASE_SUBSCRIPTION' },
    );
  });

  it('createHostedCheckout blocks non-allowlisted redirect URLs', async () => {
    mocks.mockGetOverview.mockResolvedValue({
      establishmentId: 'est-1',
      status: 'TRIAL',
      trialDaysRemaining: 5,
      paidUntil: null,
      nextDueDate: null,
      graceEndsAt: null,
      isVitrineEligible: true,
      paymentMethod: { billingType: null, cardBrand: null, cardLast4: null },
      activeModules: [],
      servicePurchases: [],
    });
    mocks.mockApiMutateJson.mockResolvedValue({
      ok: true,
      status: 201,
      data: {
        sessionId: 'sess-1',
        checkoutUrl: 'https://evil-asaas.com/phish',
        expiresAt: '2026-08-15T00:00:00.000Z',
      },
    });

    const result = await createHostedCheckout({ establishmentId: 'est-1' });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.reason).toBe('INVALID_CHECKOUT_REDIRECT_URL');
      expect(result.error.message).toMatch(/segurança/i);
    }
  });

  it('createHostedCheckout maps backend failure reason codes', async () => {
    mocks.mockGetOverview.mockResolvedValue({
      establishmentId: 'est-1',
      status: 'TRIAL',
      trialDaysRemaining: 5,
      paidUntil: null,
      nextDueDate: null,
      graceEndsAt: null,
      isVitrineEligible: true,
      paymentMethod: { billingType: null, cardBrand: null, cardLast4: null },
      activeModules: [],
      servicePurchases: [],
    });
    mocks.mockApiMutateJson.mockResolvedValue({
      ok: false,
      status: 409,
      payload: { reason: 'CHECKOUT_SESSION_ALREADY_OPEN' },
    });

    const result = await createHostedCheckout({ establishmentId: 'est-1' });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.reason).toBe('CHECKOUT_SESSION_ALREADY_OPEN');
      expect(result.error.message).toMatch(/pagamento em andamento/i);
    }
  });

  it('getCheckoutSessionStatus returns session status for owner', async () => {
    mocks.mockApiRaw.mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        sessionId: 'sess-1',
        intent: 'BASE_SUBSCRIPTION',
        status: 'PAID',
        checkoutUrl: null,
        expiresAt: '2026-08-15T00:00:00.000Z',
        billingType: null,
        subscriptionId: null,
      }),
    });

    const result = await getCheckoutSessionStatus({ sessionId: 'sess-1' });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.status).toBe('PAID');
    }
    expect(mocks.mockApiRaw).toHaveBeenCalledWith(
      '/v1/billing/checkout-sessions/sess-1',
      { method: 'GET' },
    );
  });

  it('getCheckoutSessionStatus maps 404 to not found reason', async () => {
    mocks.mockApiRaw.mockResolvedValue({
      ok: false,
      status: 404,
      json: async () => ({ reason: 'CHECKOUT_SESSION_NOT_FOUND' }),
    });

    const result = await getCheckoutSessionStatus({ sessionId: 'sess-x' });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.reason).toBe('CHECKOUT_SESSION_NOT_FOUND');
      expect(result.error.statusCode).toBe(404);
    }
  });
});
