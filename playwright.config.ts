import { defineConfig } from '@playwright/test';
import { BACKEND_DIR, BACKEND_URL, NEXT_URL, POSTGRES_DSN, PYTHON, STAFF_URL } from './e2e/config';

export default defineConfig({
  testDir: './e2e',
  testMatch: '**/*.spec.ts',
  globalSetup: './e2e/globalSetup.ts',
  fullyParallel: false,
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  timeout: 45_000,
  expect: { timeout: 10_000 },
  reporter: process.env.CI ? [['line'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: STAFF_URL,
    browserName: 'chromium',
    channel: process.env.PLAYWRIGHT_CHANNEL || undefined,
    viewport: { width: 1440, height: 1000 },
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  webServer: [
    {
      command: `"${PYTHON}" -c "import tests.postgres_support; import uvicorn; from web.app import create_app; uvicorn.run(create_app(), host='127.0.0.1', port=8010, log_level='warning')"`,
      cwd: BACKEND_DIR,
      url: `${BACKEND_URL}/api/staff/auth/session`,
      env: { TEST_POSTGRES_DSN: POSTGRES_DSN, PYTHONIOENCODING: 'utf-8' },
      reuseExistingServer: false,
      timeout: 60_000,
    },
    {
      command: 'npm run build:staff && npm run preview:staff -- --port 5177 --strictPort --config e2e/vite.config.ts',
      url: STAFF_URL,
      reuseExistingServer: false,
      timeout: 60_000,
    },
    {
      command: 'npm run build && npm run preview -- --port 5178 --strictPort --config e2e/vite.config.ts',
      url: NEXT_URL,
      reuseExistingServer: false,
      timeout: 60_000,
      env: { VITE_API_BASE_URL: '/api/v1' },
    },
  ],
});
