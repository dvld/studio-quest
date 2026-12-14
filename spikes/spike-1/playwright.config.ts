import { defineConfig, devices } from '@playwright/test';

const port = 4410;
const requested = (process.env['SPIKE_BROWSERS'] ?? 'chromium,firefox,webkit').split(',');
const all = {
  chromium: devices['Desktop Chrome'],
  firefox: devices['Desktop Firefox'],
  webkit: devices['Desktop Safari'],
} as const;

export default defineConfig({
  testDir: './tests',
  fullyParallel: false,
  workers: 3,
  timeout: 30 * 60 * 1000,
  reporter: [['list']],
  outputDir: '../../test-results/spike-1',
  use: { baseURL: `http://localhost:${String(port)}` },
  projects: requested
    .filter((n): n is keyof typeof all => n in all)
    .map((name) => ({ name, use: { ...all[name] } })),
  webServer: {
    command: 'node serve.mjs',
    url: `http://localhost:${String(port)}`,
    reuseExistingServer: true,
    env: { SPIKE_PORT: String(port) },
  },
});
