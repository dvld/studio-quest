import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

// Playwright compiles this file as CommonJS, so __dirname is available and import.meta is not.
const generated = join(
  __dirname,
  '..',
  '..',
  '..',
  'apps/web/src/app/core/config/runtime-config.generated.ts',
);

/**
 * The suite tests the deployed configuration, which is always licensed. A build without the
 * PrimeNG key adds PrimeNG's license banner, whose inline style attributes the content security
 * policy blocks (ADR-0037). Every test would then fail on a policy violation, so stop early with
 * one clear message instead. The build writes this file in its prebuild step (ADR-0032).
 */
export default function globalSetup(): void {
  const text = existsSync(generated) ? readFileSync(generated, 'utf8') : '';
  if (/primeLicenseKey:\s*"[^"]+"/.test(text)) return;
  throw new Error(
    'The build has no PrimeNG license key. Put PRIMENG_LICENSE_KEY in apps/web/.env.local, or set ' +
      'it in the environment (in CI, the repository variable), then rebuild with npm run build and ' +
      'npm run build:validation (ADR-0032, ADR-0037).',
  );
}
