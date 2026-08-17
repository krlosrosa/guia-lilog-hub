vi.mock('server-only', () => ({}));

const { mockAssertFranchisee, mockApiGet, mockApiMutateJson, mockGetFranchiseeMe } =
  vi.hoisted(() => ({
    mockAssertFranchisee: vi.fn(),
    mockApiGet: vi.fn(),
    mockApiMutateJson: vi.fn(),
    mockGetFranchiseeMe: vi.fn(),
  }));

vi.mock('~/lib/assert-role', () => ({
  assertFranchisee: mockAssertFranchisee,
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

vi.mock('~/actions/franchisees.actions', () => ({
  getFranchiseeMe: mockGetFranchiseeMe,
}));

describe('franchisee-billing.actions', () => {
  let listFranchiseeCommissions: typeof import('~/actions/franchisee-billing.actions').listFranchiseeCommissions;
  let getFranchiseeCommissionsSummary: typeof import('~/actions/franchisee-billing.actions').getFranchiseeCommissionsSummary;
  let listFranchiseeClients: typeof import('~/actions/franchisee-billing.actions').listFranchiseeClients;
  let linkFranchiseeWallet: typeof import('~/actions/franchisee-billing.actions').linkFranchiseeWallet;
  let prefetchFranchiseeCommissionsPage: typeof import('~/actions/franchisee-billing.actions').prefetchFranchiseeCommissionsPage;

  beforeAll(async () => {
    const mod = await import('~/actions/franchisee-billing.actions');
    listFranchiseeCommissions = mod.listFranchiseeCommissions;
    getFranchiseeCommissionsSummary = mod.getFranchiseeCommissionsSummary;
    listFranchiseeClients = mod.listFranchiseeClients;
    linkFranchiseeWallet = mod.linkFranchiseeWallet;
    prefetchFranchiseeCommissionsPage = mod.prefetchFranchiseeCommissionsPage;
  });

  beforeEach(() => {
    mockAssertFranchisee.mockResolvedValue({
      sub: 'franchisee-user',
      email: 'franqueado@example.com',
      role: 'FRANCHISEE',
    });
    mockApiGet.mockReset();
    mockApiMutateJson.mockReset();
    mockGetFranchiseeMe.mockReset();
  });

  it('listFranchiseeCommissions calls commissions endpoint with filters', async () => {
    mockApiGet.mockResolvedValue({
      data: [],
      meta: { total: 0, page: 1, limit: 20, totalPages: 0 },
    });

    await listFranchiseeCommissions({
      page: 2,
      limit: 20,
      dateFrom: '2026-08-01',
      dateTo: '2026-08-31',
      establishmentId: 'est-1',
      billingType: 'PIX',
    });

    expect(mockApiGet).toHaveBeenCalledWith(
      '/v1/franchisee/commissions?page=2&limit=20&dateFrom=2026-08-01&dateTo=2026-08-31&establishmentId=est-1&billingType=PIX',
    );
  });

  it('getFranchiseeCommissionsSummary calls summary endpoint', async () => {
    mockApiGet.mockResolvedValue({
      commissionedRevenue: 100,
      receivedRevenue: 80,
      confirmedRevenue: 20,
      payingClientsCount: 3,
    });

    const summary = await getFranchiseeCommissionsSummary({
      dateFrom: '2026-08-01',
      dateTo: '2026-08-31',
    });

    expect(mockApiGet).toHaveBeenCalledWith(
      '/v1/franchisee/commissions/summary?dateFrom=2026-08-01&dateTo=2026-08-31',
    );
    expect(summary.payingClientsCount).toBe(3);
  });

  it('listFranchiseeClients calls clients endpoint', async () => {
    mockApiGet.mockResolvedValue({
      data: [],
      meta: { total: 0, page: 1, limit: 20, totalPages: 0 },
    });

    await listFranchiseeClients({ page: 1, limit: 20 });

    expect(mockApiGet).toHaveBeenCalledWith('/v1/franchisee/clients?page=1&limit=20');
  });

  it('linkFranchiseeWallet updates wallet via PUT', async () => {
    const wallet = {
      walletId: 'a1b2c3d4-e5f6-4789-a012-3456789abcde',
      commissionRate: 20,
    };
    mockApiMutateJson.mockResolvedValue({ ok: true, data: wallet, status: 200 });

    const result = await linkFranchiseeWallet(
      'a1b2c3d4-e5f6-4789-a012-3456789abcde',
    );

    expect(mockApiMutateJson).toHaveBeenCalledWith(
      '/v1/franchisee/wallet',
      'PUT',
      { walletId: 'a1b2c3d4-e5f6-4789-a012-3456789abcde' },
    );
    expect(result).toEqual({ ok: true, data: wallet });
  });

  it('linkFranchiseeWallet returns duplicate wallet error on 409', async () => {
    mockApiMutateJson.mockResolvedValue({
      ok: false,
      status: 409,
      payload: { reason: 'FRANCHISEE_WALLET_DUPLICATE' },
    });

    const result = await linkFranchiseeWallet(
      'a1b2c3d4-e5f6-4789-a012-3456789abcde',
    );

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.message).toBe(
        'Esta carteira Asaas já está vinculada a outro franqueado.',
      );
      expect(result.error.reason).toBe('FRANCHISEE_WALLET_DUPLICATE');
      expect(result.error.statusCode).toBe(409);
    }
  });

  it('linkFranchiseeWallet returns generic error on mutation failure', async () => {
    mockApiMutateJson.mockResolvedValue({
      ok: false,
      status: 400,
      payload: { reason: 'INVALID_WALLET' },
    });

    const result = await linkFranchiseeWallet(
      'invalid-wallet-id',
    );

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.message).toBe(
        'Não foi possível atualizar a carteira Asaas. Verifique o identificador e tente novamente.',
      );
      expect(result.error.reason).toBe('INVALID_WALLET');
      expect(result.error.statusCode).toBe(400);
    }
  });

  it('prefetchFranchiseeCommissionsPage merges profile and wallet', async () => {
    mockGetFranchiseeMe.mockResolvedValue({
      name: 'Ana Paula',
      email: 'ana@example.com',
      commissionRate: 20,
      cities: [{ cityId: 'c1', name: 'Bauru', stateCode: 'SP', slug: 'bauru-sp', isActive: true }],
    });
    mockApiGet.mockResolvedValue({
      walletId: null,
      commissionRate: 20,
    });

    const pageData = await prefetchFranchiseeCommissionsPage();

    expect(pageData.commissionRate).toBe(20);
    expect(pageData.cityLabels).toEqual(['Bauru/SP']);
    expect(pageData.wallet.walletId).toBeNull();
  });
});
