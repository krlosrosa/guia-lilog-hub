vi.mock('server-only', () => ({}));

const { mockAssertSuperAdmin, mockApiMutateJson } = vi.hoisted(() => ({
  mockAssertSuperAdmin: vi.fn(),
  mockApiMutateJson: vi.fn(),
}));

vi.mock('~/lib/assert-role', () => ({
  assertSuperAdmin: mockAssertSuperAdmin,
}));

vi.mock('~/lib/api-client', () => ({
  apiClient: { get: vi.fn() },
  apiMutateJson: mockApiMutateJson,
}));

vi.mock('next/cache', () => ({
  revalidatePath: vi.fn().mockResolvedValue(undefined),
}));

describe('attributes.actions', () => {
  let createAttribute: typeof import('~/actions/taxonomy/attributes.actions').createAttribute;

  beforeAll(async () => {
    const mod = await import('~/actions/taxonomy/attributes.actions');
    createAttribute = mod.createAttribute;
  });

  beforeEach(() => {
    mockAssertSuperAdmin.mockResolvedValue({
      sub: '1',
      email: 'a@b.com',
      role: 'SUPER_ADMIN',
    });
    mockApiMutateJson.mockReset();
  });

  it('maps slug duplicate reason', async () => {
    mockApiMutateJson.mockResolvedValue({
      ok: false,
      status: 409,
      payload: { reason: 'DISCOVERY_TAXONOMY_SLUG_DUPLICATE' },
    });

    const result = await createAttribute({ slug: 'wifi', name: 'Wi-Fi' });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.reason).toBe('DISCOVERY_TAXONOMY_SLUG_DUPLICATE');
    }
  });

  it('does not leak auth token in responses', async () => {
    mockApiMutateJson.mockResolvedValue({
      ok: true,
      status: 200,
      data: {
        attribute: {
          id: 'a1',
          slug: 'wifi',
          name: 'Wi-Fi',
          isActive: true,
          linkedCategoryCount: 0,
          createdAt: '',
          updatedAt: '',
        },
        staleCount: 1,
      },
    });

    const result = await createAttribute({ slug: 'wifi', name: 'Wi-Fi' });
    expect(JSON.stringify(result)).not.toMatch(/Bearer|token|Authorization/i);
  });
});
