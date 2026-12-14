import { expect, test } from '@playwright/test';
import { openHarness } from './support.js';

test('harness loads and writes atomically', async ({ page, browserName }) => {
  await openHarness(page);
  await page.evaluate(() => window.spike.resetAll());
  const hasLocks = await page.evaluate(() => 'locks' in navigator && navigator.locks !== undefined);
  expect(hasLocks).toBe(false);
  await page.evaluate(() => window.spike.startWriteLoop('main', 'atomic', 10));
  await page.waitForTimeout(300);
  const inv = await page.evaluate(() => window.spike.invariants('main'));
  console.log(browserName, JSON.stringify(inv));
  expect(inv.entitiesWithoutOutbox).toBe(0);
});
