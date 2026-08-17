import '../../../scripts/load-env.mjs';

import { and, eq, inArray, isNull } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';

import * as schema from '~/core/database/schema';
import {
  establishmentReviewReports,
  establishmentReviews,
} from '~/core/database/schema/establishment-reviews.schema';
import { establishments } from '~/core/database/schema/establishments.schema';

/** Fixed ids so the seed can delete and re-insert deterministically. */
const SEED_REVIEW_IDS = [
  'a0000001-0000-4000-8000-000000000001',
  'a0000001-0000-4000-8000-000000000002',
  'a0000001-0000-4000-8000-000000000003',
  'a0000001-0000-4000-8000-000000000004',
  'a0000001-0000-4000-8000-000000000005',
  'a0000001-0000-4000-8000-000000000006',
  'a0000001-0000-4000-8000-000000000007',
  'a0000001-0000-4000-8000-000000000008',
] as const;

const SEED_REPORT_ID = 'a0000001-0000-4000-8000-000000000010';

function log(message: string): void {
  process.stdout.write(`${message}\n`);
}

function assertNotProduction(): void {
  const nodeEnv = (process.env.NODE_ENV ?? '').toLowerCase();
  if (nodeEnv === 'prod' || nodeEnv === 'production') {
    throw new Error('seed:reviews refuses to run when NODE_ENV is production');
  }
}

async function resolveTargetEstablishment(
  db: ReturnType<typeof drizzle<typeof schema>>,
): Promise<{ establishmentId: string; ownerId: string }> {
  const explicitId = process.env.SEED_REVIEWS_ESTABLISHMENT_ID?.trim();
  if (explicitId) {
    const rows = await db
      .select({
        establishmentId: establishments.id,
        ownerId: establishments.ownerId,
      })
      .from(establishments)
      .where(and(eq(establishments.id, explicitId), isNull(establishments.deletedAt)))
      .limit(1);

    if (rows.length === 0) {
      throw new Error(
        `SEED_REVIEWS_ESTABLISHMENT_ID=${explicitId} not found or deleted`,
      );
    }

    return rows[0]!;
  }

  const rows = await db
    .select({
      establishmentId: establishments.id,
      ownerId: establishments.ownerId,
    })
    .from(establishments)
    .where(isNull(establishments.deletedAt))
    .limit(1);

  if (rows.length === 0) {
    throw new Error(
      'No establishment found. Create one or set SEED_REVIEWS_ESTABLISHMENT_ID.',
    );
  }

  return rows[0]!;
}

async function clearSeedRows(
  db: ReturnType<typeof drizzle<typeof schema>>,
): Promise<void> {
  await db
    .delete(establishmentReviewReports)
    .where(inArray(establishmentReviewReports.id, [SEED_REPORT_ID]));

  await db
    .delete(establishmentReviews)
    .where(inArray(establishmentReviews.id, [...SEED_REVIEW_IDS]));
}

async function main(): Promise<void> {
  assertNotProduction();

  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error('DATABASE_URL is required');
  }

  const pool = new Pool({ connectionString: databaseUrl });
  const db = drizzle(pool, { schema });

  const { establishmentId, ownerId } = await resolveTargetEstablishment(db);

  await clearSeedRows(db);

  const now = new Date();
  const daysAgo = (days: number) =>
    new Date(now.getTime() - days * 24 * 60 * 60 * 1000);

  await db.insert(establishmentReviews).values([
    {
      id: SEED_REVIEW_IDS[0],
      establishmentId,
      rating: 5,
      comment: 'Excelente atendimento e comida deliciosa!',
      authorDisplayName: 'Maria Silva',
      authorContact: 'maria.silva@example.com',
      replyText: 'Muito obrigado pelo feedback, Maria! Esperamos vê-la novamente.',
      repliedAt: daysAgo(2),
      replyUpdatedAt: daysAgo(2),
      createdAt: daysAgo(5),
      updatedAt: daysAgo(2),
    },
    {
      id: SEED_REVIEW_IDS[1],
      establishmentId,
      rating: 4,
      comment: 'Ambiente agradável, só demorou um pouco o pedido.',
      authorDisplayName: 'João Pereira',
      createdAt: daysAgo(4),
      updatedAt: daysAgo(4),
    },
    {
      id: SEED_REVIEW_IDS[2],
      establishmentId,
      rating: 3,
      comment: 'Comida ok, mas o estacionamento é difícil.',
      authorDisplayName: 'Ana Costa',
      createdAt: daysAgo(3),
      updatedAt: daysAgo(3),
    },
    {
      id: SEED_REVIEW_IDS[3],
      establishmentId,
      rating: 2,
      comment: 'Esperava mais pelo preço cobrado.',
      authorDisplayName: 'Carlos Mendes',
      replyText: 'Obrigado pelo retorno. Estamos revisando nosso cardápio.',
      repliedAt: daysAgo(1),
      replyUpdatedAt: daysAgo(1),
      createdAt: daysAgo(6),
      updatedAt: daysAgo(1),
    },
    {
      id: SEED_REVIEW_IDS[4],
      establishmentId,
      rating: 1,
      comment: 'Não reconheço ter sido cliente deste local.',
      authorDisplayName: 'Usuário Anônimo',
      createdAt: daysAgo(7),
      updatedAt: daysAgo(7),
    },
    {
      id: SEED_REVIEW_IDS[5],
      establishmentId,
      rating: 5,
      comment: 'Melhor experiência da região!',
      authorDisplayName: 'Paula Rocha',
      createdAt: daysAgo(8),
      updatedAt: daysAgo(8),
    },
    {
      id: SEED_REVIEW_IDS[6],
      establishmentId,
      rating: 4,
      comment: 'Recomendo o prato do dia.',
      authorDisplayName: 'Felipe Alves',
      replyText: 'Ficamos felizes que gostou do prato do dia!',
      repliedAt: daysAgo(3),
      replyUpdatedAt: daysAgo(3),
      createdAt: daysAgo(9),
      updatedAt: daysAgo(3),
    },
    {
      id: SEED_REVIEW_IDS[7],
      establishmentId,
      rating: 3,
      comment: 'Bom custo-benefício no almoço executivo.',
      authorDisplayName: 'Luciana Dias',
      createdAt: daysAgo(10),
      updatedAt: daysAgo(10),
    },
  ]);

  await db.insert(establishmentReviewReports).values({
    id: SEED_REPORT_ID,
    reviewId: SEED_REVIEW_IDS[4],
    reportedByOwnerId: ownerId,
    reason: 'NOT_A_CUSTOMER',
    description: 'Não há registro deste cliente em nosso sistema.',
    status: 'PENDING',
    createdAt: daysAgo(6),
    updatedAt: daysAgo(6),
  });

  log(
    `Seeded ${SEED_REVIEW_IDS.length} reviews (1 with pending report) for establishment ${establishmentId}`,
  );

  await pool.end();
}

main().catch((error: unknown) => {
  process.stderr.write(`${String(error)}\n`);
  process.exit(1);
});
