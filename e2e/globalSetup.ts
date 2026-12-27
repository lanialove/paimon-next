import { spawnSync } from 'node:child_process';
import { BACKEND_DIR, POSTGRES_DSN, PYTHON } from './config';

export default function globalSetup() {
  const result = spawnSync(PYTHON, ['e2e/seed_staff.py'], {
    cwd: process.cwd(),
    env: { ...process.env, E2E_BACKEND_DIR: BACKEND_DIR, TEST_POSTGRES_DSN: POSTGRES_DSN },
    stdio: 'inherit',
  });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`Не удалось подготовить E2E БД: код ${result.status}`);
}
