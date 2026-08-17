#!/usr/bin/env node
/**
 * Foundation smoke test — maps to techspec.md "Verificação da Fundação".
 * Set SKIP_UAT=1 to skip Docker compose steps (e.g. Docker Desktop off).
 */
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function run(label, command, args, options = {}) {
  console.log(`\n==> ${label}`);
  const result = spawnSync(command, args, {
    cwd: root,
    stdio: 'inherit',
    shell: process.platform === 'win32',
    ...options,
  });
  if (result.status !== 0) {
    console.error(`FAILED: ${label} (exit ${result.status ?? 'signal'})`);
    process.exit(result.status ?? 1);
  }
}

function warnExternalEnv() {
  const backendEnv = path.join(root, 'backend', '.env.local');
  const backendEnvUat = path.join(root, 'backend', '.env.uat');
  if (!existsSync(backendEnv) && !existsSync(backendEnvUat)) {
    console.warn(
      'WARN: backend/.env.local or .env.uat not found — copy from .env.*.example before dev/uat against real Postgres/Redis.',
    );
    return false;
  }
  return existsSync(backendEnv);
}

const hasBackendLocalEnv = warnExternalEnv();

if (hasBackendLocalEnv) {
  run('backend db:check-schema', 'npm', [
    '--prefix',
    'backend',
    'run',
    'db:check-schema',
  ]);
}

run('install:all', 'npm', ['run', 'install:all']);
run('ci:lint', 'npm', ['run', 'ci:lint']);
run('ci:typecheck', 'npm', ['run', 'ci:typecheck']);
run('ci:test', 'npm', ['run', 'ci:test']);
run('ci:build', 'npm', ['run', 'ci:build']);

if (process.env.SKIP_UAT === '1') {
  console.log('\nSKIP_UAT=1 — skipping docker compose uat steps.');
} else {
  const dockerCheck = spawnSync('docker', ['info'], {
    cwd: root,
    stdio: 'ignore',
    shell: process.platform === 'win32',
  });
  if (dockerCheck.status !== 0) {
    console.warn(
      'WARN: Docker unavailable — skipping uat up/down (set SKIP_UAT=1 to silence).',
    );
  } else {
    for (const envFile of [
      path.join(root, 'backend', '.env.uat'),
      path.join(root, 'admin', '.env.uat'),
      path.join(root, 'pwa', '.env.uat'),
    ]) {
      if (!existsSync(envFile)) {
        console.warn(
          `WARN: ${path.relative(root, envFile)} missing — uat may fail until copied from .env.uat.example`,
        );
      }
    }
    run('uat up', 'npm', ['run', 'uat']);
    run('uat down', 'npm', ['run', 'uat:down']);
  }
}

console.log('\nSmoke foundation: OK (core CI gates passed).');
