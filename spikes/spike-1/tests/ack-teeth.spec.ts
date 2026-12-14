import { expect, test } from '@playwright/test';
import { openHarness, record } from './support.js';

test('S1-Q1: the acknowledgement oracle sees acknowledgements and catches a lost write', async ({ page, browserName }) => {
  await openHarness(page);
  await page.evaluate(() => window.spike.resetAll());
  await page.evaluate(() => window.spike.startWriteLoop('main', 'combined', 5));
  await page.waitForTimeout(300);
  await page.close();
  const check = await page.context().newPage();
  await openHarness(check);
  const acks = await check.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('sq-ack:combined:')).length);
  const clean = await check.evaluate(() => window.spike.ackCheck('main', 'combined'));
  // Simulate a lost write: claim an acknowledgement newer than anything stored.
  await check.evaluate(() => localStorage.setItem('sq-ack:combined:e0', '999999'));
  const tampered = await check.evaluate(() => window.spike.ackCheck('main', 'combined'));
  record('ack-teeth', browserName, { acks, clean, tampered });
  expect(acks).toBeGreaterThan(0);
  expect(clean.lostAcknowledged).toBe(0);
  expect(tampered.lostAcknowledged).toBe(1);
});
