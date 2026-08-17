import '../scripts/load-env.mjs';

import { ConfigService } from '@nestjs/config';
import { CinemaHtmlPrunerService } from '~/modules/cinema-agenda/domain/cinema-html-pruner.service';
import { HtmlToMarkdownService } from '~/modules/cinema-agenda/domain/html-to-markdown.service';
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

  const url =
    'https://www.cinearaujo.com.br/multiplex-bauru-shopping/programacao';
  const result = await fetcher.fetchDocument(url);
  if (!result.ok) {
    console.error(result.reason);
    process.exit(1);
  }

  const pruner = new CinemaHtmlPrunerService();
  const markdownService = new HtmlToMarkdownService();
  const pruned = pruner.pruneForExtraction(result.html, {
    weekStart: '2026-08-17',
  });
  const markdown = markdownService.convert(pruned);

  const imgSrcs = [
    ...pruned.matchAll(/<img[^>]+src=["']([^"']+)["']/gi),
  ].map((m) => m[1]);
  const uniqueSrcs = [...new Set(imgSrcs)];
  console.log('img src in pruned HTML:', uniqueSrcs.length);
  console.log(uniqueSrcs.slice(0, 10));

  const mdImages = [...markdown.matchAll(/!\[[^\]]*\]\(([^)]+)\)/g)].map(
    (m) => m[1],
  );
  console.log('markdown images:', mdImages.length);
  console.log(mdImages.slice(0, 10));

  const lazyAttrs = [
    ...pruned.matchAll(/(?:data-src|data-lazy|data-original)=["']([^"']+)["']/gi),
  ].map((m) => m[1]);
  console.log('lazy image attrs:', [...new Set(lazyAttrs)].slice(0, 10));

  if (uniqueSrcs[0]) {
    const sample = uniqueSrcs[0].startsWith('http')
      ? uniqueSrcs[0]
      : new URL(uniqueSrcs[0], url).href;
    console.log('fetch sample poster:', sample);
    const imgResult = await fetcher.fetchImage(sample);
    console.log('fetch result:', imgResult.ok ? imgResult.contentType : imgResult.reason);
  }
}

main();
