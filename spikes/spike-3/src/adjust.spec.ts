import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  candidatesByInteger,
  effectiveAll,
  effectiveOf,
  occupied,
  overlapMs,
  validate,
  type Adjustment,
  type Entry,
} from './adjust.js';

const M = 60_000;
const H = 60 * M;
const BASE = Date.UTC(2026, 11, 14, 8, 0, 0);
const RUNS = Number(process.env['SPIKE_ADJUST_RUNS'] ?? 300);
const SEED = 20261216;

function adj(id: string, target: string, parentId: string | null, proposedMs: number, extra: Partial<Adjustment> = {}): Adjustment {
  return { adjustmentId: id, targetEventId: target, priorVersion: 0, parentId, proposedMs, reason: 'r', resolves: [], overlapConfirmedWith: [], createdAt: 0, ...extra };
}
const e1: Entry = Object.freeze({ targetEventId: 'E1', startWall: BASE, pausedMs: 5 * M, originalMs: 60 * M });
const e2: Entry = Object.freeze({ targetEventId: 'E2', startWall: BASE + 2 * H, pausedMs: 0, originalMs: 30 * M });

describe('Spike 3: adjustment chains (BR-TMR-013, BR-TMR-014, BR-TMR-016)', () => {
  it('BR-TMR-014: the effective duration is the replacement in the latest adjustment, and restoring is a new adjustment', () => {
    const a = adj('a', 'E1', null, 50 * M);
    const b = adj('b', 'E1', 'a', 70 * M);
    const c = adj('c', 'E1', 'b', 60 * M);
    const eff = effectiveOf(e1, [c, a, b], new Set(['a']));
    expect(eff.effectiveMs).toBe(60 * M);
    expect(eff.status).toBe('pending');
    expect(eff.lastConfirmedMs).toBe(50 * M);
    expect(eff.history).toEqual(['a', 'b', 'c']);
  });

  it('BR-TMR-016: concurrent adjustments are held at the last confirmed duration they share, with both proposals kept', () => {
    const a = adj('a', 'E1', null, 50 * M);
    const x = adj('x', 'E1', 'a', 40 * M);
    const y = adj('y', 'E1', 'a', 80 * M);
    const eff = effectiveOf(e1, [x, y, a], new Set(['a', 'x', 'y']));
    expect(eff.status).toBe('conflict');
    expect(eff.effectiveMs).toBe(50 * M);
    expect(eff.proposals.map((p) => p.adjustmentId)).toEqual(['x', 'y']);
    // A resolving adjustment builds on the shared version and lists what it resolves.
    const r = adj('r', 'E1', 'a', 45 * M, { resolves: ['x', 'y'] });
    const resolved = effectiveOf(e1, [x, r, y, a], new Set(['a', 'x', 'y']));
    expect(resolved.status).toBe('pending');
    expect(resolved.effectiveMs).toBe(45 * M);
    expect(resolved.history).toEqual(['a', 'r', 'x', 'y']);
  });

  it('S3-Q13: integer prior versions are ambiguous after a resolution, parent IDs are not', () => {
    // a (v1); x and y both build on v1 (v2); r resolves them, also v2; z builds on r, so "prior version 2".
    const a = adj('a', 'E1', null, 50 * M, { priorVersion: 0 });
    const x = adj('x', 'E1', 'a', 40 * M, { priorVersion: 1 });
    const y = adj('y', 'E1', 'a', 80 * M, { priorVersion: 1 });
    const r = adj('r', 'E1', 'a', 45 * M, { priorVersion: 1, resolves: ['x', 'y'] });
    const z = adj('z', 'E1', 'r', 47 * M, { priorVersion: 2 });
    expect(candidatesByInteger(e1, [a, x, y, r], 2).sort()).toEqual(['r', 'x', 'y']);
    expect(effectiveOf(e1, [a, x, y, r, z], new Set()).effectiveMs).toBe(47 * M);
  });

  it('S3-Q13: duplicates and delivery order never change the result', () => {
    const list = [adj('a', 'E1', null, 50 * M), adj('x', 'E1', 'a', 40 * M), adj('y', 'E1', 'a', 80 * M)];
    const one = effectiveOf(e1, list, new Set(['a']));
    const other = effectiveOf(e1, [...list].reverse().concat(list), new Set(['a', 'a']));
    expect(other).toEqual(one);
  });
});

describe('Spike 3: overlap checks (BR-TMR-015)', () => {
  const others = [{ entry: e2, effectiveMs: e2.originalMs }];
  const now = BASE + 24 * H;

  it('BR-TMR-015: touching intervals do not overlap', () => {
    // E1 occupies start + duration + 5 min paused. E2 starts two hours after E1.
    expect(validate(e1, 115 * M, others, now)).toEqual({ ok: true });
  });

  it('BR-TMR-015: one minute of overlap needs confirmation, and the offered duration avoids it', () => {
    const v = validate(e1, 116 * M, others, now);
    expect(v).toEqual({ ok: false, reason: 'overlap', overlaps: [{ targetEventId: 'E2', overlapMs: M }], offeredMs: 115 * M });
    expect(validate(e1, 116 * M, others, now, ['E2'])).toEqual({ ok: true });
  });

  it('BR-TMR-015: a correction that contains another entry, and one with several overlaps', () => {
    const e3: Entry = { targetEventId: 'E3', startWall: BASE + 3 * H, pausedMs: 0, originalMs: 20 * M };
    const v = validate(e1, 4 * H, [...others, { entry: e3, effectiveMs: e3.originalMs }], now);
    expect(v.ok).toBe(false);
    if (!v.ok && v.reason === 'overlap') {
      expect(v.overlaps.map((o) => [o.targetEventId, o.overlapMs])).toEqual([
        ['E2', 30 * M],
        ['E3', 20 * M],
      ]);
      expect(v.offeredMs).toBe(115 * M);
    }
  });

  it('BR-TMR-015: no offer when another entry covers the start; negative and future durations are refused', () => {
    const covering: Entry = { targetEventId: 'E0', startWall: BASE - 10 * M, pausedMs: 0, originalMs: 20 * M };
    const v = validate(e1, 30 * M, [{ entry: covering, effectiveMs: 20 * M }], now);
    expect(v.ok === false && v.reason === 'overlap' ? v.offeredMs : 'x').toBeNull();
    expect(validate(e1, -1, others, now)).toEqual({ ok: false, reason: 'negative' });
    expect(validate(e1, 30 * H, [], BASE + 2 * H)).toEqual({ ok: false, reason: 'in-future' });
  });

  it('a zero duration is accepted (an accidental start)', () => {
    expect(validate(e1, 0, others, now)).toEqual({ ok: true });
  });
});

// Generated two-device sequences against a server that confirms an adjustment only when it creates
// no unconfirmed overlap in the server's view.
type Op =
  | { kind: 'adjust'; device: 0 | 1; entry: number; minutes: number; confirmOverlap: boolean }
  | { kind: 'sync'; device: 0 | 1; duplicate: boolean };
const op: fc.Arbitrary<Op> = fc.oneof(
  {
    weight: 3,
    arbitrary: fc.record({
      kind: fc.constant('adjust' as const),
      device: fc.constantFrom(0 as const, 1 as const),
      entry: fc.nat(3),
      minutes: fc.integer({ min: -5, max: 200 }),
      confirmOverlap: fc.boolean(),
    }),
  },
  { weight: 2, arbitrary: fc.record({ kind: fc.constant('sync' as const), device: fc.constantFrom(0 as const, 1 as const), duplicate: fc.boolean() }) },
);

function entriesFor(seed: number): Entry[] {
  return [0, 1, 2, 3].map((i) =>
    Object.freeze({ targetEventId: `E${String(i)}`, startWall: BASE + i * 2 * H, pausedMs: ((seed + i) % 3) * 5 * M, originalMs: (40 + ((seed * 7 + i * 11) % 30)) * M }),
  );
}

function runAdjustSequence(ops: Op[], seed: number) {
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
  const entries = entriesFor(seed);
  const now = BASE + 30 * H;
  const local: { adjustments: Adjustment[]; confirmed: Set<string>; sent: Set<string> }[] = [
    { adjustments: [], confirmed: new Set(), sent: new Set() },
    { adjustments: [], confirmed: new Set(), sent: new Set() },
  ];
  const server = { adjustments: [] as Adjustment[], confirmed: new Set<string>() };
  let ids = 0;
  let overlapConfirmations = 0;
  let refusedOrOffered = 0;
  let conflictsSeen = 0;

  const pushPull = (d: 0 | 1, duplicate: boolean) => {
    const dev = local[d] as (typeof local)[number];
    let outgoing = dev.adjustments.filter((a) => !dev.sent.has(a.adjustmentId));
    if (duplicate) outgoing = outgoing.concat(outgoing);
    for (const a of shuffle(outgoing)) {
      dev.sent.add(a.adjustmentId);
      if (server.adjustments.some((x) => x.adjustmentId === a.adjustmentId)) continue; // idempotent
      server.adjustments.push(a);
      const view = effectiveAll(entries, server.adjustments, server.confirmed);
      const mine = view.get(a.targetEventId);
      // Confirm only when the server's view has no unconfirmed overlap caused by this adjustment.
      if (mine && !mine.heldForOverlap) server.confirmed.add(a.adjustmentId);
    }
    for (const a of shuffle([...server.adjustments, ...(duplicate ? server.adjustments : [])])) {
      if (!dev.adjustments.some((x) => x.adjustmentId === a.adjustmentId)) dev.adjustments.push(a);
    }
    for (const c of server.confirmed) dev.confirmed.add(c);
  };

  for (const o of ops) {
    if (o.kind === 'sync') {
      pushPull(o.device, o.duplicate);
      continue;
    }
    const dev = local[o.device] as (typeof local)[number];
    const entry = entries[o.entry] as Entry;
    const view = effectiveAll(entries, dev.adjustments, dev.confirmed);
    const eff = view.get(entry.targetEventId);
    if (!eff) continue;
    const others = entries.filter((e) => e !== entry).map((e) => ({ entry: e, effectiveMs: (view.get(e.targetEventId) as { effectiveMs: number }).effectiveMs }));
    let proposed = o.minutes * M;
    const v = validate(entry, proposed, others, now);
    let confirmedWith: string[] = [];
    if (!v.ok) {
      if (v.reason !== 'overlap') {
        refusedOrOffered += 1;
        continue;
      }
      if (o.confirmOverlap) {
        confirmedWith = v.overlaps.map((x) => x.targetEventId);
        overlapConfirmations += 1;
      } else if (v.offeredMs !== null) {
        proposed = v.offeredMs;
        refusedOrOffered += 1;
      } else {
        refusedOrOffered += 1;
        continue;
      }
    }
    let parentId = eff.headId;
    let resolves: string[] = [];
    if (eff.status === 'conflict') {
      conflictsSeen += 1;
      // Resolve: build on the shared version, list the proposals.
      const byId = new Map(dev.adjustments.map((a) => [a.adjustmentId, a]));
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
      parentId = (paths[0] ?? [null]).find((x) => paths.every((pp) => pp.includes(x))) ?? null;
      resolves = eff.proposals.map((p) => p.adjustmentId);
    }
    dev.adjustments.push(
      Object.freeze({
        adjustmentId: `a${String(ids++).padStart(3, '0')}-d${String(o.device)}`,
        targetEventId: entry.targetEventId,
        priorVersion: 0,
        parentId,
        proposedMs: proposed,
        reason: 'generated',
        resolves,
        overlapConfirmedWith: confirmedWith,
        createdAt: ids,
      }),
    );
  }
  // Final full synchronization of both devices, twice.
  for (let i = 0; i < 2; i += 1) {
    pushPull(0, false);
    pushPull(1, false);
  }
  const a = effectiveAll(entries, local[0]?.adjustments ?? [], local[0]?.confirmed ?? new Set());
  const b = effectiveAll(entries, shuffle([...(local[1]?.adjustments ?? []), ...(local[1]?.adjustments ?? [])]), local[1]?.confirmed ?? new Set());
  const same = JSON.stringify([...a.entries()]) === JSON.stringify([...b.entries()]);
  // Double counting: any overlap between final intervals that no adjustment confirmed.
  const byId = new Map(server.adjustments.map((x) => [x.adjustmentId, x]));
  let unconfirmedOverlap = 0;
  const details: Record<string, unknown>[] = [];
  for (const x of entries)
    for (const y of entries) {
      if (x.targetEventId >= y.targetEventId) continue;
      const ex = a.get(x.targetEventId);
      const ey = a.get(y.targetEventId);
      if (!ex || !ey) continue;
      if (overlapMs(occupied(x, ex.effectiveMs), occupied(y, ey.effectiveMs)) === 0) continue;
      const ok =
        (ex.sourceId && byId.get(ex.sourceId)?.overlapConfirmedWith.includes(y.targetEventId)) ||
        (ey.sourceId && byId.get(ey.sourceId)?.overlapConfirmedWith.includes(x.targetEventId));
      if (!ok) {
        unconfirmedOverlap += 1;
        details.push({
          x: x.targetEventId,
          xStatus: ex.status,
          xHeld: ex.heldForOverlap,
          xMs: ex.effectiveMs / M,
          xHeadConfirmed: ex.headId ? server.confirmed.has(ex.headId) : null,
          y: y.targetEventId,
          yStatus: ey.status,
          yHeld: ey.heldForOverlap,
          yMs: ey.effectiveMs / M,
          yHeadConfirmed: ey.headId ? server.confirmed.has(ey.headId) : null,
          overlapMin: overlapMs(occupied(x, ex.effectiveMs), occupied(y, ey.effectiveMs)) / M,
        });
      }
    }
  const historyComplete = entries.every((e) => {
    const expected = server.adjustments.filter((x) => x.targetEventId === e.targetEventId).map((x) => x.adjustmentId).sort();
    return JSON.stringify(a.get(e.targetEventId)?.history) === JSON.stringify(expected);
  });
  const finalConflicts = [...a.values()].filter((x) => x.status === 'conflict').length;
  const heldForOverlap = [...a.values()].filter((x) => x.heldForOverlap).length;
  return {
    adjustments: server.adjustments.length,
    same,
    unconfirmedOverlap,
    historyComplete,
    conflictsSeen,
    finalConflicts,
    heldForOverlap,
    overlapConfirmations,
    refusedOrOffered,
    negative: [...a.values()].filter((x) => x.effectiveMs < 0).length,
    details,
  };
}

describe('Spike 3: generated adjustment sequences on two devices', () => {
  it('S3-AC7, S3-AC8: replacement durations, complete history, no silent double counting, order independent (BR-TMR-013 to BR-TMR-016)', () => {
    const sequences = fc.sample(fc.array(op, { minLength: 10, maxLength: 40 }), { numRuns: RUNS, seed: SEED });
    const outcomes = sequences.map((ops, i) => runAdjustSequence(ops, SEED + i));
    const sum = (k: keyof (typeof outcomes)[number]) => outcomes.reduce((acc, o) => acc + Number(o[k]), 0);
    const summary = {
      seed: SEED,
      sequences: outcomes.length,
      adjustments: sum('adjustments'),
      devicesDisagree: outcomes.filter((o) => !o.same).length,
      unconfirmedOverlaps: sum('unconfirmedOverlap'),
      historyIncomplete: outcomes.filter((o) => !o.historyComplete).length,
      negative: sum('negative'),
      conflictsSeen: sum('conflictsSeen'),
      finalConflicts: sum('finalConflicts'),
      heldForOverlap: sum('heldForOverlap'),
      overlapConfirmations: sum('overlapConfirmations'),
      refusedOrOffered: sum('refusedOrOffered'),
      overlapDetails: outcomes.flatMap((o) => o.details),
    };
    mkdirSync(join(import.meta.dirname, '..', 'results'), { recursive: true });
    writeFileSync(join(import.meta.dirname, '..', 'results', 'adjust-property.json'), `${JSON.stringify(summary, null, 2)}\n`);
    expect(summary.sequences).toBeGreaterThanOrEqual(200);
    expect(summary.devicesDisagree).toBe(0);
    expect(summary.unconfirmedOverlaps).toBe(0);
    expect(summary.historyIncomplete).toBe(0);
    expect(summary.negative).toBe(0);
    // The generator must reach the interesting cases.
    expect(summary.conflictsSeen).toBeGreaterThan(0);
    expect(summary.overlapConfirmations).toBeGreaterThan(0);
  });
});
