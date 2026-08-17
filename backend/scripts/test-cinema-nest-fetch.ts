import '../scripts/load-env.mjs';
import 'reflect-metadata';

import { NestFactory } from '@nestjs/core';

import { AppModule } from '~/app.module';
import { SafeHtmlFetcherPort } from '~/modules/cinema-agenda/domain/safe-html-fetcher.port';

async function main(): Promise<void> {
  const app = await NestFactory.createApplicationContext(AppModule, {
    logger: ['error', 'warn'],
  });

  try {
    const fetcher = app.get(SafeHtmlFetcherPort);
    const url =
      process.argv[2] ??
      'https://www.cinearaujo.com.br/multiplex-bauru-shopping/programacao';
    const result = await fetcher.fetchDocument(url);

    if (!result.ok) {
      console.error('FAIL', result.reason);
      process.exit(1);
    }

    console.log('OK', result.finalUrl, result.html.length);
  } finally {
    await app.close();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
