import '../scripts/load-env.mjs';

import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import pg from 'pg';

import { collectionRuns } from '~/core/database/schema/cinema.schema';

async function main(): Promise<void> {
  const runId = process.argv[2] ?? 'd62c1c49-5bb7-45ea-aef1-bc32ec3113d4';
  const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
  const db = drizzle(pool);

  const [run] = await db
    .select()
    .from(collectionRuns)
    .where(eq(collectionRuns.id, runId))
    .limit(1);

  if (!run) {
    console.error('not found');
    process.exit(1);
  }

  const payload = run.payload as {
    films?: Array<{
      title: string;
      posterUrl?: string | null;
      posterKey?: string | null;
      posterSourceUrl?: string | null;
    }>;
  } | null;

  console.log('status', run.status, 'films', payload?.films?.length ?? 0);
  for (const film of payload?.films ?? []) {
    console.log(
      `- ${film.title}`,
      '| posterUrl',
      film.posterUrl ?? 'null',
      '| posterKey',
      film.posterKey ?? 'null',
    );
  }

  await pool.end();
}

main();
