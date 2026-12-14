import { test } from '@playwright/test';
import { openHarness, record } from './support.js';

const LEASE = { ttlMs: 1000, renewMs: 250, useBroadcast: true, useLocks: false };

test('S1-Q3: a transaction started in pagehide and the other tabs', async ({ context, browserName }) => {
  test.setTimeout(15 * 60 * 1000);
  const waitMs = Number(process.env['SPIKE_PAGEHIDE_WAIT_MS'] ?? 180000);
  const trials = [];
  for (let i = 0; i < 2; i += 1) {
    for (const p of context.pages()) await p.close();
    const reset = await context.newPage();
    await openHarness(reset);
    await reset.evaluate(() => window.spike.resetAll());
    await reset.close();
    const a = await context.newPage();
    await openHarness(a);
    await a.evaluate((o) => window.spike.startLease('sync', 'A', o, 100), LEASE);
    await a.waitForTimeout(400);
    const b = await context.newPage();
    await openHarness(b);
    await b.evaluate((o) => window.spike.startLease('sync', 'B', o, 100), LEASE);
    await b.waitForTimeout(300);
    const closedAt = Date.now();
    await a.close({ runBeforeUnload: true });
    const read = await b.evaluate(() => window.spike.probeRead(2000));
    await b.waitForTimeout(1500);
    const read2 = await b.evaluate(() => window.spike.probeRead(2000));
    const lease = (p: typeof read) => ('lease' in p ? p.lease : undefined);
    const aStillRenewing =
      lease(read2)?.owner === 'A' && (lease(read2)?.expiresAt ?? 0) > (lease(read)?.expiresAt ?? 0);
    const aPageClosed = a.isClosed();
    const pagesOpen = context.pages().length;
    // A read-write transaction on an untouched store, then on the lease store.
    const write = await b.evaluate(() => window.spike.probeWrite(3000));
    let takeoverMs = -1;
    while (Date.now() - closedAt < waitMs) {
      if ((await b.evaluate(() => window.spike.leaseState()?.leader)) === true) {
        takeoverMs = Date.now() - closedAt;
        break;
      }
      await b.waitForTimeout(250);
    }
    // A brand-new tab after the wait: is the lease store still blocked?
    const c = await context.newPage();
    await openHarness(c);
    const freshTabWrite = await c.evaluate(() => window.spike.probeWrite(3000));
    trials.push({ aStillRenewing, aPageClosed, pagesOpen, read: read.outcome, write: write.outcome, takeoverMs, waitedMs: waitMs, freshTabWrite: freshTabWrite.outcome });
  }
  record('pagehide-transaction', browserName, { trials });
});
