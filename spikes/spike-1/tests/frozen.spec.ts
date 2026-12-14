import { test } from '@playwright/test';
import { openHarness, record } from './support.js';

const LEASE = { ttlMs: 1000, renewMs: 250, useBroadcast: true, useLocks: false };

test('S1-Q2 (Chromium): does a halted tab block the other tabs\x27 transactions?', async ({ context, browserName }) => {
  test.skip(browserName !== 'chromium', 'Debugger.pause is a Chromium DevTools command');
  test.setTimeout(5 * 60 * 1000);
  const out: Record<string, unknown> = {};
  // writeEveryMs: 100 keeps a read-write transaction in flight most of the time. 3600000 means the
  // frozen tab only renews (one short transaction every 250 ms).
  for (const [name, writeEveryMs] of [
    ['writing', 100],
    ['renewOnly', 3600000],
  ] as const) {
    const trials = [];
    for (let i = 0; i < 10; i += 1) {
      for (const p of context.pages()) await p.close();
      const reset = await context.newPage();
      await openHarness(reset);
      await reset.evaluate(() => window.spike.resetAll());
      await reset.close();
      const a = await context.newPage();
      await openHarness(a);
      await a.evaluate(([o, w]) => window.spike.startLease('sync', 'A', o, w), [LEASE, writeEveryMs] as const);
      await a.waitForTimeout(400);
      const b = await context.newPage();
      await openHarness(b);
      await b.evaluate((o) => window.spike.startLease('sync', 'B', o, 100), LEASE);
      await b.waitForTimeout(300 + i * 37);
      const cdp = await context.newCDPSession(a);
      await cdp.send('Debugger.enable');
      await cdp.send('Debugger.pause');
      await a.waitForTimeout(150);
      const probe = await b.evaluate(() => window.spike.probeRead(3000));
      await b.waitForTimeout(1500);
      const probe2 = await b.evaluate(() => window.spike.probeRead(3000));
      const expiry = (p: typeof probe): number => ('lease' in p ? (p.lease?.expiresAt ?? 0) : 0);
      const renewedWhileFrozen = expiry(probe2) > expiry(probe);
      const aState = await Promise.race([
        a.evaluate(() => document.visibilityState).catch((e: unknown) => `error ${String(e).slice(0, 60)}`),
        new Promise<string>((r) => setTimeout(() => r('no answer in 1 s'), 1000)),
      ]);
      const bLeader = await b.evaluate(() => window.spike.leaseState()?.leader ?? false);
      await cdp.send('Debugger.resume');
      const aWrite = await a.evaluate(() => window.spike.writeNow());
      await b.waitForTimeout(800);
      const bLeaderAfterThaw = await b.evaluate(() => window.spike.leaseState()?.leader ?? false);
      const fencing = await b.evaluate(() => window.spike.fencing('sync'));
      trials.push({ renewedWhileFrozen, aState, probe: probe.outcome, probeMs: Math.round(probe.ms), bLeader, aWrite, bLeaderAfterThaw, fencing });
    }
    out[name] = trials;
  }
  record('frozen-tab', browserName, out);
});
