import { defineConfig, devices, type PlaywrightTestConfig } from '@playwright/test';

import { DEPLOY_PROFILE, type CspProfileName } from './support/csp-profiles.mjs';

const isCi = process.env['CI'] !== undefined;

// Chromium runs on every pull request. Firefox and WebKit run on demand (decision D-05):
//   E2E_BROWSERS=chromium,firefox,webkit npm run e2e
const requested = (process.env['E2E_BROWSERS'] ?? 'chromium').split(',').map((name) => name.trim());
const available = {
  chromium: devices['Desktop Chrome'],
  firefox: devices['Desktop Firefox'],
  webkit: devices['Desktop Safari'],
} as const;
const browsers = requested.filter((name): name is keyof typeof available => name in available);

// E2E_SUITE=app runs the product tests only, E2E_SUITE=validation the compatibility validation
// only. The default runs both. Each needs its build: npm run build, npm run build:validation.
const suite = process.env['E2E_SUITE'] ?? 'all';
const shouldRunApp = suite === 'all' || suite === 'app';
const shouldRunValidation = suite === 'all' || suite === 'validation';
// E2E_SUITE=catalog runs the design system catalog tests only (roadmap phase 07).
const shouldRunCatalog = suite === 'all' || suite === 'catalog';
const CATALOG_PORT = Number(process.env['E2E_CATALOG_PORT'] ?? 4305);

// The validation build is served with each profile on its own port.
const APP_PORT = Number(process.env['E2E_PORT'] ?? 4300);
// The product is served with exactly the headers the deployment uses (customHttp.yml).
const APP_PROFILE: CspProfileName = DEPLOY_PROFILE;
const VALIDATION_PORTS: Readonly<Record<CspProfileName, number>> = {
  P0: 4301,
  P1: 4302,
  P2: 4303,
  P3: 4304,
};
const url = (port: number): string => `http://localhost:${String(port)}`;

type Project = NonNullable<PlaywrightTestConfig['projects']>[number];
type WebServer = Exclude<NonNullable<PlaywrightTestConfig['webServer']>, unknown[]>;

function server(port: number, dist: string, profile: CspProfileName): WebServer {
  return {
    command: 'node support/serve-dist.mjs',
    url: url(port),
    reuseExistingServer: !isCi,
    env: { E2E_PORT: String(port), E2E_DIST: dist, E2E_CSP: profile },
  };
}

const projects: Project[] = [];
const webServer: WebServer[] = [];

if (shouldRunApp) {
  webServer.push(server(APP_PORT, 'web/browser', APP_PROFILE));
  for (const name of browsers) {
    projects.push({
      name,
      testIgnore: ['validation/**', 'catalog/**'],
      use: { ...available[name], baseURL: url(APP_PORT) },
      metadata: { cspProfile: APP_PROFILE },
    });
  }
}

if (shouldRunCatalog) {
  // The catalog is served with the deployment headers, like the product.
  webServer.push(server(CATALOG_PORT, 'catalog/browser', APP_PROFILE));
  for (const name of browsers) {
    projects.push({
      name: `${name}-catalog`,
      testMatch: 'catalog/**/*.spec.ts',
      use: { ...available[name], baseURL: url(CATALOG_PORT) },
      metadata: { cspProfile: APP_PROFILE },
    });
  }
}
if (shouldRunValidation) {
  for (const profile of ['P0', 'P1', 'P2', 'P3'] as const) {
    webServer.push(server(VALIDATION_PORTS[profile], 'validation/browser', profile));
    for (const name of browsers) {
      const use = { ...available[name], baseURL: url(VALIDATION_PORTS[profile]) };
      // The component and storage cases run under the profiles a deployment could use. The strict
      // profile is expected to break styles, so it only runs the policy case that counts violations.
      if (profile !== 'P1') {
        projects.push({
          name: `${name}-validation-${profile}`,
          testMatch: 'validation/**/*.spec.ts',
          testIgnore: 'validation/csp.spec.ts',
          use,
          metadata: { cspProfile: profile },
        });
      }
      projects.push({
        name: `${name}-csp-${profile}`,
        testMatch: 'validation/csp.spec.ts',
        use,
        metadata: { cspProfile: profile },
      });
    }
  }
}

export default defineConfig({
  testDir: '.',
  testMatch: '**/*.spec.ts',
  fullyParallel: true,
  forbidOnly: isCi,
  retries: isCi ? 1 : 0,
  outputDir: '../../test-results',
  reporter: [
    ['list'],
    ...(isCi
      ? ([['html', { open: 'never', outputFolder: '../../playwright-report' }]] as const)
      : []),
    // E2E_JSON=1 writes the results file that tools/evidence turns into the evidence record.
    ...(process.env['E2E_JSON'] === undefined
      ? []
      : ([['json', { outputFile: '../../test-results/results.json' }]] as const)),
  ],
  // Stops the run early when the build has no PrimeNG license key (ADR-0037).
  globalSetup: './support/global-setup.ts',
  use: { trace: 'retain-on-failure' },
  projects,
  webServer,
});
