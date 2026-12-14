import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import fc from 'fast-check';
import { openHarness, record } from './support.js';

const SEQUENCES = Number(process.env['SPIKE_LEASE_SEQUENCES'] ?? 10);
const STEPS = Number(process.env['SPIKE_LEASE_STEPS'] ?? 40);
const SEED = 20261220;
const LEASE = { ttlMs: 1000, renewMs: 250, useBroadcast: true, useLocks: false };

async function tab(context: BrowserContext, owner: string, options = LEASE, locks = false): Promise<Page> {
  const page = await context.newPage();
  await openHarness(page, !locks);
  await page.evaluate(([o, opts]) => window.spike.startLease('sync', o, opts, 100), [owner, options] as const);
  return page;
}

async function freshDatabase(context: BrowserContext): Promise<void> {
  for (const p of context.pages()) await p.close();
  const page = await context.newPage();
  await openHarness(page);
  await page.evaluate(() => window.spike.resetAll());
  await page.close();
}

async function fencing(context: BrowserContext) {
  const page = await context.newPage();
  await openHarness(page);
  const report = await page.evaluate(() => window.spike.fencing('sync'));
  await page.close();
  return report;
}

type Step =
  | { kind: 'open' }
  | { kind: 'close'; which: number; graceful: boolean }
  | { kind: 'pause'; which: number; ms: number }
  | { kind: 'jump'; which: number; ms: number }
  | { kind: 'wait'; ms: number };

const step: fc.Arbitrary<Step> = fc.oneof(
  fc.constant<Step>({ kind: 'open' }),
  fc.record({ kind: fc.constant('close' as const), which: fc.nat(4), graceful: fc.boolean() }),
  fc.record({ kind: fc.constant('pause' as const), which: fc.nat(4), ms: fc.integer({ min: 200, max: 2500 }) }),
  fc.record({ kind: fc.constant('jump' as const), which: fc.nat(4), ms: fc.integer({ min: -3000, max: 5000 }) }),
  fc.record({ kind: fc.constant('wait' as const), ms: fc.integer({ min: 50, max: 600 }) }),
);

test.describe('Spike 1, Q2 and Q3: lease coordination without Web Locks (BR-SYN-008, BR-TMR-001)', () => {
  test('S1-AC4: a tab whose lease was taken over cannot commit a write', async ({ context, browserName }) => {
    await freshDatabase(context);
    const a = await tab(context, 'A');
    await expect.poll(() => a.evaluate(() => window.spike.leaseState()?.leader)).toBe(true);
    const b = await tab(context, 'B');
    // A stops: no renewals, and its clock stands still, so it still believes its lease is valid.
    await a.evaluate(() => window.spike.suspend());
    await expect.poll(() => b.evaluate(() => window.spike.leaseState()?.leader), { timeout: 5000 }).toBe(true);
    const aBelieves = await a.evaluate(() => window.spike.leaseState());
    const aWrite = await a.evaluate(() => window.spike.writeNow());
    await a.evaluate(() => window.spike.wake());
    const report = await fencing(context);
    record('lease-takeover', browserName, { aBelievedLeader: aBelieves?.leader, aWriteCommitted: aWrite, report });
    expect(aBelieves?.leader).toBe(true);
    expect(aWrite).toBe(false);
    expect(report.epochRegressions).toBe(0);
    expect(report.epochsWithSeveralOwners).toBe(0);
  });

  test('S1-AC4 (Chromium): a tab halted in the debugger cannot commit after takeover', async ({
    context,
    browserName,
  }) => {
    test.skip(browserName !== 'chromium', 'Debugger.pause is a Chromium DevTools command');
    await freshDatabase(context);
    const a = await tab(context, 'A');
    await expect.poll(() => a.evaluate(() => window.spike.leaseState()?.leader)).toBe(true);
    const b = await tab(context, 'B');
    const cdp = await context.newCDPSession(a);
    // Halts the tab's scripts (a visible headless page cannot be lifecycle-frozen).
    await cdp.send('Debugger.enable');
    await cdp.send('Debugger.pause');
    await expect.poll(() => b.evaluate(() => window.spike.leaseState()?.leader), { timeout: 5000 }).toBe(true);
    await cdp.send('Debugger.resume');
    const aWrite = await a.evaluate(() => window.spike.writeNow());
    await b.waitForTimeout(500);
    const report = await fencing(context);
    record('lease-frozen', browserName, { aWriteCommitted: aWrite, report });
    expect(aWrite).toBe(false);
    expect(report.epochRegressions).toBe(0);
    expect(report.epochsWithSeveralOwners).toBe(0);
  });

  test('S1-AC3: 2 to 5 tabs with random closes, pauses and clock jumps keep one effective writer', async ({
    context,
    browserName,
  }) => {
    test.setTimeout(30 * 60 * 1000);
    const sequences = fc.sample(fc.array(step, { minLength: STEPS, maxLength: STEPS }), {
      numRuns: SEQUENCES,
      seed: SEED,
    });
    const results = [];
    for (const [index, steps] of sequences.entries()) {
      await freshDatabase(context);
      const tabs: Page[] = [];
      let next = 0;
      const open = async () => tabs.push(await tab(context, `T${String(next++)}`));
      await open();
      await open();
      for (const s of steps) {
        if (s.kind === 'open' && tabs.length < 5) await open();
        else if (s.kind === 'close' && tabs.length > 2) {
          const [p] = tabs.splice(s.which % tabs.length, 1);
          await p?.close({ runBeforeUnload: s.graceful });
        } else if (s.kind === 'pause') {
          const p = tabs[s.which % tabs.length];
          if (p) {
            await p.evaluate(() => window.spike.suspend());
            await p.waitForTimeout(s.ms);
            await p.evaluate(() => window.spike.wake());
          }
        } else if (s.kind === 'jump') {
          // The tab's wall clock jumps, forward or back, as after a manual change or a time sync.
          await tabs[s.which % tabs.length]?.evaluate((ms) => window.spike.jumpClock(ms), s.ms);
        } else if (s.kind === 'wait') {
          await tabs[0]?.waitForTimeout(s.ms);
        }
      }
      await tabs[0]?.waitForTimeout(500);
      const report = await fencing(context);
      results.push({ sequence: index, ...report });
    }
    record('lease-soak', browserName, { seed: SEED, sequences: SEQUENCES, steps: STEPS, results });
    for (const r of results) {
      expect(r.epochRegressions).toBe(0);
      expect(r.epochsWithSeveralOwners).toBe(0);
      expect(r.writes).toBeGreaterThan(0);
    }
  });

  test('S1-Q3: takeover latency after the leader closes', async ({ context, browserName }) => {
    test.setTimeout(5 * 60 * 1000);
    const runs = 10;
    const variants = {
      graceful: { options: LEASE, locks: false, graceful: true },
      crashLike: { options: { ...LEASE, releaseOnHide: false }, locks: false, graceful: false },
      webLocks: { options: { ...LEASE, useLocks: true, releaseOnHide: false }, locks: true, graceful: false },
    };
    const out: Record<string, unknown> = {};
    for (const [name, v] of Object.entries(variants)) {
      const latencies: number[] = [];
      for (let i = 0; i < runs; i += 1) {
        await freshDatabase(context);
        const a = await tab(context, 'A', v.options, v.locks);
        await expect.poll(() => a.evaluate(() => window.spike.leaseState()?.leader)).toBe(true);
        const b = await tab(context, 'B', v.options, v.locks);
        await b.waitForTimeout(300);
        const closedAt = Date.now();
        await a.close({ runBeforeUnload: v.graceful });
        let tookOver = false;
        const deadline = Date.now() + 5000;
        while (!tookOver && Date.now() < deadline) {
          tookOver = (await b.evaluate(() => window.spike.leaseState()?.leader)) === true;
          if (!tookOver) await b.waitForTimeout(20);
        }
        const acquiredAt = (await b.evaluate(() => window.spike.leaseState()?.acquiredAt)) ?? 0;
        // -1 records "no takeover within 5 seconds".
        latencies.push(tookOver ? acquiredAt - closedAt : -1);
        await b.close();
      }
      latencies.sort((x, y) => x - y);
      out[name] = { latenciesMs: latencies, median: latencies[Math.floor(runs / 2)], max: latencies[runs - 1] };
    }
    record('lease-takeover-latency', browserName, { ttlMs: LEASE.ttlMs, renewMs: LEASE.renewMs, runs, ...out });
  });
});
