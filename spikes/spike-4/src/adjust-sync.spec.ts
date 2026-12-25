import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { canonical } from './domain.js';
import { effectiveAll, effectiveOf, occupied, overlapMs, validate, type Adjustment, type Effective, type Entry } from './adjust.js';

const M = 60_000;
const H = 60 * M;
const BASE = Date.UTC(2026, 11, 14, 8, 0, 0);
const NOW = BASE + 30 * H;
const RUNS = Number(process.env['SPIKE_ADJUST_RUNS'] ?? 300);
const SEED = 20270103;
const resultsDir = join(import.meta.dirname, '..', 'results');

const entries: Entry[] = [0, 1, 2, 3].map((i) =>
  Object.freeze({ targetEventId: `E${String(i)}`, startWall: BASE + i * 2 * H, pausedMs: i < 2 ? 0 : (i - 1) * 5 * M, originalMs: (40 + i * 9) * M }),
);

type Op = { kind: 'adjust'; device: 0 | 1; entry: number; minutes: number; confirmOverlap: boolean } | { kind: 'sync'; device: 0 | 1; duplicate: boolean };
const opArb: fc.Arbitrary<Op> = fc.oneof(
  { weight: 4, arbitrary: fc.record({ kind: fc.constant('adjust' as const), device: fc.constantFrom(0 as const, 1 as const), entry: fc.nat(3), minutes: fc.oneof({ weight: 3, arbitrary: fc.constant(0) }, { weight: 5, arbitrary: fc.integer({ min: 60, max: 200 }) }, { weight: 2, arbitrary: fc.integer({ min: -5, max: 59 }) }), confirmOverlap: fc.boolean() }) },
  { weight: 2, arbitrary: fc.record({ kind: fc.constant('sync' as const), device: fc.constantFrom(0 as const, 1 as const), duplicate: fc.boolean() }) },
);
const sequenceArb = fc.array(opArb, { minLength: 10, maxLength: 40 });

export type HoldPolicy = 'arrival' | 'derived';

/** Policy 'derived': an adjustment that creates an unconfirmed overlap is not confirmed. A pure function of the set received. */
function derivedAll(all: readonly Adjustment[]): { eff: Map<string, Effective>; confirmed: Set<string> } {
  const confirmed = new Set(all.map((a) => a.adjustmentId));
  const byId = new Map(all.map((a) => [a.adjustmentId, a]));
  // An adjustment that is not confirmed does not count: the entry is held at its last confirmed duration.
  const compute = () =>
    new Map(
      entries.map((e): [string, Effective] => {
        const eff = effectiveOf(e, all, confirmed);
        if (eff.headId && !confirmed.has(eff.headId) && eff.status !== 'original')
          return [e.targetEventId, { ...eff, effectiveMs: eff.lastConfirmedMs, sourceId: eff.lastConfirmedSourceId, heldForOverlap: true }];
        return [e.targetEventId, eff];
      }),
    );
  for (let round = 0; round < 12; round += 1) {
    const eff = compute();
    const drop = new Set<string>();
    for (const x of entries)
      for (const y of entries) {
        if (x.targetEventId >= y.targetEventId) continue;
        const ex = eff.get(x.targetEventId) as Effective;
        const ey = eff.get(y.targetEventId) as Effective;
        if (overlapMs(occupied(x, ex.effectiveMs), occupied(y, ey.effectiveMs)) === 0) continue;
        const ok = (ex.sourceId && byId.get(ex.sourceId)?.overlapConfirmedWith.includes(y.targetEventId)) || (ey.sourceId && byId.get(ey.sourceId)?.overlapConfirmedWith.includes(x.targetEventId));
        if (ok) continue;
        if (ex.headId && ex.status !== 'original') drop.add(ex.headId);
        if (ey.headId && ey.status !== 'original') drop.add(ey.headId);
      }
    if (drop.size === 0) return { eff, confirmed };
    for (const id of drop) confirmed.delete(id);
  }
  return { eff: compute(), confirmed };
}

function run(ops: Op[], policy: HoldPolicy, swap: boolean, seed: number) {
  let s = seed;
  const rand = () => {
    s = (s * 1103515245 + 12345) % 2147483648;
    return s / 2147483648;
  };
  const shuffle = <T>(xs: T[]): T[] => {
    const c = [...xs];
    for (let i = c.length - 1; i > 0; i -= 1) {
      const j = Math.floor(rand() * (i + 1));
      [c[i], c[j]] = [c[j] as T, c[i] as T];
    }
    return c;
  };
  const local = [0, 1].map(() => ({ adjustments: [] as Adjustment[], confirmed: new Set<string>(), sent: new Set<string>() }));
  const server = { adjustments: [] as Adjustment[], confirmed: new Set<string>() };
  let ids = 0;
  const viewOf = (adjustments: readonly Adjustment[], confirmed: ReadonlySet<string>) =>
    policy === 'derived' ? derivedAll(adjustments).eff : effectiveAll(entries, adjustments, confirmed);

  const sync = (d: 0 | 1, duplicate: boolean) => {
    const dev = local[d] as (typeof local)[number];
    let outgoing = dev.adjustments.filter((a) => !dev.sent.has(a.adjustmentId));
    if (duplicate) outgoing = outgoing.concat(outgoing);
    for (const a of shuffle(outgoing)) {
      dev.sent.add(a.adjustmentId);
      if (server.adjustments.some((x) => x.adjustmentId === a.adjustmentId)) continue; // idempotent, and never rejected
      server.adjustments.push(a);
      if (policy === 'arrival') {
        const mine = effectiveAll(entries, server.adjustments, server.confirmed).get(a.targetEventId);
        if (mine && !mine.heldForOverlap) server.confirmed.add(a.adjustmentId);
      }
    }
    if (policy === 'derived') {
      server.confirmed.clear();
      for (const id of derivedAll(server.adjustments).confirmed) server.confirmed.add(id);
    }
    for (const a of shuffle(server.adjustments)) if (!dev.adjustments.some((x) => x.adjustmentId === a.adjustmentId)) dev.adjustments.push(a);
    dev.confirmed = new Set(server.confirmed);
  };

  for (const o of ops) {
    const device = (swap ? 1 - o.device : o.device) as 0 | 1;
    if (o.kind === 'sync') {
      sync(device, o.duplicate);
      continue;
    }
    const dev = local[device] as (typeof local)[number];
    const entry = entries[o.entry] as Entry;
    const view = viewOf(dev.adjustments, dev.confirmed);
    const eff = view.get(entry.targetEventId) as Effective;
    const others = entries.filter((e) => e !== entry).map((e) => ({ entry: e, effectiveMs: (view.get(e.targetEventId) as Effective).effectiveMs }));
    let proposed = o.minutes * M;
    const v = validate(entry, proposed, others, NOW);
    let confirmedWith: string[] = [];
    if (!v.ok) {
      if (v.reason !== 'overlap') continue;
      if (o.confirmOverlap) confirmedWith = v.overlaps.map((x) => x.targetEventId);
      else if (v.offeredMs !== null) proposed = v.offeredMs;
      else continue;
    }
    // The order device labels are used in IDs must not matter: IDs come from the operation index, not the device.
    const adjustment: Adjustment = Object.freeze({
      adjustmentId: `a${String(ids++).padStart(3, '0')}`,
      targetEventId: entry.targetEventId,
      priorVersion: 0,
      parentId: eff.status === 'conflict' ? sharedParent(dev.adjustments, eff) : eff.headId,
      proposedMs: proposed,
      reason: 'generated',
      resolves: eff.status === 'conflict' ? eff.proposals.map((p) => p.adjustmentId) : [],
      overlapConfirmedWith: confirmedWith,
      createdAt: ids,
    });
    dev.adjustments.push(adjustment);
  }
  for (let i = 0; i < 2; i += 1) {
    sync(0, false);
    sync(1, false);
  }
  const final = policy === 'derived' ? derivedAll(server.adjustments) : { eff: effectiveAll(entries, server.adjustments, server.confirmed), confirmed: server.confirmed };
  return { server, final, created: ids };
}

function sharedParent(all: readonly Adjustment[], eff: Effective): string | null {
  const byId = new Map(all.map((a) => [a.adjustmentId, a]));
  const path = (id: string | null) => {
    const p: (string | null)[] = [];
    let c = id;
    while (c !== null) {
      p.push(c);
      c = byId.get(c)?.parentId ?? null;
    }
    p.push(null);
    return p;
  };
  const paths = eff.proposals.map((p) => path(p.adjustmentId));
  return (paths[0] ?? [null]).find((x) => paths.every((pp) => pp.includes(x))) ?? null;
}

/** What must be the same in either order: the effective and held durations, the preserved proposals and the history. */
const outcome = (eff: Map<string, Effective>) =>
  canonical([...eff.entries()].map(([k, e]) => [k, e.effectiveMs, e.status === 'conflict', e.proposals.map((p) => [p.adjustmentId, p.proposedMs]).sort(), [...e.history].sort(), e.heldForOverlap]));

describe('Spike 4: adjustments from two devices, in either synchronization order (BR-TMR-013 to BR-TMR-016)', () => {
  const sequences = fc.sample(sequenceArb, { numRuns: RUNS, seed: SEED });
  const summary = (policy: HoldPolicy) => {
    let orderDiffers = 0;
    let lost = 0;
    let unconfirmedOverlap = 0;
    let adjustments = 0;
    let conflicts = 0;
    let held = 0;
    let maxHeads = 0;
    let maxChain = 0;
    for (const [i, ops] of sequences.entries()) {
      const r1 = run(ops, policy, false, SEED + i);
      const r2 = run(ops, policy, true, SEED + i);
      if (outcome(r1.final.eff) !== outcome(r2.final.eff)) orderDiffers += 1;
      for (const r of [r1, r2]) {
        adjustments += r.server.adjustments.length;
        if (r.server.adjustments.length !== r.created) lost += 1;
        const hist = [...r.final.eff.values()].reduce((n, e) => n + e.history.length, 0);
        if (hist !== r.server.adjustments.length) lost += 1;
        for (const x of entries)
          for (const y of entries) {
            if (x.targetEventId >= y.targetEventId) continue;
            const ex = r.final.eff.get(x.targetEventId) as Effective;
            const ey = r.final.eff.get(y.targetEventId) as Effective;
            if (overlapMs(occupied(x, ex.effectiveMs), occupied(y, ey.effectiveMs)) === 0) continue;
            const byId = new Map(r.server.adjustments.map((a) => [a.adjustmentId, a]));
            const ok = (ex.sourceId && byId.get(ex.sourceId)?.overlapConfirmedWith.includes(y.targetEventId)) || (ey.sourceId && byId.get(ey.sourceId)?.overlapConfirmedWith.includes(x.targetEventId));
            if (!ok) unconfirmedOverlap += 1;
          }
        conflicts += [...r.final.eff.values()].filter((e) => e.status === 'conflict').length;
        held += [...r.final.eff.values()].filter((e) => e.heldForOverlap).length;
        for (const e of r.final.eff.values()) {
          maxHeads = Math.max(maxHeads, e.proposals.length);
          maxChain = Math.max(maxChain, e.history.length);
        }
      }
    }
    return { policy, sequences: sequences.length, adjustments, orderDiffers, lost, unconfirmedOverlap, finalConflicts: conflicts, heldForOverlap: held, maxProposals: maxHeads, maxHistoryPerEntry: maxChain };
  };

  it('S4-AC8: holding every adjustment of an unconfirmed overlap (derived from the set) gives the same result in either order', () => {
    const result = summary('derived');
    mkdirSync(resultsDir, { recursive: true });
    const arrival = summary('arrival');
    writeFileSync(join(resultsDir, 'adjust-sync-order.json'), `${JSON.stringify({ seed: SEED, derived: result, arrival }, null, 2)}\n`);
    expect(result.sequences).toBeGreaterThanOrEqual(100);
    expect(result.orderDiffers).toBe(0);
    expect(result.lost).toBe(0);
    expect(result.unconfirmedOverlap).toBe(0);
    expect(result.finalConflicts).toBeGreaterThan(0);
    expect(result.heldForOverlap).toBeGreaterThan(0);
  });

  it('S4-Q12: an overlap that only appears after synchronization. Holding the later arrival depends on the order, holding every adjustment involved does not', () => {
    // One device empties E1 (an accidental start). The other then extends E0 across E1's slot, which
    // looks fine to it. The first device restores E1 at the same time. Together they overlap.
    const ops: Op[] = [
      { kind: 'adjust', device: 1, entry: 1, minutes: 0, confirmOverlap: false },
      { kind: 'sync', device: 1, duplicate: false },
      { kind: 'sync', device: 0, duplicate: false },
      { kind: 'adjust', device: 0, entry: 0, minutes: 150, confirmOverlap: false },
      { kind: 'adjust', device: 1, entry: 1, minutes: 60, confirmOverlap: false },
    ];
    const show = (policy: HoldPolicy, swap: boolean) => {
      const r = run(ops, policy, swap, 1);
      return [...r.final.eff.entries()].filter(([k]) => k === 'E0' || k === 'E1').map(([k, e]) => `${k}=${String(e.effectiveMs / M)}${e.heldForOverlap ? ' held' : ''}`).join(' ');
    };
    const out = {
      arrival: { deviceZeroFirst: show('arrival', false), deviceOneFirst: show('arrival', true) },
      derived: { deviceZeroFirst: show('derived', false), deviceOneFirst: show('derived', true) },
    };
    mkdirSync(resultsDir, { recursive: true });
    writeFileSync(join(resultsDir, 'adjust-overlap-after-sync.json'), `${JSON.stringify(out, null, 2)}\n`);
    expect(out.arrival.deviceZeroFirst).not.toBe(out.arrival.deviceOneFirst);
    expect(out.derived.deviceZeroFirst).toBe(out.derived.deviceOneFirst);
    expect(out.derived.deviceZeroFirst).toContain('held');
    // Held means the last confirmed duration: E0 back to its original 40 minutes, E1 at 0.
    expect(out.derived.deviceZeroFirst).toBe('E0=40 held E1=0 held');
  });

  it('S4-Q12: over random sequences the derived policy never depends on the order (the arrival policy is recorded for comparison)', () => {
    const arrival = summary('arrival');
    const derived = summary('derived');
    expect(derived.orderDiffers).toBe(0);
    expect(arrival.lost).toBe(0);
  });
});
