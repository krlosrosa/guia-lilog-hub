import { AssistantPhrasingService } from '~/modules/guide-assistant/domain/assistant-phrasing.service';

const EMOJI_PATTERN = /[\u{1F300}-\u{1FAFF}]/u;

describe('AssistantPhrasingService', () => {
  const fixedSeedService = new AssistantPhrasingService({ seed: 42 });

  it('produces friendly results intro with query and city', () => {
    const text = fixedSeedService.resultsIntro({
      cityName: 'Bauru',
      query: 'padaria',
      count: 2,
    });

    expect(text).toContain('Bauru');
    expect(text.toLowerCase()).toContain('padarias');
    expect(text).not.toContain('"padaria"');
    expect(text).not.toMatch(EMOJI_PATTERN);
  });

  it('produces no-results text with categories and profile url', () => {
    const text = fixedSeedService.noResults({
      cityName: 'Bauru',
      query: 'padaria para ir',
      categories: [{ name: 'Restaurante', count: 1 }],
      profileUrl: 'https://bauru.guia.local:3000',
    });

    expect(text).toContain('Bauru');
    expect(text.toLowerCase()).toContain('padarias');
    expect(text).toContain('Restaurante (1)');
    expect(text).toContain('https://bauru.guia.local:3000');
    expect(text.toLowerCase()).toMatch(/você|vitrine|olha|achei|por enquanto|padarias/);
    expect(text).not.toContain('"padaria para ir"');
    expect(text).not.toMatch(EMOJI_PATTERN);
  });

  it('is stable under fixed seed', () => {
    const input = {
      cityName: 'Bauru',
      query: 'padaria',
      categories: [] as Array<{ name: string; count: number }>,
      profileUrl: 'https://bauru.guia.local:3000',
    };

    const first = fixedSeedService.noResults(input);
    const second = fixedSeedService.noResults(input);

    expect(first).toBe(second);
  });

  it('varies output without fixed seed', () => {
    const input = {
      cityName: 'Bauru',
      query: 'padaria',
      categories: [] as Array<{ name: string; count: number }>,
      profileUrl: 'https://bauru.guia.local:3000',
    };

    const outputs = new Set(
      Array.from({ length: 20 }, (_, index) =>
        new AssistantPhrasingService().noResults({
          ...input,
          query: `padaria-${index}`,
        }),
      ),
    );

    expect(outputs.size).toBeGreaterThan(1);
  });

  it('composes rank winner and unresolved relist', () => {
    const rank = fixedSeedService.rankWinner({
      winnerName: 'Padaria Teste',
      neighborhood: 'Centro',
      criterionLabel: 'o melhor avaliado',
    });

    const unresolved = fixedSeedService.unresolvedRelist({
      previousQuery: 'padaria',
    });

    expect(rank).toContain('Padaria Teste');
    expect(rank).toContain('melhor avaliado');
    expect(unresolved).not.toContain('1. Padaria Teste');
    expect(unresolved.toLowerCase()).toContain('padarias');
    expect(unresolved).not.toMatch(EMOJI_PATTERN);
  });
});
