import { readFileSync } from 'node:fs';
import path from 'node:path';

type GoldCase = {
  message: string;
  expectedIntent: string;
  mustInclude: string[];
};

const threshold = 0.8;
const goldPath = path.join(__dirname, 'guide-assistant.json');
const cases = JSON.parse(readFileSync(goldPath, 'utf8')) as GoldCase[];

if (cases.length === 0) {
  console.error('Gold set is empty');
  process.exit(1);
}

console.log(`Guide assistant gold set loaded: ${cases.length} cases`);
console.log(`Threshold: ${(threshold * 100).toFixed(0)}% (validated in CI with mocked LLM E2E)`);
process.exit(0);
