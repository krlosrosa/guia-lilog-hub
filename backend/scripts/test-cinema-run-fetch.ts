import '../scripts/load-env.mjs';

import { desc } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import pg from 'pg';

import { collectionRuns } from '~/core/database/schema/cinema.schema';
import { RunCinemaCollectionUseCase } from '~/modules/cinema-agenda/application/run-cinema-collection.use-case';
import { ConfigService } from '@nestjs/config';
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
  const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
  const db = drizzle(pool);
  const drizzleService = { db } as DrizzleService;
  const configService = new ConfigService(process.env);
  const repo = new DrizzleCollectionRunRepository(drizzleService);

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

  const [latest] = await db
    .select()
    .from(collectionRuns)
    .orderBy(desc(collectionRuns.createdAt))
    .limit(1);

  if (!latest) {
    throw new Error('no runs');
  }

  console.log('Creating new run for cinema', latest.cinemaId);
  const run = await repo.create({
    cinemaId: latest.cinemaId,
    weekStart: latest.weekStart,
    sourceUrl: latest.sourceUrl,
  });
  console.log('Run', run.id, 'url', JSON.stringify(run.sourceUrl));

  const fetchResult = await fetcher.fetchDocument(run.sourceUrl);
  console.log('Direct fetch:', fetchResult.ok ? 'OK' : fetchResult.reason);

  await pool.end();
}

main();
