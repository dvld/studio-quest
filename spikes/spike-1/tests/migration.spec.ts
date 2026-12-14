import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { openHarness, record } from './support.js';

async function freshPage(context: BrowserContext): Promise<Page> {
  for (const p of context.pages()) await p.close();
  const page = await context.newPage();
  await openHarness(page);
  await page.evaluate(() => window.spike.resetAll());
  return page;
}

test.describe('Spike 1, Q5: schema migration with pending operations (BR-SYN-006)', () => {
  test('S1-AC2: upgrading v1 to v2 keeps every pending operation', async ({ context, browserName }) => {
    const page = await freshPage(context);
    const seeded = await page.evaluate(() => window.spike.seedOutbox('m', 250));
    const result = await page.evaluate(() => window.spike.upgradeTo2('m'));
    record('migration-ok', browserName, { seeded, result });
    expect(seeded).toBe(250);
    expect(result).toMatchObject({ ok: true, version: 2, outbox: 250, transformed: 250, hasStatusIndex: true });
  });

  test('S1-AC2: a failed upgrade leaves the previous version and data readable', async ({ context, browserName }) => {
    const page = await freshPage(context);
    await page.evaluate(() => window.spike.seedOutbox('m', 250));
    const failed = await page.evaluate(() => window.spike.upgradeTo2('m', 120));
    const after = await page.evaluate(() => window.spike.inspect('m'));
    const retried = await page.evaluate(() => window.spike.upgradeTo2('m'));
    record('migration-failure', browserName, { failed, after, retried });
    expect(failed.ok).toBe(false);
    expect(after).toEqual({ version: 1, outbox: 250, transformed: 0 });
    expect(retried).toMatchObject({ ok: true, version: 2, outbox: 250, transformed: 250 });
  });

  test('S1-Q5: closing the tab during an upgrade leaves the previous version intact', async ({
    context,
    browserName,
  }) => {
    test.setTimeout(15 * 60 * 1000);
    const N = 20000;
    // How long the full upgrade takes, so the close delays below fall inside it.
    const timing = await freshPage(context);
    await timing.evaluate((n) => window.spike.seedOutbox('m', n), N);
    const full = await timing.evaluate(() => window.spike.upgradeTo2('m'));
    const trials = [];
    for (const delay of [10, 25, 50, 100, 200, 300, 500, 800, 1200, 1600]) {
      const page = await freshPage(context);
      await page.evaluate((n) => window.spike.seedOutbox('m', n), N);
      // Start the upgrade, then close the tab while the cursor may still be rewriting entries.
      void page.evaluate(() => window.spike.upgradeTo2('m')).catch(() => undefined);
      await page.waitForTimeout(delay);
      await page.close({ runBeforeUnload: false });
      const check = await context.newPage();
      await openHarness(check);
      const after = await check.evaluate(() => window.spike.inspect('m'));
      await check.close();
      const outcome =
        after.version === 2 && after.transformed === N
          ? 'complete'
          : after.version === 1 && after.transformed === 0
            ? 'untouched'
            : 'partial';
      trials.push({ delayMs: delay, outcome, ...after });
    }
    record('migration-interrupted', browserName, { entries: N, fullUpgradeMs: 'ms' in full ? full.ms : null, trials });
    // Either the upgrade finished completely or not at all. Never half.
    for (const t of trials) {
      expect(t.outbox).toBe(N);
      expect(t.outcome).not.toBe('partial');
    }
  });

  test('S1-Q5: another tab holding a v1 connection', async ({ context, browserName }) => {
    const setup = await freshPage(context);
    await setup.evaluate(() => window.spike.seedOutbox('m', 100));
    await setup.evaluate(() => window.spike.closeAll());

    // A polite old tab closes its connection on versionchange, so the upgrade proceeds.
    const polite = await context.newPage();
    await openHarness(polite);
    await polite.evaluate(() => window.spike.holdV1('m', true));
    const upgrader = await context.newPage();
    await openHarness(upgrader);
    const withPolite = await upgrader.evaluate(() => window.spike.openV2Observed('m', 3000));
    // Old code opening the newer database afterwards.
    const oldCodeOpens = await polite.evaluate(() => window.spike.openOldVersion('m'));
    record('migration-old-tab', browserName, { withPolite, oldCodeOpens });
    expect(withPolite.outcome).toBe(2);
    expect(oldCodeOpens).toBe('VersionError');
  });

  test('S1-Q5: a stubborn old tab blocks the upgrade until it closes', async ({ context, browserName }) => {
    const setup = await freshPage(context);
    await setup.evaluate(() => window.spike.seedOutbox('m', 100));
    await setup.evaluate(() => window.spike.closeAll());
    const stubborn = await context.newPage();
    await openHarness(stubborn);
    await stubborn.evaluate(() => window.spike.holdV1('m', false));
    const upgrader = await context.newPage();
    await openHarness(upgrader);
    const blocked = await upgrader.evaluate(() => window.spike.openV2Observed('m', 2000));
    await stubborn.close();
    await upgrader.waitForTimeout(500);
    const after = await upgrader.evaluate(() => window.spike.inspect('m'));
    record('migration-blocked', browserName, { blocked, afterOldTabClosed: after });
    expect(blocked.blocked).toBe(true);
    expect(blocked.outcome).toBe('timeout');
    // The pending open completes once the old connection goes away.
    expect(after.version).toBe(2);
    expect(after.outbox).toBe(100);
  });
});
