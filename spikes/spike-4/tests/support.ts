import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Page } from '@playwright/test';
// The type of window.spike4 comes from the page code itself.
import type {} from '../src/page.js';

const resultsDir = join(__dirname, '..', 'results');

export function record(name: string, browser: string, data: unknown): void {
  mkdirSync(resultsDir, { recursive: true });
  writeFileSync(join(resultsDir, `${name}.${browser}.json`), `${JSON.stringify(data, null, 2)}\n`);
}

export async function open(page: Page, fresh: boolean): Promise<boolean> {
  await page.goto('/');
  await page.waitForFunction(() => window.spike4?.ready === true);
  return page.evaluate((f) => window.spike4.init(f), fresh);
}
