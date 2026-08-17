import '../scripts/load-env.mjs';

import { ConfigService } from '@nestjs/config';

import { PosterDownloaderService } from '~/modules/cinema-agenda/application/services/poster-downloader.service';
import { UndiciSafeHtmlFetcherAdapter } from '~/modules/cinema-agenda/infra/undici-safe-html-fetcher.adapter';
import { LocalMediaStorageAdapter } from '~/modules/media/infra/local-media-storage.adapter';

async function main(): Promise<void> {
  const config = new ConfigService(process.env);
  const fetcher = new UndiciSafeHtmlFetcherAdapter({ timeoutMs: 30_000 });
  const storage = new LocalMediaStorageAdapter(config);
  const svc = new PosterDownloaderService(fetcher, storage);

  const key = await svc.downloadPoster(
    'https://static3.moviehub.com.br/fotos/filmes/poster/16312_medio.jpg',
    'test-cinema',
  );
  console.log('key', key);

  if (key) {
    const read = await storage.readPublicObject(key);
    console.log('read ok', Boolean(read), read?.contentType, read?.buffer.length);
    console.log('public url', storage.getPublicUrl(key));
  }
}

main();
