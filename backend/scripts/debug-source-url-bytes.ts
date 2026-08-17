import '../scripts/load-env.mjs';

import { desc } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import pg from 'pg';

import { collectionRuns } from '~/core/database/schema/cinema.schema';

async function main(): Promise<void> {
  const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
  const db = drizzle(pool);
  const [run] = await db
    .select()
    .from(collectionRuns)
    .orderBy(desc(collectionRuns.createdAt))
    .limit(1);

  if (!run) {
    return;
  }

  console.log('sourceUrl:', JSON.stringify(run.sourceUrl));
  console.log(
    'codes:',
    [...run.sourceUrl].map((c) => c.charCodeAt(0)),
  );

  await pool.end();
}

main();
