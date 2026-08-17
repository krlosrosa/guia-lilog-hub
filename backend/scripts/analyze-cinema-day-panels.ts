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
  const staticFetcher = new UndiciSafeHtmlFetcherAdapter({
    timeoutMs: configService.get<number>(
      'CINEMA_FETCH_TIMEOUT_MS',
      CINEMA_FETCH_DEFAULT_TIMEOUT_MS,
    ),
  });
  const fetcher = new AdaptiveSafeHtmlFetcherAdapter(
    configService,
    staticFetcher,
    new PlaywrightSafeHtmlFetcherAdapter(configService, staticFetcher),
    new CinemaHtmlPrunerService(),
  );

  const result = await fetcher.fetchDocument(
    'https://www.cinearaujo.com.br/multiplex-bauru-shopping/programacao',
  );
  if (!result.ok) {
    console.error(result.reason);
    process.exit(1);
  }

  const pruner = new CinemaHtmlPrunerService();
  const pruned = pruner.pruneForExtraction(result.html);

  const panelDates = [...pruned.matchAll(/btn-dia-(\d{8})/g)].map((m) => m[1]);
  const uniqueDates = [...new Set(panelDates)];
  console.log('btn-dia dates found', uniqueDates.length, uniqueDates.slice(0, 15));

  const panels = [...pruned.matchAll(/programacao-dia-\d+/g)];
  console.log('programacao-dia panels', panels.length);

  const ariaDates = [
    ...pruned.matchAll(/aria-labelledby="btn-dia-(\d{8})"/g),
  ].map((m) => m[1]);
  console.log('aria-labelledby dates', [...new Set(ariaDates)]);
}

main();
