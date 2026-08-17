vi.mock('server-only', () => ({}));

const { mockAssertSuperAdmin, mockApiMutateJson, mockApiGet } = vi.hoisted(
  () => ({
    mockAssertSuperAdmin: vi.fn(),
    mockApiMutateJson: vi.fn(),
    mockApiGet: vi.fn(),
  }),
);

vi.mock('~/lib/assert-role', () => ({
  assertSuperAdmin: mockAssertSuperAdmin,
}));

vi.mock('~/lib/api-client', () => ({
  apiClient: {
    get: mockApiGet,
  },
  apiMutateJson: mockApiMutateJson,
}));

vi.mock('next/cache', () => ({
  revalidatePath: vi.fn().mockResolvedValue(undefined),
}));

describe('franchisees.actions', () => {
  let listFranchisees: typeof import('~/actions/franchisees.actions').listFranchisees;
  let toggleFranchiseeStatus: typeof import('~/actions/franchisees.actions').toggleFranchiseeStatus;
  let createFranchisee: typeof import('~/actions/franchisees.actions').createFranchisee;

  beforeAll(async () => {
    const mod = await import('~/actions/franchisees.actions');
    listFranchisees = mod.listFranchisees;
    toggleFranchiseeStatus = mod.toggleFranchiseeStatus;
    createFranchisee = mod.createFranchisee;
  });

  beforeEach(() => {
    mockAssertSuperAdmin.mockResolvedValue({
      sub: '1',
      email: 'a@b.com',
      role: 'SUPER_ADMIN',
    });
    mockApiMutateJson.mockReset();
    mockApiGet.mockReset();
  });

  it('listFranchisees calls API with query params', async () => {
    mockApiGet.mockResolvedValue({
      data: [],
      meta: { total: 0, page: 1, limit: 20, totalPages: 0 },
    });

    await listFranchisees({
      page: 2,
      limit: 10,
      search: 'Marcos',
      cityId: 'city-1',
      isActive: true,
    });

    expect(mockApiGet).toHaveBeenCalledWith(
      '/v1/franchisees?page=2&limit=10&search=Marcos&cityId=city-1&isActive=true',
    );
  });

  it('toggleFranchiseeStatus returns updated franchisee', async () => {
    mockApiMutateJson.mockResolvedValue({
      ok: true,
      status: 200,
      data: {
        franchisee: {
          id: 'f1',
          userId: 'u1',
          name: 'Marcos Silva',
          phone: '11987654321',
          commissionRate: 8.5,
          isActive: false,
          createdAt: '',
          updatedAt: '',
        },
      },
    });

    const result = await toggleFranchiseeStatus('f1', false);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.isActive).toBe(false);
    }
  });

  it('toggleFranchiseeStatus maps reactivation conflict to action failure', async () => {
    mockApiMutateJson.mockResolvedValue({
      ok: false,
      status: 409,
      payload: { reason: 'FRANCHISEE_REACTIVATION_CONFLICT' },
    });

    const result = await toggleFranchiseeStatus('f1', true);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.reason).toBe('FRANCHISEE_REACTIVATION_CONFLICT');
    }
  });

  it('toggleFranchiseeStatus maps not found to action failure', async () => {
    mockApiMutateJson.mockResolvedValue({
      ok: false,
      status: 404,
      payload: { reason: 'FRANCHISEE_NOT_FOUND' },
    });

    const result = await toggleFranchiseeStatus('missing', false);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.reason).toBe('FRANCHISEE_NOT_FOUND');
    }
  });

  it('createFranchisee returns franchisee and temporary password', async () => {
    mockApiMutateJson.mockResolvedValue({
      ok: true,
      status: 201,
      data: {
        franchisee: {
          id: 'f1',
          userId: 'u1',
          name: 'Marcos Silva',
          phone: '11987654321',
          commissionRate: 8.5,
          isActive: true,
          createdAt: '',
          updatedAt: '',
        },
        temporaryPassword: 'temp-pass-123',
      },
    });

    const result = await createFranchisee({
      name: 'Marcos Silva',
      email: 'marcos@example.com',
      phone: '11987654321',
      commissionRate: 8.5,
      cityId: 'city-1',
      cityLabel: 'Campinas — SP',
    });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.temporaryPassword).toBe('temp-pass-123');
      expect(result.data.email).toBe('marcos@example.com');
    }
  });

  it('createFranchisee maps duplicate email to action failure', async () => {
    mockApiMutateJson.mockResolvedValue({
      ok: false,
      status: 409,
      payload: { reason: 'FRANCHISEE_EMAIL_DUPLICATE' },
    });

    const result = await createFranchisee({
      name: 'Maria Santos',
      email: 'marcos@example.com',
      phone: '11987654321',
      commissionRate: 10,
      cityId: 'city-1',
      cityLabel: 'Campinas — SP',
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.reason).toBe('FRANCHISEE_EMAIL_DUPLICATE');
      expect(result.error.message).toContain('e-mail');
    }
  });

  it('createFranchisee maps occupied city to action failure with occupant name', async () => {
    mockApiMutateJson.mockResolvedValue({
      ok: false,
      status: 409,
      payload: { reason: 'FRANCHISEE_CITY_OCCUPIED' },
    });
    mockApiGet
      .mockResolvedValueOnce({
        data: [
          {
            id: 'city-1',
            name: 'Curitiba',
            stateCode: 'PR',
            slug: 'curitiba-pr',
            hostname: null,
            country: 'Brasil',
            isActive: true,
            createdAt: '',
            updatedAt: '',
          },
        ],
        meta: { total: 1, page: 1, limit: 100, totalPages: 1 },
      })
      .mockResolvedValueOnce({
        data: [
          {
            id: 'f-occupant',
            name: 'Juliana Costa',
            email: 'juliana@example.com',
            phone: '41999998888',
            commissionRate: 9,
            cityCount: 1,
            isActive: true,
          },
        ],
        meta: { total: 1, page: 1, limit: 1, totalPages: 1 },
      });

    const result = await createFranchisee({
      name: 'Pedro Costa',
      email: 'pedro@example.com',
      phone: '31987654321',
      commissionRate: 8,
      cityId: 'city-1',
      cityLabel: 'Curitiba — PR',
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.reason).toBe('FRANCHISEE_CITY_OCCUPIED');
      expect(result.error.message).toContain('Juliana Costa');
    }
  });
});
