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

vi.mock('next/navigation', () => ({
  redirect: vi.fn(),
  notFound: vi.fn(),
  unstable_rethrow: vi.fn(),
}));

describe('cities.actions', () => {
  let createCity: typeof import('~/actions/cities.actions').createCity;
  let toggleCityStatus: typeof import('~/actions/cities.actions').toggleCityStatus;

  beforeAll(async () => {
    const mod = await import('~/actions/cities.actions');
    createCity = mod.createCity;
    toggleCityStatus = mod.toggleCityStatus;
  });

  beforeEach(() => {
    mockAssertSuperAdmin.mockResolvedValue({
      sub: '1',
      email: 'a@b.com',
      role: 'SUPER_ADMIN',
    });
    mockApiMutateJson.mockReset();
  });

  it('toggleCityStatus returns updated city', async () => {
    mockApiMutateJson.mockResolvedValue({
      ok: true,
      status: 200,
      data: {
        city: {
          id: 'c1',
          name: 'Test',
          stateCode: 'SP',
          slug: 'test-sp',
          hostname: null,
          country: 'Brasil',
          isActive: false,
          createdAt: '',
          updatedAt: '',
        },
      },
    });

    const result = await toggleCityStatus('c1', false);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.isActive).toBe(false);
    }
  });

  it('createCity maps duplicate name+UF to action failure', async () => {
    mockApiMutateJson.mockResolvedValue({
      ok: false,
      status: 409,
      payload: { reason: 'CITY_DUPLICATE' },
    });

    const result = await createCity({
      name: 'X',
      stateCode: 'SP',
      slug: 'x-sp',
      hostname: null,
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.reason).toBe('CITY_DUPLICATE');
    }
  });

  it('createCity maps duplicate slug to action failure', async () => {
    mockApiMutateJson.mockResolvedValue({
      ok: false,
      status: 409,
      payload: { reason: 'CITY_SLUG_DUPLICATE' },
    });

    const result = await createCity({
      name: 'X',
      stateCode: 'SP',
      slug: 'x-sp',
      hostname: null,
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.reason).toBe('CITY_SLUG_DUPLICATE');
    }
  });

  it('createCity maps duplicate hostname to action failure', async () => {
    mockApiMutateJson.mockResolvedValue({
      ok: false,
      status: 409,
      payload: { reason: 'CITY_HOSTNAME_DUPLICATE' },
    });

    const result = await createCity({
      name: 'X',
      stateCode: 'SP',
      slug: 'x-sp',
      hostname: 'x.example.com',
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.reason).toBe('CITY_HOSTNAME_DUPLICATE');
    }
  });
});
