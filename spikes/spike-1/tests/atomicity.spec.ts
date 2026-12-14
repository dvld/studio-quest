import { execSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium, expect, firefox, test, webkit, type BrowserContext, type Page } from '@playwright/test';
import fc from 'fast-check';
import { openHarness, record } from './support.js';

const KILLS = Number(process.env['SPIKE_KILLS'] ?? 1000);
const CONTROL_KILLS = Number(process.env['SPIKE_CONTROL_KILLS'] ?? 200);
const SIGKILLS = Number(process.env['SPIKE_SIGKILLS'] ?? 100);
const SEED = 20261213;

/** Random kill delays from a fixed seed (fast-check), so a failing run can be replayed. */
function delays(count: number, seed: number): number[] {
  return fc.sample(fc.integer({ min: 1, max: 120 }), { numRuns: count, seed });
}

type Kill = 'close' | 'crash';

async function kill(page: Page, how: Kill): Promise<void> {
  if (how === 'crash') {
    const cdp = await page.context().newCDPSession(page);
    const crashed = new Promise((resolve) => page.once('crash', resolve));
    // The command never answers, because its target is gone. Wait for the crash event instead.
    void cdp.send('Page.crash').catch(() => undefined);
    await Promise.race([crashed, new Promise((resolve) => setTimeout(resolve, 5000))]);
    await page.close().catch(() => undefined);
  } else {
    await page.close({ runBeforeUnload: false });
  }
}

interface Violations {
  entitiesWithoutOutbox: number;
  outboxWithoutEntity: number;
  projectionMismatches: number;
}

async function interruptions(
  context: BrowserContext,
  browserName: string,
  mode: 'mixed' | 'separate' | 'mixed-unsafe',
  count: number,
): Promise<{ checks: number; violating: number; writes: number; last: unknown; lastCounts: Violations; occurrences: unknown[] }> {
  const plan = delays(count, SEED + (mode === 'separate' ? 1 : mode === 'mixed-unsafe' ? 3 : 0));
  const lastCounts: Violations = { entitiesWithoutOutbox: 0, outboxWithoutEntity: 0, projectionMismatches: 0 };
  let violating = 0;
  let writes = 0;
  let last: unknown = null;
  const occurrences: unknown[] = [];
  let page = await context.newPage();
  await openHarness(page);
  await page.evaluate(() => window.spike.resetAll());
  for (let i = 0; i < count; i += 1) {
    await page.evaluate((m) => window.spike.startWriteLoop('main', m, 20), mode);
    await page.waitForTimeout(plan[i] ?? 10);
    writes += await page.evaluate(() => window.spike.loopWrites()).catch(() => 0);
    await kill(page, browserName === 'chromium' && i % 2 === 1 ? 'crash' : 'close');
    page = await context.newPage();
    await openHarness(page);
    const inv = await page.evaluate(() => window.spike.invariants('main'));
    last = inv;
    const bad = inv.entitiesWithoutOutbox + inv.outboxWithoutEntity + inv.projectionMismatches;
    if (bad > 0) {
      violating += 1;
      occurrences.push({ iteration: i, delayMs: plan[i], ...inv });
    }
    lastCounts.entitiesWithoutOutbox = inv.entitiesWithoutOutbox;
    lastCounts.outboxWithoutEntity = inv.outboxWithoutEntity;
    lastCounts.projectionMismatches = inv.projectionMismatches;
    // Start clean after a violation, so each occurrence is counted once.
    if (bad > 0) await page.evaluate(() => window.spike.resetAll());
    // Keep the oracle's full reads small: start a fresh database every 50 checked interruptions.
    else if (i % 50 === 49) await page.evaluate(() => window.spike.resetAll());
  }
  await page.close();
  return { checks: count, violating, writes, last, lastCounts, occurrences };
}

test.describe('Spike 1, Q1: entity plus outbox atomicity (BR-SYN-001, BR-SYN-002, BR-TMR-006)', () => {
  test('S1-AC1: random page closes and renderer crashes never split an entity from its outbox entry', async ({
    context,
    browserName,
  }) => {
    test.setTimeout(40 * 60 * 1000);
    const result = await interruptions(context, browserName, 'mixed', KILLS);
    record('atomicity', browserName, { seed: SEED, kills: KILLS, ...result });
    expect(result.violating).toBe(0);
  });

  test('S1-Q1: the first write path, awaiting each write before the next, measured', async ({ context, browserName }) => {
    test.setTimeout(40 * 60 * 1000);
    const result = await interruptions(context, browserName, 'mixed-unsafe', KILLS);
    record('atomicity-awaiting-between-writes', browserName, { seed: SEED + 3, kills: KILLS, ...result });
  });

  test('S1-AC1 control: two separate transactions are caught by the same oracle', async ({ context, browserName }) => {
    test.setTimeout(20 * 60 * 1000);
    const result = await interruptions(context, browserName, 'separate', CONTROL_KILLS);
    record('atomicity-control', browserName, { seed: SEED + 1, kills: CONTROL_KILLS, ...result });
    expect(result.violating).toBeGreaterThan(0);
  });

  test('S1-AC1: killing the browser process (SIGKILL) never splits an entity from its outbox entry', async ({
    browserName,
  }) => {
    test.setTimeout(40 * 60 * 1000);
    const type = { chromium, firefox, webkit }[browserName as 'chromium' | 'firefox' | 'webkit'];
    const dir = mkdtempSync(join(tmpdir(), `sq-spike1-${browserName}-`));
    const plan = delays(SIGKILLS, SEED + 2).map((d) => d * 3);
    let violating = 0;
    let killed = 0;
    let last: unknown = null;
    const baseURL = 'http://localhost:4410';
    try {
      for (let i = 0; i <= SIGKILLS; i += 1) {
        const context = await type.launchPersistentContext(dir, { baseURL });
        const page = context.pages()[0] ?? (await context.newPage());
        await openHarness(page);
        if (i === 0) await page.evaluate(() => window.spike.resetAll());
        else {
          const inv = await page.evaluate(() => window.spike.invariants('main'));
          last = inv;
          if (inv.entitiesWithoutOutbox + inv.outboxWithoutEntity + inv.projectionMismatches > 0) violating += 1;
        }
        if (i === SIGKILLS) {
          await context.close();
          break;
        }
        await page.evaluate(() => window.spike.startWriteLoop('main', 'mixed', 20));
        await page.waitForTimeout(plan[i] ?? 50);
        // Every process started with this profile directory, killed without warning.
        execSync(`pkill -9 -f '${dir}' || true`);
        killed += 1;
        await context.close().catch(() => undefined);
      }
    } finally {
      execSync(`pkill -9 -f '${dir}' || true`);
      rmSync(dir, { recursive: true, force: true });
    }
    record('atomicity-sigkill', browserName, { seed: SEED + 2, killed, violating, last });
    expect(violating).toBe(0);
  });
});
