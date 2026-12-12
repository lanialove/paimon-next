import { defineConfig } from '@playwright/test';
import { NEXT_URL } from './e2e/config';

// Public UI with deterministic HTTP responses. The full suite also uses a real backend.
export default defineConfig({
  testDir: './e2e',
  testMatch: '**/public.spec.ts',
  workers: 3,
  use: { baseURL: NEXT_URL, reducedMotion: 'reduce', screenshot: 'only-on-failure' },
  projects: (['chromium', 'firefox', 'webkit'] as const).flatMap(browserName =>
    [1440, 390].map(width => ({
      name: browserName + '-' + width,
      use: {
        browserName, viewport: { width, height: width === 390 ? 844 : 900 },
        launchOptions: browserName === 'firefox'
          ? { firefoxUserPrefs: { 'network.proxy.no_proxies_on': 'localhost, 127.0.0.1, ::1' } }
          : {},
      },
    }))),
  webServer: {
    command: 'npm run preview -- --port 5178 --strictPort',
    url: NEXT_URL,
    reuseExistingServer: false,
  },
});
