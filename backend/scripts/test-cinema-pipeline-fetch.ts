import '../scripts/load-env.mjs';
import 'reflect-metadata';

import { ConfigService } from '@nestjs/config';
import { desc } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import pg from 'pg';

import { RunCinemaCollectionUseCase } from '~/modules/cinema-agenda/application/run-cinema-collection.use-case';
import { PosterDownloaderService } from '~/modules/cinema-agenda/application/services/poster-downloader.service';
import { collectionRuns } from '~/core/database/schema/cinema.schema';
import { CinemaHtmlPrunerService } from '~/modules/cinema-agenda/domain/cinema-html-pruner.service';
import { HtmlToMarkdownService } from '~/modules/cinema-agenda/domain/html-to-markdown.service';
import { AdaptiveSafeHtmlFetcherAdapter } from '~/modules/cinema-agenda/infra/adaptive-safe-html-fetcher.adapter';
import { PlaywrightSafeHtmlFetcherAdapter } from '~/modules/cinema-agenda/infra/playwright-safe-html-fetcher.adapter';
import { DrizzleCollectionRunRepository } from '~/modules/cinema-agenda/infra/repositories/drizzle-collection-run.repository';
import {
  CINEMA_FETCH_DEFAULT_TIMEOUT_MS,
  UndiciSafeHtmlFetcherAdapter,
} from '~/modules/cinema-agenda/infra/undici-safe-html-fetcher.adapter';
import { DrizzleService } from '~/core/database/drizzle.service';

async function main(): Promise<void> {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error('DATABASE_URL missing');
  }

  const pool = new pg.Pool({ connectionString: databaseUrl });
  const db = drizzle(pool);
  const drizzleService = { db } as DrizzleService;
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

  const collectionRunRepository = new DrizzleCollectionRunRepository(
    drizzleService,
  );

  const [latestRun] = await db
    .select()
    .from(collectionRuns)
    .orderBy(desc(collectionRuns.createdAt))
    .limit(1);

  if (!latestRun) {
    throw new Error('No collection runs found');
  }

  console.log('Re-running pipeline logic for run', latestRun.id);

  const fetchResult = await fetcher.fetchDocument(latestRun.sourceUrl);
  console.log(
    fetchResult.ok
      ? `fetch OK (${fetchResult.html.length} bytes)`
      : `fetch FAIL (${fetchResult.reason})`,
  );

  if (!fetchResult.ok) {
    await pool.end();
    process.exit(1);
  }

  const markdown = new HtmlToMarkdownService().convert(
    fetchResult.html,
    configService.get<number>('CINEMA_EXTRACTION_MAX_CHARS', 60_000),
  );
  console.log('markdown chars', markdown.trim().length);

  await pool.end();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
