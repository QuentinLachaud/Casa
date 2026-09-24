import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cloudflareTest, readD1Migrations } from '@cloudflare/vitest-plugin';
import { defineConfig } from 'vitest/config';

const root = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  plugins: [
    cloudflareTest(async () => ({
      wrangler: { configPath: './wrangler.test.jsonc' },
      miniflare: {
        bindings: {
          BETTER_AUTH_SECRET: 'test-secret-test-secret-test-secret-1234',
          CASA_CONFIRMATION_SECRET: 'confirm-secret-confirm-secret-1234',
          BETTER_AUTH_URL: 'http://localhost',
          APP_ORIGIN: 'http://localhost',
          TEST_MIGRATIONS: await readD1Migrations(path.join(root, 'migrations'))
        }
      }
    }))
  ],
  test: {
    include: ['tests/worker/**/*.test.ts'],
    setupFiles: ['./tests/worker/setup.ts']
  }
});
