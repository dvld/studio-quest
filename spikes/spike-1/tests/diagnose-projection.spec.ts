import { expect, test } from '@playwright/test';
import fc from 'fast-check';
import { openHarness, record } from './support.js';

test('S1-Q1 diagnosis: timer event plus projection, without and with interruptions', async ({ context, browserName }) => {
  test.setTimeout(20 * 60 * 1000);
  // Part 1: no interruption at all.
  let page = await context.newPage();
  await openHarness(page);
  await page.evaluate(() => window.spike.resetAll());
  await page.evaluate(() => window.spike.startWriteLoop('main', 'mixed', 20));
  await page.waitForTimeout(5000);
  const quiet = {
    writes: await page.evaluate(() => window.spike.loopWrites()),
    errors: await page.evaluate(() => window.spike.loopErrors()),
    invariants: await page.evaluate(() => window.spike.invariants('main')),
  };
  await page.close();

  // Part 2: interruptions, each occurrence counted once.
  const count = Number(process.env['SPIKE_DIAG_KILLS'] ?? 200);
  const plan = fc.sample(fc.integer({ min: 1, max: 120 }), { numRuns: count, seed: 20261213 });
  const occurrences: unknown[] = [];
  page = await context.newPage();
  await openHarness(page);
  await page.evaluate(() => window.spike.resetAll());
  for (let i = 0; i < count; i += 1) {
    await page.evaluate(() => window.spike.startWriteLoop('main', 'mixed', 20));
    await page.waitForTimeout(plan[i] ?? 10);
    const errorsBefore = await page.evaluate(() => window.spike.loopErrors()).catch(() => ['(page gone)']);
    await page.close({ runBeforeUnload: false });
    page = await context.newPage();
    await openHarness(page);
    const inv = await page.evaluate(() => window.spike.invariants('main'));
    const bad = inv.entitiesWithoutOutbox + inv.outboxWithoutEntity + inv.projectionMismatches;
    if (bad > 0 || errorsBefore.length > 0) {
      occurrences.push({ iteration: i, delayMs: plan[i], errorsBefore, ...inv });
      await page.evaluate(() => window.spike.resetAll());
    }
  }
  await page.close();
  record('diagnose-projection', browserName, { quiet, interruptions: count, occurrences });
  expect(quiet.errors).toEqual([]);
});
