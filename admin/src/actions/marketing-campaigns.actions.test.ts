import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  assertFranchisee: vi.fn(),
  apiClientGet: vi.fn(),
  apiMutateJson: vi.fn(),
  revalidatePath: vi.fn(),
}));

vi.mock('~/lib/assert-role', () => ({
  assertFranchisee: mocks.assertFranchisee,
}));

vi.mock('~/lib/api-client', () => ({
  apiClient: {
    get: mocks.apiClientGet,
  },
  apiMutateJson: mocks.apiMutateJson,
  apiRaw: vi.fn(),
  readApiErrorPayload: vi.fn(),
}));

vi.mock('next/cache', () => ({
  revalidatePath: mocks.revalidatePath,
}));

import { listMarketingAgents, saveBrandProfile } from '~/actions/marketing-campaigns.actions';

describe('marketing-campaigns.actions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.assertFranchisee.mockResolvedValue(undefined);
  });

  it('listMarketingAgents returns agents from API', async () => {
    mocks.apiClientGet.mockResolvedValue({
      agents: [
        {
          id: 'agent-1',
          key: 'POST_FEED',
          displayName: 'Post para o feed',
          description: 'Legenda + hashtags',
          icon: 'image',
          sortOrder: 1,
        },
      ],
    });

    const agents = await listMarketingAgents();

    expect(mocks.assertFranchisee).toHaveBeenCalled();
    expect(agents).toHaveLength(1);
    expect(agents[0]?.key).toBe('POST_FEED');
  });

  it('saveBrandProfile persists palette via PUT', async () => {
    mocks.apiMutateJson.mockResolvedValue({
      ok: true,
      data: {
        profile: {
          id: 'profile-1',
          palette: { colors: ['#2563EB'] },
          brandName: 'Guia',
        },
      },
      status: 200,
    });

    const result = await saveBrandProfile({
      colors: ['#2563EB'],
      brandName: 'Guia',
    });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.brandName).toBe('Guia');
    }
    expect(mocks.apiMutateJson).toHaveBeenCalledWith(
      '/v1/franchisee/marketing/brand-profile',
      'PUT',
      {
        colors: ['#2563EB'],
        brandName: 'Guia',
      },
    );
  });
});
