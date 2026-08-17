import '../scripts/load-env.mjs';

import { desc, eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import pg from 'pg';

import { collectionRuns, cinemas } from '~/core/database/schema/cinema.schema';

async function main(): Promise<void> {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    console.error('DATABASE_URL missing');
    process.exit(1);
  }

  const pool = new pg.Pool({ connectionString: databaseUrl });
  const db = drizzle(pool);

  const runs = await db
    .select({
      id: collectionRuns.id,
      status: collectionRuns.status,
      failureReason: collectionRuns.failureReason,
      sourceUrl: collectionRuns.sourceUrl,
      weekStart: collectionRuns.weekStart,
      createdAt: collectionRuns.createdAt,
      cinemaId: collectionRuns.cinemaId,
      cityId: cinemas.cityId,
    })
    .from(collectionRuns)
    .innerJoin(cinemas, eq(collectionRuns.cinemaId, cinemas.id))
    .orderBy(desc(collectionRuns.createdAt))
    .limit(5);

  for (const run of runs) {
    console.log(
      JSON.stringify(
        {
          id: run.id,
          status: run.status,
          failureReason: run.failureReason,
          sourceUrl: run.sourceUrl,
      weekStart: run.weekStart,
          cinemaId: run.cinemaId,
          cityId: run.cityId,
          createdAt: run.createdAt,
        },
        null,
        2,
      ),
    );
  }

  await pool.end();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
