import '../scripts/load-env.mjs';

import { ConfigService } from '@nestjs/config';
import { CinemaHtmlPrunerService } from '~/modules/cinema-agenda/domain/cinema-html-pruner.service';
import { HtmlToMarkdownService } from '~/modules/cinema-agenda/domain/html-to-markdown.service';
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

  const url =
    'https://www.cinearaujo.com.br/multiplex-bauru-shopping/programacao';
  const result = await fetcher.fetchDocument(url);
  if (!result.ok) {
    console.error('fetch fail', result.reason);
    process.exit(1);
  }

  const pruner = new CinemaHtmlPrunerService();
  const pruned = pruner.pruneForExtraction(result.html);
  const markdown = new HtmlToMarkdownService().convert(
    pruned,
    configService.get<number>('CINEMA_EXTRACTION_MAX_CHARS', 60_000),
  );

  console.log('pruned html bytes', pruned.length);
  console.log('markdown chars', markdown.length);

  const filmBlocks = (pruned.match(/class="filme d-flex"/g) ?? []).length;
  const contentProgramacao = (pruned.match(/content-programacao/g) ?? []).length;
  console.log('filme d-flex blocks', filmBlocks);
  console.log('content-programacao sections', contentProgramacao);

  const titleMatches = [...markdown.matchAll(/^#{1,3}\s+(.+)$/gm)].map((m) => m[1]);
  console.log('markdown headings sample', titleMatches.slice(0, 20));

  const horariosCount = (markdown.match(/horarios-container|\d{1,2}:\d{2}/gi) ?? []).length;
  console.log('time-like tokens', horariosCount);
}

main();
