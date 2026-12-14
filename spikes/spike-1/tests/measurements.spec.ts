import { expect, test } from '@playwright/test';
import { openHarness, record } from './support.js';

test.describe('Spike 1 measurements', () => {
  test('S1-Q4: quota, usage and the persistent storage request', async ({ page, browserName }) => {
    await openHarness(page);
    await page.evaluate(() => window.spike.resetAll());
    const empty = await page.evaluate(() => window.spike.storageInfo());
    await page.evaluate(() => window.spike.seedOutbox('main', 10000));
    const filled = await page.evaluate(() => window.spike.storageInfo());
    record('storage', browserName, { empty, after10000Operations: filled });
    expect(filled.usage ?? 0).toBeGreaterThanOrEqual(empty.usage ?? 0);
  });

  test('S1-AC6: heartbeat writes with 10,000 pending operations stay under the agreed threshold (BR-TMR-007)', async ({
    page,
    browserName,
  }) => {
    test.setTimeout(10 * 60 * 1000);
    await openHarness(page);
    await page.evaluate(() => window.spike.resetAll());
    await page.evaluate(() => window.spike.seedOutbox('main', 10000));
    // Accelerated: 300 writes 100 ms apart is a stricter load than one write every 15 seconds.
    const accelerated = await page.evaluate(() => window.spike.heartbeatBench(100, 300));
    // The agreed interval itself, for a short sample.
    const atInterval = await page.evaluate(() => window.spike.heartbeatBench(15000, 8));
    record('heartbeat', browserName, { thresholdP95Ms: 10, thresholdLongTaskMs: 50, accelerated, atInterval });
    expect(accelerated.outbox).toBe(10000);
    expect(accelerated.heartbeat.p95).toBeLessThan(10);
    expect(atInterval.heartbeat.p95).toBeLessThan(10);
    expect(accelerated.longTasksOver50).toBe(0);
    expect(atInterval.longTasksOver50).toBe(0);
  });

  test('S1-Q6: large outbox operations (10,000 entries)', async ({ page, browserName }) => {
    test.setTimeout(5 * 60 * 1000);
    await openHarness(page);
    await page.evaluate(() => window.spike.resetAll());
    const result = await page.evaluate(() => window.spike.outboxBench(10000));
    record('outbox', browserName, result);
    expect(result.count).toBe(10000);
    expect(result.ordered).toBe(true);
    expect(result.remaining).toBe(9000);
  });

  test('S1-Q7: the record codec fits without changing callers, and its cost', async ({ page, browserName }) => {
    test.setTimeout(5 * 60 * 1000);
    await openHarness(page);
    await page.evaluate(() => window.spike.resetAll());
    const result = await page.evaluate(() => window.spike.codecBench(1000));
    record('codec', browserName, result);
    for (const r of Object.values(result.results) as { roundTrip: boolean }[]) expect(r.roundTrip).toBe(true);
    // Awaiting WebCrypto inside a transaction: engine-dependent (recorded, not asserted).
    expect(['committed', 'TransactionInactiveError']).toContain(result.awaitedInsideTransaction['aes-gcm']);
    expect(result.invariantsAfter.entitiesWithoutOutbox + result.invariantsAfter.outboxWithoutEntity).toBe(0);
  });

  test('S1-AC5: accounts are isolated and deleting one leaves the other intact (ENG-SEC-052)', async ({
    page,
    browserName,
  }) => {
    await openHarness(page);
    await page.evaluate(() => window.spike.resetAll());
    const result = await page.evaluate(() => window.spike.accountScenario());
    record('accounts', browserName, result);
    expect(result.isolated).toBe(true);
    expect(result.afterCrash.registry).toContainEqual({ account: 'a', state: 'deleting' });
    expect(result.recovered).toEqual(['a']);
    expect(result.after.registry).toEqual([{ account: 'b', state: 'active' }]);
    expect(result.bCount).toBe(30);
    if (result.after.databases) expect(result.after.databases).not.toContain('sq-spike1:a');
  });
});
