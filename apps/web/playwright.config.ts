import { defineConfig, devices } from '@playwright/test';

/**
 * End-to-end tests run against a production build (`next start`) backed by the in-memory store and
 * development identities. They never touch Firebase, Daraja, WhatsApp or email providers.
 */
const PORT = Number(process.env.E2E_PORT ?? 3100);
const BASE = `http://localhost:${PORT}`;
/** Locally, E2E_CHANNEL=msedge|chrome reuses an installed browser; CI installs Playwright's Chromium. */
const channel = process.env.E2E_CHANNEL || undefined;

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1, // one shared in-memory store
  retries: process.env.CI ? 1 : 0,
  timeout: 60_000,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }], ['json', { outputFile: 'e2e-results.json' }]] : 'list',
  use: { baseURL: BASE, trace: 'retain-on-failure' },
  projects: [
    { name: 'desktop-chromium', use: { ...devices['Desktop Chrome'], channel } },
    { name: 'mobile-chromium', use: { ...devices['Pixel 7'], channel }, testMatch: /discovery\.spec/ },
  ],
  webServer: {
    command: `node ../../node_modules/next/dist/bin/next start --port ${PORT}`,
    url: `${BASE}/api/health`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
    env: {
      APP_ENV: 'test', DATA_STORE: 'memory', DEV_AUTH_ENABLED: 'true', NEXT_PUBLIC_DEV_AUTH: 'true',
      NEXT_PUBLIC_SITE_URL: BASE, PAYMENTS_ENABLED: 'false',
    },
  },
});

// NOTE: the app must be built with the same public flags, e.g.
//   APP_ENV=test NEXT_PUBLIC_DEV_AUTH=true NEXT_PUBLIC_SITE_URL=http://localhost:3100 next build
// Never ship a build with NEXT_PUBLIC_DEV_AUTH=true; the server also refuses dev identities outside development/test.
