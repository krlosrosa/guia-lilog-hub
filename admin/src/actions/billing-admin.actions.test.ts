vi.mock('server-only', () => ({}));

const { mockAssertSuperAdmin, mockApiGet, mockApiMutateJson, mockListFranchisees } =
  vi.hoisted(() => ({
    mockAssertSuperAdmin: vi.fn(),
    mockApiGet: vi.fn(),
    mockApiMutateJson: vi.fn(),
    mockListFranchisees: vi.fn(),
  }));

vi.mock('~/lib/assert-role', () => ({
  assertSuperAdmin: mockAssertSuperAdmin,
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

vi.mock('~/actions/franchisees.actions', () => ({
  listFranchisees: mockListFranchisees,
}));

vi.mock('next/cache', () => ({
  revalidatePath: vi.fn().mockResolvedValue(undefined),
}));

describe('billing-admin.actions', () => {
  let setCityPrice: typeof import('~/actions/billing-admin.actions').setCityPrice;
  let createCatalogItem: typeof import('~/actions/billing-admin.actions').createCatalogItem;
  let updateCatalogItem: typeof import('~/actions/billing-admin.actions').updateCatalogItem;

  beforeAll(async () => {
    const mod = await import('~/actions/billing-admin.actions');
    setCityPrice = mod.setCityPrice;
    createCatalogItem = mod.createCatalogItem;
    updateCatalogItem = mod.updateCatalogItem;
  });

  beforeEach(() => {
    mockAssertSuperAdmin.mockResolvedValue({
      sub: '1',
      email: 'admin@example.com',
      role: 'SUPER_ADMIN',
    });
    mockApiMutateJson.mockReset();
    mockApiGet.mockReset();
    mockListFranchisees.mockReset();
  });

  it('setCityPrice maps CITY_NOT_FOUND reason', async () => {
    mockApiMutateJson.mockResolvedValue({
      ok: false,
      status: 404,
      payload: { reason: 'CITY_NOT_FOUND' },
    });

    const result = await setCityPrice('missing-city', 99);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.reason).toBe('CITY_NOT_FOUND');
      expect(result.error.message).toContain('Cidade não encontrada');
    }
  });

  it('createCatalogItem returns created item', async () => {
    mockApiMutateJson.mockResolvedValue({
      ok: true,
      status: 201,
      data: {
        catalogItem: {
          id: 'cat-1',
          type: 'MODULE',
          name: 'Destaque',
          description: null,
          price: 39,
          isActive: true,
          isContractable: true,
          createdAt: '',
          updatedAt: '',
        },
      },
    });

    const result = await createCatalogItem({
      type: 'MODULE',
      name: 'Destaque',
      price: 39,
    });

    expect(result.ok).toBe(true);
  });

  it('updateCatalogItem maps CATALOG_ITEM_NOT_FOUND reason', async () => {
    mockApiMutateJson.mockResolvedValue({
      ok: false,
      status: 404,
      payload: { reason: 'CATALOG_ITEM_NOT_FOUND' },
    });

    const result = await updateCatalogItem('missing', { isActive: false });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.reason).toBe('CATALOG_ITEM_NOT_FOUND');
      expect(result.error.message).toContain('Item do catálogo não encontrado');
    }
  });
});
