import { ConfigService } from '@nestjs/config';

import { CINEMA_FETCH_URL_UNREACHABLE_REASON } from '~/modules/cinema-agenda/domain/cinema-fetch-reason-codes';
import { CinemaHtmlPrunerService } from '~/modules/cinema-agenda/domain/cinema-html-pruner.service';
import { AdaptiveSafeHtmlFetcherAdapter } from '~/modules/cinema-agenda/infra/adaptive-safe-html-fetcher.adapter';
import { SiteAdapterRegistry } from '~/modules/cinema-agenda/infra/extraction/site-adapters/site-adapter.registry';
import { PlaywrightSafeHtmlFetcherAdapter } from '~/modules/cinema-agenda/infra/playwright-safe-html-fetcher.adapter';
import { UndiciSafeHtmlFetcherAdapter } from '~/modules/cinema-agenda/infra/undici-safe-html-fetcher.adapter';

describe('AdaptiveSafeHtmlFetcherAdapter', () => {
  const pruner = new CinemaHtmlPrunerService();
  let staticFetcher: UndiciSafeHtmlFetcherAdapter;
  let playwrightFetcher: PlaywrightSafeHtmlFetcherAdapter;
  let configService: ConfigService;
  let siteAdapterRegistry: SiteAdapterRegistry;

  beforeEach(() => {
    staticFetcher = {
      fetchDocument: vi.fn(),
      fetchImage: vi.fn(),
    } as unknown as UndiciSafeHtmlFetcherAdapter;

    playwrightFetcher = {
      fetchDocument: vi.fn(),
      fetchImage: vi.fn(),
    } as unknown as PlaywrightSafeHtmlFetcherAdapter;

    configService = {
      get: vi.fn((key: string, defaultValue?: unknown) => {
        if (key === 'CINEMA_FETCH_RENDERER') {
          return 'auto';
        }

        return defaultValue;
      }),
    } as unknown as ConfigService;

    siteAdapterRegistry = {
      hasProgrammingSignals: vi.fn(() => false),
      resolve: vi.fn(() => null),
    } as unknown as SiteAdapterRegistry;
  });

  function createAdapter(): AdaptiveSafeHtmlFetcherAdapter {
    return new AdaptiveSafeHtmlFetcherAdapter(
      configService,
      staticFetcher,
      playwrightFetcher,
      pruner,
      siteAdapterRegistry,
    );
  }

  it('uses static HTML when a registered site adapter handles the host (API-backed adapters)', async () => {
    vi.mocked(siteAdapterRegistry.hasProgrammingSignals).mockReturnValue(false);
    vi.mocked(siteAdapterRegistry.resolve).mockReturnValue({} as never);
    vi.mocked(staticFetcher.fetchDocument).mockResolvedValue({
      ok: true,
      html: '<html><body><main>AdoroCinema shell</main></body></html>',
      finalUrl: 'https://www.adorocinema.com/programacao/cinema-F0589/',
    });

    const result = await createAdapter().fetchDocument(
      'https://www.adorocinema.com/programacao/cinema-F0589/',
    );

    expect(playwrightFetcher.fetchDocument).not.toHaveBeenCalled();
    expect(result.ok).toBe(true);
  });

  it('uses static HTML when the site adapter registry detects programming signals', async () => {
    vi.mocked(siteAdapterRegistry.resolve).mockReturnValue(null);
    vi.mocked(siteAdapterRegistry.hasProgrammingSignals).mockReturnValue(true);
    vi.mocked(staticFetcher.fetchDocument).mockResolvedValue({
      ok: true,
      html: `<main id="conteudo-principal"><div class="horarios-container">19:00</div></main>`,
      finalUrl: 'https://www.cinearaujo.com.br/programacao',
    });

    const result = await createAdapter().fetchDocument(
      'https://www.cinearaujo.com.br/programacao',
    );

    expect(siteAdapterRegistry.hasProgrammingSignals).toHaveBeenCalledWith(
      'https://www.cinearaujo.com.br/programacao',
      expect.stringContaining('horarios-container'),
    );
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.html).toContain('horarios-container');
    }

    expect(playwrightFetcher.fetchDocument).not.toHaveBeenCalled();
  });

  it('falls back to Playwright in auto mode when static HTML has no programming', async () => {
    vi.mocked(siteAdapterRegistry.resolve).mockReturnValue(null);
    vi.mocked(staticFetcher.fetchDocument).mockResolvedValue({
      ok: true,
      html: '<html><body><div id="root"></div></body></html>',
      finalUrl: 'https://spa.example/programacao',
    });

    vi.mocked(playwrightFetcher.fetchDocument).mockResolvedValue({
      ok: true,
      html: '<main><div class="box-prog-hor"><div class="horarios-container">21:00</div></div></main>',
      finalUrl: 'https://spa.example/programacao',
    });

    const result = await createAdapter().fetchDocument(
      'https://spa.example/programacao',
    );

    expect(playwrightFetcher.fetchDocument).toHaveBeenCalledOnce();
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.html).toContain('horarios-container');
    }
  });

  it('returns Playwright failure instead of the static shell when rendering is required', async () => {
    vi.mocked(siteAdapterRegistry.resolve).mockReturnValue(null);
    vi.mocked(staticFetcher.fetchDocument).mockResolvedValue({
      ok: true,
      html: '<html><body><strong>Sem programação</strong></body></html>',
      finalUrl: 'https://veloxtickets.example/cinema',
    });

    vi.mocked(playwrightFetcher.fetchDocument).mockResolvedValue({
      ok: false,
      reason: CINEMA_FETCH_URL_UNREACHABLE_REASON,
    });

    const result = await createAdapter().fetchDocument(
      'https://veloxtickets.example/cinema',
    );

    expect(playwrightFetcher.fetchDocument).toHaveBeenCalledOnce();
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.reason).toBe(CINEMA_FETCH_URL_UNREACHABLE_REASON);
    }
  });

  it('returns the static fetch failure without invoking Playwright', async () => {
    vi.mocked(staticFetcher.fetchDocument).mockResolvedValue({
      ok: false,
      reason: CINEMA_FETCH_URL_UNREACHABLE_REASON,
    });

    const result = await createAdapter().fetchDocument(
      'https://missing-host.example/page',
    );

    expect(result.ok).toBe(false);
    expect(playwrightFetcher.fetchDocument).not.toHaveBeenCalled();
  });
});
