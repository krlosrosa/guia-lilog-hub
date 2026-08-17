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

describe('semantic-curation.actions', () => {
  let saveCurationCorrection: typeof import('~/actions/taxonomy/semantic-curation.actions').saveCurationCorrection;

  beforeAll(async () => {
    const mod = await import('~/actions/taxonomy/semantic-curation.actions');
    saveCurationCorrection = mod.saveCurationCorrection;
  });

  beforeEach(() => {
    mockAssertSuperAdmin.mockResolvedValue({
      sub: '1',
      email: 'a@b.com',
      role: 'SUPER_ADMIN',
    });
    mockApiMutateJson.mockReset();
  });

  it('maps curation not found reason', async () => {
    mockApiMutateJson.mockResolvedValue({
      ok: false,
      status: 404,
      payload: { reason: 'DISCOVERY_CURATION_NOT_FOUND' },
    });

    const result = await saveCurationCorrection('missing-id', {
      categoryId: 'c1',
      services: [],
      specialties: [],
      attributeIds: [],
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.reason).toBe('DISCOVERY_CURATION_NOT_FOUND');
      expect(result.error.message).toContain('Estabelecimento');
    }
  });

  it('returns staleCount on successful save', async () => {
    mockApiMutateJson.mockResolvedValue({
      ok: true,
      status: 200,
      data: { establishmentId: 'e1', staleCount: 1 },
    });

    const result = await saveCurationCorrection('e1', {
      categoryId: 'c1',
      services: ['corte'],
      specialties: [],
      attributeIds: [],
    });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.staleCount).toBe(1);
    }
  });
});
