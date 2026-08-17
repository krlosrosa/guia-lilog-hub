import { spawnSync } from 'node:child_process';

const gitCheck = spawnSync('git', ['--version'], {
  stdio: 'ignore',
  shell: process.platform === 'win32',
});

if (gitCheck.status !== 0) {
  console.warn('prepare: git not available — skipping lefthook install');
  process.exit(0);
}

const result = spawnSync('npx', ['lefthook', 'install'], {
  stdio: 'inherit',
  shell: process.platform === 'win32',
});

process.exit(result.status ?? 1);
