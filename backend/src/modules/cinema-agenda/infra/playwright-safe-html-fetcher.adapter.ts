import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { CINEMA_FETCH_URL_UNREACHABLE_REASON } from '~/modules/cinema-agenda/domain/cinema-fetch-reason-codes';
import {
  SafeHtmlFetcherPort,
  type FetchDocumentResult,
  type FetchImageResult,
  type FetchJsonResult,
  type FetchTextResult,
  type CinemaFetchRequestOptions,
} from '~/modules/cinema-agenda/domain/safe-html-fetcher.port';
import { UndiciSafeHtmlFetcherAdapter } from '~/modules/cinema-agenda/infra/undici-safe-html-fetcher.adapter';

export type CinemaFetchRendererMode = 'auto' | 'static' | 'playwright';

const PROGRAMMING_SELECTOR = [
  '.horarios-container',
  '.box-prog-hor',
  '.ticket-horario',
  '[data-buy-confirm-href]',
  // Velox Tickets and similar white-label box offices
  'a[href*="/Ingressos/Cinema/"]',
  'a[href*="/ingressos/cinema/"]',
].join(', ');

@Injectable()
export class PlaywrightSafeHtmlFetcherAdapter extends SafeHtmlFetcherPort {
  private readonly logger = new Logger(PlaywrightSafeHtmlFetcherAdapter.name);

  constructor(
    private readonly configService: ConfigService,
    private readonly staticFetcher: UndiciSafeHtmlFetcherAdapter,
  ) {
    super();
  }

  async fetchDocument(url: string): Promise<FetchDocumentResult> {
    const timeoutMs = this.configService.get<number>(
      'CINEMA_PLAYWRIGHT_TIMEOUT_MS',
      45_000,
    );

    try {
      const playwrightModule = await import('playwright');
      const { chromium } = playwrightModule;
      const browser = await chromium.launch({ headless: true });
      const page = await browser.newPage({
        userAgent:
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
      });

      try {
        await page.goto(url, {
          waitUntil: 'networkidle',
          timeout: timeoutMs,
        });

        await page
          .waitForSelector(PROGRAMMING_SELECTOR, {
            timeout: Math.min(timeoutMs, 25_000),
          })
          .catch(() => undefined);

        await page.waitForTimeout(2_000);

        return {
          ok: true,
          html: await page.content(),
          finalUrl: page.url(),
        };
      } finally {
        await browser.close();
      }
    } catch (error) {
      this.logger.warn(
        `Playwright fetch failed for ${url}: ${error instanceof Error ? error.message : 'unknown'}`,
      );

      return {
        ok: false,
        reason: CINEMA_FETCH_URL_UNREACHABLE_REASON,
      };
    }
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
}
