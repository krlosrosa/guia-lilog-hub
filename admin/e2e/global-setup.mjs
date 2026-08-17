import { execSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const adminRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const backendRoot = path.resolve(adminRoot, '../backend');

export default async function globalSetup() {
  execSync('npm run db:seed', {
    cwd: backendRoot,
    stdio: 'inherit',
  });
}
