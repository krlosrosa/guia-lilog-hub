import { readFileSync } from 'node:fs';
import path from 'node:path';

type GoldQuestion = {
  id: string;
  categoryRoot: string;
  cityId: string;
  query: string;
  relevantEstablishmentSlugs: string[];
};

type SearchResponse = {
  success: boolean;
  items?: Array<{ slug: string }>;
  reason?: string;
};

function loadQuestions(): GoldQuestion[] {
  const filePath = path.resolve(
    process.cwd(),
    'test/discovery-gold/questions.json',
  );
  return JSON.parse(readFileSync(filePath, 'utf8')) as GoldQuestion[];
}

function hitAtK(
  relevantSlugs: string[],
  resultSlugs: string[],
  k: number,
): boolean {
  const top = resultSlugs.slice(0, k);
  return relevantSlugs.some((slug) => top.includes(slug));
}

async function run(): Promise<void> {
  const baseUrl = process.env.DISCOVERY_GOLD_BASE_URL ?? 'http://localhost:3002/api';
  const token = process.env.DISCOVERY_GOLD_TOKEN;

  if (!token) {
    throw new Error('Set DISCOVERY_GOLD_TOKEN with a SUPER_ADMIN JWT');
  }

  const questions = loadQuestions();
  let top1Hits = 0;
  let top5Hits = 0;
  const failures: string[] = [];

  for (const question of questions) {
    const response = await fetch(`${baseUrl}/v1/admin/discovery/search`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        cityId: question.cityId,
        query: question.query,
        limit: 5,
      }),
    });

    if (!response.ok) {
      failures.push(`${question.id}: HTTP ${response.status}`);
      continue;
    }

    const body = (await response.json()) as SearchResponse;
    const slugs = (body.items ?? []).map((item) => item.slug);

    const top1 = hitAtK(question.relevantEstablishmentSlugs, slugs, 1);
    const top5 = hitAtK(question.relevantEstablishmentSlugs, slugs, 5);

    if (top1) {
      top1Hits += 1;
    }

    if (top5) {
      top5Hits += 1;
    } else {
      failures.push(`${question.id}: expected one of [${question.relevantEstablishmentSlugs.join(', ')}], got [${slugs.join(', ')}]`);
    }
  }

  const top1Rate = top1Hits / questions.length;
  const top5Rate = top5Hits / questions.length;

  console.log(
    JSON.stringify(
      {
        total: questions.length,
        top1Hits,
        top5Hits,
        top1Rate,
        top5Rate,
        failures,
      },
      null,
      2,
    ),
  );
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
