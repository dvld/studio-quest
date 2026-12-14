import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Page } from '@playwright/test';

const resultsDir = join(__dirname, '..', 'results');

/** Writes one measurement record per test and browser into spikes/spike-1/results. */
export function record(name: string, browser: string, data: unknown): void {
  mkdirSync(resultsDir, { recursive: true });
  writeFileSync(join(resultsDir, `${name}.${browser}.json`), `${JSON.stringify(data, null, 2)}\n`);
}

export async function openHarness(page: Page, disableWebLocks = true): Promise<void> {
  if (disableWebLocks) {
    await page.addInitScript(() => {
      // Acceptance criteria require coordination to work without the Web Locks API.
      Object.defineProperty(navigator, 'locks', { value: undefined, configurable: true });
      delete (Navigator.prototype as unknown as Record<string, unknown>)['locks'];
    });
  }
  await page.goto('/');
  await page.waitForFunction(() => window.spike?.ready === true);
}
