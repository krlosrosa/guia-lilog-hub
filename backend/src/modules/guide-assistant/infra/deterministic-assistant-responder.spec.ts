import { ConfigService } from '@nestjs/config';

import { DeterministicAssistantResponder } from '~/modules/guide-assistant/infra/deterministic-assistant-responder';

describe('DeterministicAssistantResponder', () => {
  const configService = {
    get: (key: string, defaultValue?: unknown) => {
      if (key === 'GUIDE_ASSISTANT_MAX_SUGGESTIONS') {
        return 5;
      }
      return defaultValue;
    },
    getOrThrow: (key: string) => {
      if (key === 'APP_PUBLIC_BASE_DOMAIN') {
        return 'guia.local';
      }
      throw new Error(`missing ${key}`);
    },
  } as unknown as ConfigService;

  const responder = new DeterministicAssistantResponder(configService);

  it('returns up to max suggestions with profile url and hasMore note', async () => {
    const reply = await responder.compose({
      city: {
        id: 'city-1',
        name: 'Huga',
        slug: 'huga',
        hostname: null,
      },
      query: 'corte',
      candidates: [
        {
          id: 'a',
          name: 'Barbearia A',
          slug: 'barbearia-a',
          neighborhood: 'Centro',
          similarity: 0.9,
          score: 0.8,
          signals: {
            similarity: 0.9,
            rating: 0.8,
            proximity: 0,
            openNow: 1,
            completeness: 1,
          },
        },
      ],
      hasMore: true,
      availableCategories: [],
    });

    expect(reply.suggestions).toHaveLength(1);
    expect(reply.suggestions[0]?.profileUrl).toBe('https://huga.guia.local');
    expect(reply.text).not.toContain('Barbearia A (Centro)');
    expect(reply.suggestions[0]?.name).toBe('Barbearia A');
    expect(reply.text.toLowerCase()).toMatch(/tem algum outro|tem mais opções|outras opções/);
    expect(reply.isFallback).toBe(false);
  });

  it('fallback cites only categories with establishments and never invents names', async () => {
    const reply = await responder.compose({
      city: {
        id: 'city-1',
        name: 'Huga',
        slug: 'huga',
        hostname: 'huga.test',
      },
      query: 'telescopio',
      candidates: [],
      hasMore: false,
      availableCategories: [
        {
          categoryId: 'cat-1',
          name: 'Beleza',
          slug: 'beleza',
          establishmentCount: 3,
        },
        {
          categoryId: 'cat-2',
          name: 'Vazio',
          slug: 'vazio',
          establishmentCount: 0,
        },
      ],
    });

    expect(reply.isFallback).toBe(true);
    expect(reply.suggestions).toEqual([]);
    expect(reply.text).toContain('Beleza (3)');
    expect(reply.text).not.toContain('Vazio');
    expect(reply.text).not.toMatch(/Barbearia|Restaurante/);
  });

  it('omits neighborhood segment when null', async () => {
    const reply = await responder.compose({
      city: {
        id: 'city-1',
        name: 'Huga',
        slug: 'huga',
        hostname: null,
      },
      query: 'corte',
      candidates: [
        {
          id: 'a',
          name: 'Barbearia A',
          slug: 'barbearia-a',
          neighborhood: null,
          similarity: 0.9,
          score: 0.8,
          signals: {
            similarity: 0.9,
            rating: 0.8,
            proximity: 0,
            openNow: 1,
            completeness: 1,
          },
        },
      ],
      hasMore: false,
      availableCategories: [],
    });

    expect(reply.text).not.toContain('1. Barbearia A');
    expect(reply.suggestions[0]?.name).toBe('Barbearia A');
    expect(reply.text).not.toContain('null');
  });
});
