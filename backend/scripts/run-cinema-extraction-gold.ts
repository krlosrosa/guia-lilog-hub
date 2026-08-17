/**
 * Manual quality gate for cinema programming extraction (tasks 16.0 / 033.9 / 034.6).
 *
 * Consumes paid OpenAI calls — run on demand only, not in CI/PR:
 *   OPENAI_API_KEY=... npm --prefix backend run cinema:gold
 *
 * Layer metrics: each fixture reports LLM accuracy vs expected.json and, when
 * induction succeeds at the proposal threshold, template replay parity vs LLM.
 */
import 'dotenv/config';

import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

import { ConfigService } from '@nestjs/config';

import { AiUsageLogger } from '~/core/ai/ai-usage.logger';
import { OpenAiChatProvider } from '~/core/ai/providers/openai-chat.provider';
import {
  compareCinemaExtractionGold,
  compareProgrammingParity,
  mergeGoldComparisonResults,
  type CinemaGoldExpectedFixture,
  type CinemaGoldFieldMetric,
} from '~/modules/cinema-agenda/domain/cinema-extraction-gold.comparator';
import { ExtractionTemplateInductionService } from '~/modules/cinema-agenda/domain/extraction/extraction-template-induction.service';
import { ExtractionTemplateInterpreter } from '~/modules/cinema-agenda/domain/extraction/extraction-template-interpreter';
import { HtmlToMarkdownService } from '~/modules/cinema-agenda/domain/html-to-markdown.service';
import { ProgrammingNormalizerService } from '~/modules/cinema-agenda/domain/programming-normalizer.service';
import { LlmCinemaProgrammingExtractorAdapter } from '~/modules/cinema-agenda/infra/llm-cinema-programming-extractor.adapter';

const FIXTURES_DIR = join(process.cwd(), 'test/cinema-extraction-gold');
const ACCURACY_THRESHOLD = 0.8;
const PARITY_THRESHOLD = 0.9;
const ESTIMATED_LLM_COST_USD = 0.025;

type FixtureMeta = {
  realCapture?: boolean;
  checkParity?: boolean;
  expectedLayer?: string;
};

type LoadedFixture = {
  id: string;
  html: string;
  expected: CinemaGoldExpectedFixture;
  meta: FixtureMeta;
};

function loadFixtures(): LoadedFixture[] {
  const dirs = readdirSync(FIXTURES_DIR, { withFileTypes: true }).filter((entry) =>
    entry.isDirectory(),
  );

  return dirs.map((entry) => {
    const metaPath = join(FIXTURES_DIR, entry.name, 'meta.json');
    const meta = existsSync(metaPath)
      ? (JSON.parse(readFileSync(metaPath, 'utf8')) as FixtureMeta)
      : {};

    return {
      id: entry.name,
      html: readFileSync(join(FIXTURES_DIR, entry.name, 'source.html'), 'utf8'),
      expected: JSON.parse(
        readFileSync(join(FIXTURES_DIR, entry.name, 'expected.json'), 'utf8'),
      ) as CinemaGoldExpectedFixture,
      meta,
    };
  });
}

function printFieldReport(
  byField: ReturnType<typeof mergeGoldComparisonResults>['byField'],
  label: string,
): void {
  const fields: CinemaGoldFieldMetric[] = [
    'title',
    'session_date',
    'start_time',
    'priceFullCents',
    'priceHalfCents',
    'ticketUrl',
  ];

  console.log(`\n${label}:`);
  for (const field of fields) {
    const metric = byField[field];
    const pct =
      metric.total === 0
        ? '100.0'
        : ((metric.matched / metric.total) * 100).toFixed(1);
    console.log(`  ${field}: ${pct}% (${metric.matched}/${metric.total})`);
  }
}

async function main(): Promise<void> {
  if (!process.env.OPENAI_API_KEY) {
    console.error('Set OPENAI_API_KEY before running cinema:gold');
    process.exit(1);
  }

  const fixtures = loadFixtures();
  if (fixtures.length < 5) {
    console.error(`Expected at least 5 fixtures in ${FIXTURES_DIR}, found ${fixtures.length}`);
    process.exit(1);
  }

  const configService = new ConfigService(process.env);
  const markdownService = new HtmlToMarkdownService();
  const normalizer = new ProgrammingNormalizerService();
  const interpreter = new ExtractionTemplateInterpreter();
  const inductionService = new ExtractionTemplateInductionService(
    interpreter,
    configService,
  );
  const extractor = new LlmCinemaProgrammingExtractorAdapter(
    new OpenAiChatProvider(configService, new AiUsageLogger()),
    configService,
    normalizer,
  );

  const accuracyResults = [];
  const parityResults = [];
  const layerStats: Record<string, { fixtures: number; induced: number }> = {
    LLM: { fixtures: 0, induced: 0 },
  };
  let llmRuns = 0;
  let realFixtures = 0;

  for (const fixture of fixtures) {
    console.log(`Running fixture ${fixture.id}...`);
    if (fixture.meta.realCapture) {
      realFixtures += 1;
    }

    const markdown = markdownService.convert(fixture.html);
    const llmOutput = await extractor.extract({
      markdown,
      weekStart: fixture.expected.weekStart,
      sourceUrl: `fixture://${fixture.id}`,
    });
    llmRuns += 1;
    layerStats.LLM.fixtures += 1;

    const accuracyComparison = compareCinemaExtractionGold(
      llmOutput,
      fixture.expected,
      fixture.id,
    );
    accuracyResults.push(accuracyComparison);

    console.log(
      `  LLM films: ${llmOutput.films.length}, accuracy: ${(accuracyComparison.accuracy * 100).toFixed(1)}%, hallucinations: ${accuracyComparison.hallucinations}`,
    );

    if (fixture.meta.expectedLayer) {
      console.log(`  expected layer: ${fixture.meta.expectedLayer} (manual verification)`);
    }

    if (fixture.meta.checkParity !== false && fixture.expected.films.length > 0) {
      const induced = inductionService.induce({
        html: fixture.html,
        sourceUrl: `fixture://${fixture.id}`,
        weekStart: fixture.expected.weekStart,
        programming: llmOutput,
      });

      if (!induced) {
        parityResults.push({
          byField: accuracyComparison.byField,
          hallucinations: 1,
          accuracy: 0,
          failures: [`${fixture.id} [induction parity]: failed to induce template`],
        });
        console.log('  parity: induction failed (below proposal threshold or structural guard)');
      } else {
        layerStats.LLM.induced += 1;
        const replay = interpreter.interpret({
          html: fixture.html,
          sourceUrl: `fixture://${fixture.id}`,
          weekStart: fixture.expected.weekStart,
          definition: induced.definition,
        });

        const parityComparison = compareProgrammingParity(
          replay,
          llmOutput,
          fixture.id,
          fixture.expected.weekStart,
        );
        parityResults.push(parityComparison);
        console.log(
          `  parity: ${(parityComparison.accuracy * 100).toFixed(1)}% (self-check ${(induced.selfCheckScore * 100).toFixed(1)}%)`,
        );
      }
    }
  }

  const mergedAccuracy = mergeGoldComparisonResults(accuracyResults);
  const mergedParity =
    parityResults.length > 0
      ? mergeGoldComparisonResults(parityResults)
      : null;

  printFieldReport(mergedAccuracy.byField, 'Accuracy by field (LLM vs expected.json)');

  console.log(
    `\nAggregate accuracy: ${(mergedAccuracy.accuracy * 100).toFixed(1)}%, hallucinations: ${mergedAccuracy.hallucinations}`,
  );

  if (mergedParity) {
    printFieldReport(mergedParity.byField, 'Parity by field (template replay vs LLM)');
    console.log(
      `\nAggregate parity: ${(mergedParity.accuracy * 100).toFixed(1)}%, hallucinations: ${mergedParity.hallucinations}`,
    );
  }

  const estimatedFirstRunCost = llmRuns * ESTIMATED_LLM_COST_USD;
  const estimatedTemplateRunCost = 0;
  console.log('\nLayer cost estimate:');
  console.log(`  LLM runs: ${llmRuns} × US$ ${ESTIMATED_LLM_COST_USD.toFixed(3)} = US$ ${estimatedFirstRunCost.toFixed(3)}`);
  console.log(`  Template replays: US$ ${estimatedTemplateRunCost.toFixed(3)}`);
  console.log(`  Real-capture fixtures: ${realFixtures}/${fixtures.length}`);
  console.log(
    `\nProposal induction (LLM layer): ${layerStats.LLM.induced}/${layerStats.LLM.fixtures} fixtures produced a PROPOSED candidate at the configured threshold`,
  );

  const failures = [
    ...mergedAccuracy.failures,
    ...(mergedParity?.failures ?? []),
  ];

  if (failures.length > 0) {
    console.log('\nFailures:');
    for (const failure of failures.slice(0, 20)) {
      console.log(`  - ${failure}`);
    }
    if (failures.length > 20) {
      console.log(`  ... and ${failures.length - 20} more`);
    }
  }

  const accuracyFailed =
    mergedAccuracy.hallucinations > 0 ||
    mergedAccuracy.accuracy < ACCURACY_THRESHOLD;
  const parityFailed =
    mergedParity !== null &&
    (mergedParity.hallucinations > 0 || mergedParity.accuracy < PARITY_THRESHOLD);

  if (accuracyFailed || parityFailed) {
    if (parityFailed) {
      console.error(
        '\nParity gate failed — investigate template induction, not the LLM reference.',
      );
    }
    process.exit(1);
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
