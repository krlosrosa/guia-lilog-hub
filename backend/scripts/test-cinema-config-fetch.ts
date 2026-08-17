import '../scripts/load-env.mjs';

import { ConfigService } from '@nestjs/config';

import { CinemaHtmlPrunerService } from '~/modules/cinema-agenda/domain/cinema-html-pruner.service';
import { AdaptiveSafeHtmlFetcherAdapter } from '~/modules/cinema-agenda/infra/adaptive-safe-html-fetcher.adapter';
import { PlaywrightSafeHtmlFetcherAdapter } from '~/modules/cinema-agenda/infra/playwright-safe-html-fetcher.adapter';
import {
  CINEMA_FETCH_DEFAULT_TIMEOUT_MS,
  UndiciSafeHtmlFetcherAdapter,
} from '~/modules/cinema-agenda/infra/undici-safe-html-fetcher.adapter';

async function main(): Promise<void> {
  const configService = new ConfigService(process.env);
  const timeoutRaw = configService.get<number>(
    'CINEMA_FETCH_TIMEOUT_MS',
    CINEMA_FETCH_DEFAULT_TIMEOUT_MS,
  );

  console.log('timeout type', typeof timeoutRaw, timeoutRaw);

  const staticFetcher = new UndiciSafeHtmlFetcherAdapter({
    timeoutMs: timeoutRaw,
  });
  const fetcher = new AdaptiveSafeHtmlFetcherAdapter(
    configService,
    staticFetcher,
    new PlaywrightSafeHtmlFetcherAdapter(configService, staticFetcher),
    new CinemaHtmlPrunerService(),
  );

  const url =
    process.argv[2] ??
    'https://www.cinearaujo.com.br/multiplex-bauru-shopping/programacao';
  const result = await fetcher.fetchDocument(url);
  console.log(result.ok ? `OK ${result.html.length}` : `FAIL ${result.reason}`);
}

main();
