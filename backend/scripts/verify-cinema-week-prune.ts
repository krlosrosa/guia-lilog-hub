import '../scripts/load-env.mjs';

import { ConfigService } from '@nestjs/config';
import { CinemaHtmlPrunerService } from '~/modules/cinema-agenda/domain/cinema-html-pruner.service';
import {
  CINEMA_FETCH_DEFAULT_TIMEOUT_MS,
  UndiciSafeHtmlFetcherAdapter,
} from '~/modules/cinema-agenda/infra/undici-safe-html-fetcher.adapter';

async function main(): Promise<void> {
  const configService = new ConfigService(process.env);
  const fetcher = new UndiciSafeHtmlFetcherAdapter({
    timeoutMs: configService.get<number>(
      'CINEMA_FETCH_TIMEOUT_MS',
      CINEMA_FETCH_DEFAULT_TIMEOUT_MS,
    ),
  });

  const result = await fetcher.fetchDocument(
    'https://www.cinearaujo.com.br/multiplex-bauru-shopping/programacao',
  );
  if (!result.ok) {
    console.error(result.reason);
    process.exit(1);
  }

  const pruner = new CinemaHtmlPrunerService();

  for (const weekStart of ['2026-08-10', '2026-08-17']) {
    const pruned = pruner.pruneForExtraction(result.html, { weekStart });
    const dates = [
      ...pruned.matchAll(/data-cinema-programming-date="([^"]+)"/g),
    ].map((match) => match[1]);

    console.log(`weekStart=${weekStart} days=${[...new Set(dates)].join(', ')}`);
  }
}

main();
