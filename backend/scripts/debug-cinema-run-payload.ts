import '../scripts/load-env.mjs';

import { desc, eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import pg from 'pg';

import { collectionRuns } from '~/core/database/schema/cinema.schema';

async function main(): Promise<void> {
  const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
  const db = drizzle(pool);

  const [run] = await db
    .select()
    .from(collectionRuns)
    .where(eq(collectionRuns.id, process.argv[2] ?? 'a2a8135a-1547-499c-b851-d81304470e62'))
    .limit(1);

  if (!run) {
    console.error('Run not found');
    process.exit(1);
  }

  console.log('status', run.status, 'filmsCount', run.filmsCount, 'sessionsCount', run.sessionsCount);
  const payload = run.payload as { films?: Array<{ title: string; sessions: unknown[] }> } | null;
  if (!payload?.films) {
    console.log('no payload');
    await pool.end();
    return;
  }

  for (const film of payload.films) {
    console.log(`- ${film.title} (${film.sessions?.length ?? 0} sessions)`);
  }

  await pool.end();
}

main();
