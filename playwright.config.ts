import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests/e2e',
  snapshotPathTemplate: 'tests/e2e/__snapshots__/{arg}{ext}',
  timeout: 30_000,
  expect: { timeout: 5_000, toHaveScreenshot: { maxDiffPixelRatio: 0.08 } },
  use: { baseURL: 'http://127.0.0.1:5174', trace: 'retain-on-failure' },
  webServer: {
    command: 'npm run db:migrate:local && npm run dev -- --host 127.0.0.1 --port 5174',
    url: 'http://127.0.0.1:5174',
    reuseExistingServer: false,
    env: {
      BETTER_AUTH_SECRET: 'e2e-secret-e2e-secret-e2e-secret-1234',
      BETTER_AUTH_URL: 'http://127.0.0.1:5174',
      APP_ORIGIN: 'http://127.0.0.1:5174',
      CLOUDFLARE_INCLUDE_PROCESS_ENV: 'true'
    }
  },
  projects: [
    { name: 'iphone', use: { ...devices['iPhone 15'] } },
    { name: 'ipad', use: { ...devices['iPad Pro 11'] } },
    {
      name: 'desktop',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 1000 } }
    }
  ]
});
