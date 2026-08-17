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

describe('synonyms.actions', () => {
  let createSynonym: typeof import('~/actions/taxonomy/synonyms.actions').createSynonym;

  beforeAll(async () => {
    const mod = await import('~/actions/taxonomy/synonyms.actions');
    createSynonym = mod.createSynonym;
  });

  beforeEach(() => {
    mockAssertSuperAdmin.mockResolvedValue({
      sub: '1',
      email: 'a@b.com',
      role: 'SUPER_ADMIN',
    });
    mockApiMutateJson.mockReset();
  });

  it('maps synonym duplicate reason', async () => {
    mockApiMutateJson.mockResolvedValue({
      ok: false,
      status: 409,
      payload: { reason: 'DISCOVERY_TAXONOMY_SYNONYM_DUPLICATE' },
    });

    const result = await createSynonym({
      kind: 'CATEGORY',
      targetId: 'c1',
      term: 'barbeiro',
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.reason).toBe('DISCOVERY_TAXONOMY_SYNONYM_DUPLICATE');
      expect(result.error.message).toContain('termo');
    }
  });
});
