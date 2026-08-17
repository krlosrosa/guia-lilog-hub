import { AdaptiveSafeHtmlFetcherAdapter } from '~/modules/cinema-agenda/infra/adaptive-safe-html-fetcher.adapter';
import { CinemaHtmlPrunerService } from '~/modules/cinema-agenda/domain/cinema-html-pruner.service';
import { PlaywrightSafeHtmlFetcherAdapter } from '~/modules/cinema-agenda/infra/playwright-safe-html-fetcher.adapter';
import { UndiciSafeHtmlFetcherAdapter } from '~/modules/cinema-agenda/infra/undici-safe-html-fetcher.adapter';

async function main(): Promise<void> {
  const url =
    process.argv[2] ??
    'https://www.cinearaujo.com.br/multiplex-bauru-shopping/programacao';
  const timeoutMs = Number(process.env.CINEMA_FETCH_TIMEOUT_MS ?? 15_000);

  const configService = {
    get: <T>(key: string, defaultValue: T): T => {
      const env = process.env[key];
      if (env === undefined) {
        return defaultValue;
      }
      if (typeof defaultValue === 'number') {
        return Number(env) as T;
      }
      return env as T;
    },
  };

  const staticFetcher = new UndiciSafeHtmlFetcherAdapter({ timeoutMs });
  const pruner = new CinemaHtmlPrunerService();
  const playwrightFetcher = new PlaywrightSafeHtmlFetcherAdapter(
    configService as never,
    staticFetcher,
  );
  const fetcher = new AdaptiveSafeHtmlFetcherAdapter(
    configService as never,
    staticFetcher,
    playwrightFetcher,
    pruner,
  );

  const result = await fetcher.fetchDocument(url);

  if (!result.ok) {
    console.error('FAIL', result.reason);
    process.exit(1);
  }

  const pruned = pruner.pruneForExtraction(result.html);
  console.log('OK', result.finalUrl);
  console.log('HTML bytes', result.html.length);
  console.log('Pruned bytes', pruned.length);
  console.log('Has signals', pruner.hasProgrammingSignals(result.html));
  console.log('Snippet', result.html.slice(0, 200).replace(/\s+/g, ' '));
}

main();
