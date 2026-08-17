import { afterEach, describe, expect, it, vi } from 'vitest';

import { ApiNotFoundError, apiClient } from '~/lib/api-client';
import {
  findCityByHostname,
  listPublicEstablishments,
} from '~/lib/establishments';

vi.mock('server-only', () => ({}));

vi.mock('~/env', () => ({
  env: {
    BACKEND_BASE_URL: 'http://localhost:3002/api',
    NODE_ENV: 'test',
  },
}));

vi.mock('~/lib/api-client', async (importOriginal) => {
  const actual = await importOriginal<typeof import('~/lib/api-client')>();

  return {
    ...actual,
    apiClient: {
      get: vi.fn(),
    },
  };
});

describe('establishments data layer', () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it('findCityByHostname returns city when backend resolves host', async () => {
    vi.mocked(apiClient.get).mockResolvedValue({
      city: {
        id: 'city-1',
        name: 'Bauru',
        stateCode: 'SP',
        slug: 'bauru-sp',
        hostname: 'bauru.localhost',
      },
    });

    await expect(findCityByHostname('bauru.localhost')).resolves.toEqual({
      found: true,
      city: {
        id: 'city-1',
        name: 'Bauru',
        stateCode: 'SP',
        slug: 'bauru-sp',
        hostname: 'bauru.localhost',
      },
    });
  });

  it('findCityByHostname returns not found for 404', async () => {
    vi.mocked(apiClient.get).mockRejectedValue(new ApiNotFoundError());

    await expect(findCityByHostname('unknown.localhost')).resolves.toEqual({
      found: false,
    });
  });

  it('listPublicEstablishments returns paginated data', async () => {
    vi.mocked(apiClient.get).mockResolvedValue({
      data: [
        {
          id: 'est-1',
          name: 'Alpha',
          slug: 'alpha',
          category: 'RESTAURANT',
          addressSummary: 'Rua A, 1 — Centro',
          coverUrl: 'http://media/alpha.jpg',
        },
      ],
      meta: { total: 1, page: 1, limit: 20, totalPages: 1 },
    });

    await expect(
      listPublicEstablishments({ citySlug: 'bauru-sp' }),
    ).resolves.toEqual({
      data: [
        {
          id: 'est-1',
          name: 'Alpha',
          slug: 'alpha',
          category: 'RESTAURANT',
          addressSummary: 'Rua A, 1 — Centro',
          coverUrl: 'http://media/alpha.jpg',
        },
      ],
      meta: { total: 1, page: 1, limit: 20, totalPages: 1 },
    });

    expect(apiClient.get).toHaveBeenCalledWith(
      '/v1/cities/bauru-sp/establishments',
    );
  });
});
