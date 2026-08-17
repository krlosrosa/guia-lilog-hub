import { config } from 'dotenv';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const backendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

for (const name of ['.env.local', '.env']) {
  const envPath = path.join(backendRoot, name);
  if (existsSync(envPath)) {
    config({ path: envPath, override: true });
    break;
  }
}
