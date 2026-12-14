import { expect, test, type BrowserContext } from '@playwright/test';
import fc from 'fast-check';
import { openHarness, record } from './support.js';

const KILLS = Number(process.env['SPIKE_KILLS'] ?? 1000);
const SEED_OFFSET = Number(process.env['SPIKE_SEED_OFFSET'] ?? 0);
const SUFFIX = SEED_OFFSET === 0 ? '' : `-seed+${String(SEED_OFFSET)}`;

async function run(context: BrowserContext, mode: 'commit' | 'combined', seed: number) {
  const plan = fc.sample(fc.integer({ min: 1, max: 120 }), { numRuns: KILLS, seed });
  const occurrences: unknown[] = [];
  let writes = 0;
  let page = await context.newPage();
  await openHarness(page);
  await page.evaluate(() => window.spike.resetAll());
  for (let i = 0; i < KILLS; i += 1) {
    await page.evaluate((m) => window.spike.startWriteLoop('main', m, 20), mode);
    await page.waitForTimeout(plan[i] ?? 10);
    writes += await page.evaluate(() => window.spike.loopWrites()).catch(() => 0);
    await page.close({ runBeforeUnload: false });
    page = await context.newPage();
    await openHarness(page);
    // Only small numbers cross back to the test (an earlier version hit Playwright's size limit).
    const check = await page.evaluate(async (m) => {
      const c = await window.spike.ackCheck('main', m);
      const layout = c.layout;
      const missing =
        'missingOps' in layout ? layout.missingOps : layout.entitiesWithoutOutbox + layout.outboxWithoutEntity;
      let size = -1;
      try {
        size = JSON.stringify(c).length;
      } catch {
        size = -2;
      }
      return { missing, lostAcknowledged: c.lostAcknowledged, resultSize: size };
    }, mode);
    const missing = check.missing;
    if (check.resultSize > 100000) occurrences.push({ iteration: i, largeResult: check.resultSize });
    if (missing > 0 || check.lostAcknowledged > 0) {
      occurrences.push({ iteration: i, delayMs: plan[i], ...check });
      await page.evaluate(() => window.spike.resetAll());
    } else if (i % 50 === 49) await page.evaluate(() => window.spike.resetAll());
  }
  await page.close();
  return { seed, kills: KILLS, writes, violating: occurrences.length, occurrences };
}

test.describe('Spike 1, Q1: alternatives for the Firefox partial commit (BR-SYN-001, BR-SYN-002)', () => {
  test('S1-Q1: explicit commit() after issuing both writes', async ({ context, browserName }) => {
    test.setTimeout(120 * 60 * 1000);
    const result = await run(context, 'commit', 20261230 + SEED_OFFSET);
    record(`alternative-commit${SUFFIX}`, browserName, result);
    expect(result.violating).toBe(0);
  });

  test('S1-Q1: entity and pending operations in one record (one put)', async ({ context, browserName }) => {
    test.setTimeout(120 * 60 * 1000);
    const result = await run(context, 'combined', 20261231 + SEED_OFFSET);
    record(`alternative-combined${SUFFIX}`, browserName, result);
    expect(result.violating).toBe(0);
  });
});
