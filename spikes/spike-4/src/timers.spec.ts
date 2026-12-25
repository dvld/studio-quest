import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { derive, TimerDevice, TimerServer, type Derived, type TimerEvent } from './timers.js';

const SEED = 20270102;
const RUNS = Number(process.env['SPIKE_RUNS'] ?? 300);
const resultsDir = join(import.meta.dirname, '..', 'results');
function record(name: string, data: unknown): void {
  mkdirSync(resultsDir, { recursive: true });
  writeFileSync(join(resultsDir, `${name}.json`), `${JSON.stringify(data, null, 2)}\n`);
}

interface Session {
  start: number;
  /** null: still running when the devices reconnect. */
  end: number | null;
  paused: [number, number] | null;
  task: string;
}
interface Scenario {
  a: Session;
  b: Session;
  earlierA: number;
  earlierB: number;
  first: 'A' | 'B';
  confirmBit: boolean;
}

const NOW = 1000;
const sessionArb = (task: string): fc.Arbitrary<Session> =>
  fc
    .record({ start: fc.integer({ min: 100, max: 600 }), length: fc.option(fc.integer({ min: 1, max: 300 }), { nil: null }), pause: fc.boolean(), task: fc.constant(task) })
    .map(({ start, length, pause, task: t }) => ({
      start,
      end: length === null ? null : start + length,
      paused: pause && length !== null && length >= 6 ? ([start + 2, start + 4] as [number, number]) : null,
      task: t,
    }));
const scenarioArb: fc.Arbitrary<Scenario> = fc.record({
  a: sessionArb('task-a'),
  b: sessionArb('task-b'),
  earlierA: fc.integer({ min: 0, max: 2 }),
  earlierB: fc.integer({ min: 0, max: 2 }),
  first: fc.constantFrom('A' as const, 'B' as const),
  confirmBit: fc.boolean(),
});

function play(s: Scenario, order: 'A' | 'B') {
  const server = new TimerServer();
  const a = new TimerDevice('A', server);
  const b = new TimerDevice('B', server);
  // Earlier, finished sessions. They never overlap the new ones (they end before minute 100).
  for (let i = 0; i < s.earlierA; i += 1) {
    a.start(`ea${String(i)}`, 'task-old', 10 + i * 20);
    a.stop(`ea${String(i)}`, 'task-old', 20 + i * 20);
  }
  for (let i = 0; i < s.earlierB; i += 1) {
    b.start(`eb${String(i)}`, 'task-old', 12 + i * 20);
    b.stop(`eb${String(i)}`, 'task-old', 21 + i * 20);
  }
  // Earlier sessions overlap each other across devices only if the generator says so, which it does not.
  // To keep that exact, give the second device's earlier sessions later minutes.
  const make = (d: TimerDevice, id: string, x: Session) => {
    d.start(id, x.task, x.start);
    if (x.paused) {
      d.pause(id, x.task, x.paused[0]);
      d.resume(id, x.task, x.paused[1]);
    }
    if (x.end !== null) d.stop(id, x.task, x.end);
  };
  make(a, 'sess-a', s.a);
  make(b, 'sess-b', s.b);
  const created = [...a.events, ...b.events];
  const maxActiveSeen = { n: 0 };
  const tracked = (d: TimerDevice) => {
    d.sync();
    maxActiveSeen.n = Math.max(maxActiveSeen.n, server.maxActive);
  };
  // Each device synchronizes its earlier sessions first, then the new one, in the chosen order.
  for (const d of order === 'A' ? [a, b] : [b, a]) tracked(d);

  const heldCount = a.held.length + b.held.length;
  // The engineer settles each held session: it was running until it ended, or until now.
  for (const d of [a, b]) for (const h of [...d.held]) d.settle(h, { end: NOW });
  // Overlaps found in the log are settled by session identity, not by which device synchronized first.
  let d0 = derive(server.log, NOW);
  const decided: string[] = [];
  for (const [x, y] of d0.unconfirmedOverlaps.map(([p, q]) => [p, q] as const)) {
    const sx = d0.sessions.find((q) => q.sessionId === x);
    const sy = d0.sessions.find((q) => q.sessionId === y);
    if (!sx || !sy) continue;
    const [early, late] = sx.effectiveStart < sy.effectiveStart || (sx.effectiveStart === sy.effectiveStart && x < y) ? [sx, sy] : [sy, sx];
    const lateDevice = late.sessionId === 'sess-a' ? a : b;
    if (s.confirmBit) {
      lateDevice.amend(late.sessionId, late.taskId, { confirmOverlapWith: early.sessionId });
      decided.push('confirm');
    } else {
      const newStart = late.effectiveEnd > early.effectiveEnd ? early.effectiveEnd : late.effectiveStart;
      const newEnd = late.effectiveEnd > early.effectiveEnd ? late.effectiveEnd : late.effectiveStart;
      lateDevice.amend(late.sessionId, late.taskId, { trim: { start: newStart, end: newEnd } });
      decided.push('trim');
    }
    d0 = derive(server.log, NOW);
  }
  // A session still running is stopped by its own device. The engineer ends it now.
  for (const [d, id, x] of [
    [a, 'sess-a', s.a],
    [b, 'sess-b', s.b],
  ] as const) {
    if (x.end === null && !server.log.some((e) => e.sessionId === id && e.type === 'stop')) {
      d.stop(id, x.task, NOW);
      d.sync();
    }
  }
  // Stopping can create an overlap that did not exist while the session was open: settle it the same way.
  let final = derive(server.log, NOW);
  for (const [x, y] of final.unconfirmedOverlaps.map(([p, q]) => [p, q] as const)) {
    const sx = final.sessions.find((q) => q.sessionId === x);
    const sy = final.sessions.find((q) => q.sessionId === y);
    if (!sx || !sy) continue;
    const [early, late] = sx.effectiveStart < sy.effectiveStart || (sx.effectiveStart === sy.effectiveStart && x < y) ? [sx, sy] : [sy, sx];
    const lateDevice = late.sessionId === 'sess-a' ? a : b;
    if (s.confirmBit) lateDevice.amend(late.sessionId, late.taskId, { confirmOverlapWith: early.sessionId });
    else {
      const newStart = late.effectiveEnd > early.effectiveEnd ? early.effectiveEnd : late.effectiveStart;
      const newEnd = late.effectiveEnd > early.effectiveEnd ? late.effectiveEnd : late.effectiveStart;
      lateDevice.amend(late.sessionId, late.taskId, { trim: { start: newStart, end: newEnd } });
    }
    final = derive(server.log, NOW);
  }
  final = derive(server.log, NOW);
  return { server, created: [...created, ...a.events, ...b.events], final, heldCount, decided, maxActive: maxActiveSeen.n };
}

const key = (d: Derived) =>
  JSON.stringify({ sessions: d.sessions.map((x) => [x.sessionId, x.effectiveStart, x.effectiveEnd]).sort(), counted: d.countedMinutes, confirmed: d.confirmedOverlapMinutes });

describe('Spike 4: two running timers (BR-REC-010, BR-TMR-001, BR-TMR-012)', () => {
  it('BR-REC-010: the design example. Both events are kept, one timer runs, the engineer settles by new events', () => {
    const server = new TimerServer();
    const a = new TimerDevice('A', server);
    const b = new TimerDevice('B', server);
    a.start('s1', 'mix-vocals', 540); // 09:00 offline
    b.start('s2', 'edit-drums', 570); // 09:30 offline
    a.sync();
    b.sync();
    expect(server.active).toEqual({ sessionId: 's1' });
    expect(b.held.map((h) => [h.sessionId, h.blockedBy])).toEqual([['s2', 's1']]);
    expect(server.log.map((e) => e.eventId)).toEqual(['A-e1']);
    // B's session is still on B in a conflict record. Nothing was deleted, nothing was counted.
    expect(derive(server.log, 600).sessions.map((s) => s.sessionId)).toEqual(['s1']);
    // The engineer stops A at 09:30 and counts B from 09:30 until 10:00. No overlap, no confirmation.
    a.stop('s1', 'mix-vocals', 570);
    a.sync();
    const held = b.held[0];
    expect(held).toBeDefined();
    if (held) b.settle(held, { end: 600 });
    const d = derive(server.log, 600);
    expect(d.unconfirmedOverlaps).toEqual([]);
    expect(d.countedMinutes).toBe(30 + 30);
    expect(server.log.map((e) => e.eventId).sort()).toEqual(['A-e1', 'A-e2', 'B-e1', 'B-e2'].sort());
  });

  it('S4-AC5: 300 generated scenarios lose no event, never count an overlap twice unasked, and give the same result in either synchronization order', () => {
    const scenarios = fc.sample(scenarioArb, { numRuns: RUNS, seed: SEED });
    const stats = { scenarios: scenarios.length, held: 0, overlapsFoundAfterSync: 0, trimmed: 0, confirmed: 0, orderDiffers: 0, deletedEvents: 0, doubleCounted: 0, twoActive: 0, unsettled: 0, bothRunning: 0 };
    const problems: string[] = [];
    for (const [i, s] of scenarios.entries()) {
      const r1 = play(s, 'A');
      const r2 = play(s, 'B');
      stats.held += r1.heldCount;
      stats.trimmed += r1.decided.filter((x) => x === 'trim').length;
      stats.confirmed += r1.decided.filter((x) => x === 'confirm').length;
      stats.overlapsFoundAfterSync += r1.decided.length;
      if (s.a.end === null && s.b.end === null) stats.bothRunning += 1;
      for (const r of [r1, r2]) {
        const ids = new Set(r.server.log.map((e) => e.eventId));
        const lost = (r.created as TimerEvent[]).filter((e) => !ids.has(e.eventId));
        if (lost.length > 0) {
          stats.deletedEvents += 1;
          problems.push(`scenario ${String(i)}: ${String(lost.length)} events missing from the server log`);
        }
        if (r.maxActive > 1) stats.twoActive += 1;
        if (r.final.unconfirmedOverlaps.length > 0) {
          stats.unsettled += 1;
          problems.push(`scenario ${String(i)}: an overlap is still unconfirmed`);
        }
        // Counted time is the union plus the overlaps the engineer confirmed.
        const spans = r.final.sessions.map((x) => [x.effectiveStart, x.effectiveEnd] as const).sort((p, q) => p[0] - q[0]);
        let union = 0;
        let reach = -Infinity;
        for (const [st, en] of spans) {
          const from = Math.max(st, reach);
          if (en > from) union += en - from;
          reach = Math.max(reach, en);
        }
        if (r.final.countedMinutes !== union + r.final.confirmedOverlapMinutes) {
          stats.doubleCounted += 1;
          problems.push(`scenario ${String(i)}: counted ${String(r.final.countedMinutes)} but union ${String(union)} plus confirmed ${String(r.final.confirmedOverlapMinutes)}`);
        }
      }
      if (key(r1.final) !== key(r2.final)) {
        stats.orderDiffers += 1;
        problems.push(`scenario ${String(i)}: the result depends on which device synchronized first`);
      }
    }
    record('two-timers', { seed: SEED, ...stats, firstProblems: problems.slice(0, 8) });
    expect(problems.slice(0, 8)).toEqual([]);
    expect(stats.held).toBeGreaterThan(20);
    expect(stats.trimmed).toBeGreaterThan(5);
    expect(stats.confirmed).toBeGreaterThan(5);
  });
});
