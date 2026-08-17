import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { CinemaHtmlPrunerService } from '~/modules/cinema-agenda/domain/cinema-html-pruner.service';
import {
  SafeHtmlFetcherPort,
  type FetchDocumentResult,
  type FetchImageResult,
  type FetchJsonResult,
  type FetchTextResult,
  type CinemaFetchRequestOptions,
} from '~/modules/cinema-agenda/domain/safe-html-fetcher.port';
import { SiteAdapterRegistry } from '~/modules/cinema-agenda/infra/extraction/site-adapters/site-adapter.registry';
import {
  PlaywrightSafeHtmlFetcherAdapter,
  type CinemaFetchRendererMode,
} from '~/modules/cinema-agenda/infra/playwright-safe-html-fetcher.adapter';
import { UndiciSafeHtmlFetcherAdapter } from '~/modules/cinema-agenda/infra/undici-safe-html-fetcher.adapter';

@Injectable()
export class AdaptiveSafeHtmlFetcherAdapter extends SafeHtmlFetcherPort {
  constructor(
    private readonly configService: ConfigService,
    private readonly staticFetcher: UndiciSafeHtmlFetcherAdapter,
    private readonly playwrightFetcher: PlaywrightSafeHtmlFetcherAdapter,
    private readonly htmlPruner: CinemaHtmlPrunerService,
    private readonly siteAdapterRegistry: SiteAdapterRegistry,
  ) {
    super();
  }

  async fetchDocument(url: string): Promise<FetchDocumentResult> {
    const mode = this.getRendererMode();

    if (mode === 'playwright') {
      return this.fetchRenderedDocument(url);
    }

    const staticResult = await this.staticFetcher.fetchDocument(url);
    if (!staticResult.ok) {
      return staticResult;
    }

    const prunedHtml = this.htmlPruner.pruneForExtraction(staticResult.html);
    const registeredSiteAdapter = this.siteAdapterRegistry.resolve(url) !== null;

    if (
      mode === 'static' ||
      registeredSiteAdapter ||
      this.siteAdapterRegistry.hasProgrammingSignals(url, staticResult.html)
    ) {
      return {
        ok: true,
        html: prunedHtml,
        finalUrl: staticResult.finalUrl,
      };
    }

    if (mode !== 'auto') {
      return {
        ok: true,
        html: prunedHtml,
        finalUrl: staticResult.finalUrl,
      };
    }

    const renderedResult = await this.fetchRenderedDocument(url);
    if (!renderedResult.ok) {
      // JS-heavy pages (Velox, etc.) often return an empty shell via static fetch.
      // Falling back to that shell makes the LLM see "Sem programação" and abort
      // before template induction can learn the real DOM structure.
      return renderedResult;
    }

    return {
      ok: true,
      html: this.htmlPruner.pruneForExtraction(renderedResult.html),
      finalUrl: renderedResult.finalUrl,
    };
  }

  fetchImage(url: string): Promise<FetchImageResult> {
    return this.staticFetcher.fetchImage(url);
  }

  fetchText(
    url: string,
    options?: CinemaFetchRequestOptions,
  ): Promise<FetchTextResult> {
    return this.staticFetcher.fetchText(url, options);
  }

  fetchJson(
    url: string,
    options?: CinemaFetchRequestOptions,
  ): Promise<FetchJsonResult> {
    return this.staticFetcher.fetchJson(url, options);
  }

  private getRendererMode(): CinemaFetchRendererMode {
    const raw = this.configService
      .get<string>('CINEMA_FETCH_RENDERER', 'auto')
      .trim()
      .toLowerCase();

    if (raw === 'static' || raw === 'playwright') {
      return raw;
    }

    return 'auto';
  }

  private fetchRenderedDocument(url: string): Promise<FetchDocumentResult> {
    return this.playwrightFetcher.fetchDocument(url);
  }
}
