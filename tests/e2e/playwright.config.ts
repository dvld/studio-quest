import { defineConfig, devices } from '@playwright/test';

const port = Number(process.env['E2E_PORT'] ?? 4300);
const baseURL = `http://localhost:${String(port)}`;
const isCi = process.env['CI'] !== undefined;

// Chromium runs on every pull request. Firefox and WebKit run on demand (decision D-05):
//   E2E_BROWSERS=chromium,firefox,webkit npm run e2e
const requested = (process.env['E2E_BROWSERS'] ?? 'chromium').split(',').map((name) => name.trim());
const available = {
  chromium: devices['Desktop Chrome'],
  firefox: devices['Desktop Firefox'],
  webkit: devices['Desktop Safari'],
} as const;

export default defineConfig({
  testDir: '.',
  testMatch: '**/*.spec.ts',
  fullyParallel: true,
  forbidOnly: isCi,
  retries: isCi ? 1 : 0,
  outputDir: '../../test-results',
  reporter: isCi
    ? [['list'], ['html', { open: 'never', outputFolder: '../../playwright-report' }]]
    : 'list',
  use: {
    baseURL,
    trace: 'retain-on-failure',
  },
  projects: requested
    .filter((name): name is keyof typeof available => name in available)
    .map((name) => ({ name, use: { ...available[name] } })),
  // The production build is served as it would be deployed. Build first: npm run build.
  webServer: {
    command: 'node support/serve-dist.mjs',
    url: baseURL,
    reuseExistingServer: !isCi,
    env: { E2E_PORT: String(port) },
  },
});
