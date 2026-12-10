import { resolve } from 'node:path';

export const BACKEND_DIR = process.env.E2E_BACKEND_DIR ?? resolve(process.cwd(), '../muurrchik_tg_bot');
export const POSTGRES_DSN = process.env.TEST_POSTGRES_DSN
  ?? 'host=localhost port=5432 dbname=test_bot_ci user=bot_user password=bot_password';
export const BACKEND_URL = 'http://localhost:8010';
export const STAFF_URL = 'http://localhost:5177';
export const NEXT_URL = 'http://localhost:5178';
