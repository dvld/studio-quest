import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG, derive, type TimerEvent } from './model.js';
import { DEFAULT_SIM, Sim, type Action, type SimOptions } from './sim.js';

const RUNS = Number(process.env['SPIKE_RUNS'] ?? 600);
const SEED = 20261215;
const resultsDir = join(import.meta.dirname, '..', 'results');
function record(name: string, data: unknown): void {
  mkdirSync(resultsDir, { recursive: true });
  writeFileSync(join(resultsDir, `${name}.json`), `${JSON.stringify(data, null, 2)}\n`);
}

const S = 1000;
const M = 60 * S;
const H = 60 * M;

const action: fc.Arbitrary<Action> = fc.oneof(
  { weight: 3, arbitrary: fc.constant<Action>({ kind: 'start' }) },
  { weight: 2, arbitrary: fc.constant<Action>({ kind: 'pause' }) },
  { weight: 2, arbitrary: fc.constant<Action>({ kind: 'resume' }) },
  { weight: 1, arbitrary: fc.constant<Action>({ kind: 'stop' }) },
  { weight: 6, arbitrary: fc.integer({ min: 1 * S, max: 20 * M }).map((ms): Action => ({ kind: 'wait', ms })) },
  { weight: 2, arbitrary: fc.integer({ min: 0, max: 14 * S }).map((afterMs): Action => ({ kind: 'crash', afterMs })) },
  { weight: 3, arbitrary: fc.constant<Action>({ kind: 'restart' }) },
  {
    weight: 2,
    arbitrary: fc
      .oneof(fc.integer({ min: 5 * S, max: 10 * M }), fc.integer({ min: 1 * H, max: 80 * H }))
      .map((ms): Action => ({ kind: 'sleep', ms })),
  },
  { weight: 1, arbitrary: fc.integer({ min: -3 * H, max: 3 * H }).map((ms): Action => ({ kind: 'jump', ms })) },
  { weight: 1, arbitrary: fc.constant<Action>({ kind: 'openSecondTab' }) },
  { weight: 1, arbitrary: fc.integer({ min: 0, max: 90 * S }).map((waitMs): Action => ({ kind: 'closeOwner', waitMs })) },
  {
    weight: 4,
    arbitrary: fc
      .record({
        option: fc.constantFrom('keep-heartbeat', 'custom-end', 'through-now', 'discard-and-resume' as const),
        customFraction: fc.double({ min: 0, max: 1, noNaN: true }),
        confirmFullGap: fc.boolean(),
      })
      .map((r): Action => ({ kind: 'decide', ...r })),
  },
  { weight: 1, arbitrary: fc.constant<Action>({ kind: 'doubleClick' }) },
);
const sequence = fc.array(action, { minLength: 20, maxLength: 80 });

function shuffleWithDuplicates(events: TimerEvent[], rand: () => number): TimerEvent[] {
  const copy = [...events, ...events.filter(() => rand() < 0.3).map((e) => ({ ...e }))];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [copy[i], copy[j]] = [copy[j] as TimerEvent, copy[i] as TimerEvent];
  }
  return copy;
}

interface Outcome {
  sessions: number;
  negative: number;
  inflatedMs: number; // largest confirmed time beyond true running time plus allowed extras
  lostWithKeepMs: number; // largest loss in sessions decided only with keep-heartbeat, per interruption
  automaticRecoverOrStop: number;
  recoverWithoutEngineer: number;
  orderDependent: number;
  wallSortDiffers: number;
  decisionsRejected: number;
  interrupted: number;
  maxHeartbeatGapMs: number;
}

function runOne(actions: Action[], opts: SimOptions, seed: number): Outcome {
  let s = seed;
  const rand = () => {
    s = (s * 1103515245 + 12345) % 2147483648;
    return s / 2147483648;
  };
  const sim = new Sim(opts);
  for (const a of actions) sim.apply(a, rand);
  const out: Outcome = {
    sessions: 0,
    negative: 0,
    inflatedMs: 0,
    lostWithKeepMs: 0,
    automaticRecoverOrStop: sim.automaticAppends.filter((e) => e.type === 'recover' || e.type === 'stop').length,
    recoverWithoutEngineer: sim.events.filter((e) => e.type === 'recover' && !sim.engineerEventIds.has(e.eventId)).length,
    orderDependent: 0,
    wallSortDiffers: 0,
    decisionsRejected: sim.decisionsRejected,
    interrupted: 0,
    maxHeartbeatGapMs: sim.maxHeartbeatGapMs,
  };
  for (const id of sim.sessions()) {
    out.sessions += 1;
    const events = sim.sessionEvents(id);
    const hb = sim.heartbeats.get(id) ?? null;
    const obs = {
      runtimeId: sim.owner.id,
      wall: sim.wall,
      mono: sim.owner.monoAtStart + sim.owner.awakeMs,
      aliveRuntimes: new Set(sim.owner.alive ? [sim.owner.id] : []),
      ...(sim.owner.suspendedSince ? { suspendedSince: sim.owner.suspendedSince } : {}),
    };
    const d = derive(events, hb, obs, opts.config);
    if (d.status === 'interrupted') out.interrupted += 1;
    if (d.confirmedMs < 0 || d.displayMs < 0 || d.pieces.some((p) => p.kind === 'mono' && p.ms < 0)) out.negative += 1;
    const truth = sim.trueRunningMs.get(id) ?? 0;
    const allowed = sim.allowedExtraMs.get(id) ?? 0;
    // Stopped sessions: confirmed. Others: what the screen shows without a decision.
    const counted = d.status === 'stopped' ? d.confirmedMs : d.displayMs;
    out.inflatedMs = Math.max(out.inflatedMs, counted - truth - allowed);
    const decisions = events.filter((e) => e.type === 'recover');
    if (d.status === 'stopped' && decisions.length > 0 && decisions.every((e) => e.recover?.option === 'keep-heartbeat')) {
      out.lostWithKeepMs = Math.max(out.lostWithKeepMs, (truth - d.confirmedMs) / decisions.length);
    }
    const shuffled = derive(shuffleWithDuplicates(events, rand), hb, obs, opts.config);
    if (shuffled.confirmedMs !== d.confirmedMs || shuffled.displayMs !== d.displayMs || shuffled.status !== d.status) out.orderDependent += 1;
    const byWall = derive(events, hb, obs, opts.config, 'wall');
    if (byWall.confirmedMs !== d.confirmedMs || byWall.status !== d.status) out.wallSortDiffers += 1;
  }
  return out;
}

function summarize(outcomes: Outcome[]) {
  const sum = (k: keyof Outcome) => outcomes.reduce((a, o) => a + o[k], 0);
  const max = (k: keyof Outcome) => outcomes.reduce((a, o) => Math.max(a, o[k]), 0);
  return {
    sequences: outcomes.length,
    sessions: sum('sessions'),
    interruptedAtEnd: sum('interrupted'),
    decisionsRejected: sum('decisionsRejected'),
    negative: sum('negative'),
    maxInflationMs: max('inflatedMs'),
    sequencesWithInflation: outcomes.filter((o) => o.inflatedMs > 0).length,
    maxLossPerInterruptionWithKeepMs: max('lostWithKeepMs'),
    maxHeartbeatGapMs: max('maxHeartbeatGapMs'),
    automaticRecoverOrStop: sum('automaticRecoverOrStop'),
    recoverWithoutEngineer: sum('recoverWithoutEngineer'),
    orderDependentSessions: sum('orderDependent'),
    sessionsWhereWallSortDiffers: sum('wallSortDiffers'),
  };
}

function sample(seed: number): Action[][] {
  return fc.sample(sequence, { numRuns: RUNS, seed });
}

describe('Spike 3: generated event and interruption sequences', () => {
  it('S3-AC1, S3-AC2, S3-AC4: no negative time, no inflation, no automatic decision, order independent (BR-TMR-008, BR-TMR-010, BR-REC-001)', () => {
    const outcomes = sample(SEED).map((a, i) => runOne(a, DEFAULT_SIM, SEED + i));
    const s = summarize(outcomes);
    record('property-default', { seed: SEED, options: { ...DEFAULT_SIM, config: DEFAULT_CONFIG }, ...s });
    expect(s.sequences).toBeGreaterThanOrEqual(500);
    expect(s.negative).toBe(0);
    expect(s.maxInflationMs).toBe(0);
    expect(s.automaticRecoverOrStop).toBe(0);
    expect(s.recoverWithoutEngineer).toBe(0);
    expect(s.orderDependentSessions).toBe(0);
    // Keeping time up to the last heartbeat loses at most one heartbeat gap per interruption.
    expect(s.maxLossPerInterruptionWithKeepMs).toBeLessThanOrEqual(s.maxHeartbeatGapMs + 15 * S);
  });

  it('S3-Q4: if the monotonic clock keeps running during sleep, which detection avoids inflation?', () => {
    const variants: Record<string, SimOptions> = {
      monoStops_wallMinusMono: DEFAULT_SIM,
      monoContinues_wallMinusMono: { ...DEFAULT_SIM, monoStopsDuringSleep: false },
      monoContinues_tickGap5min: { ...DEFAULT_SIM, monoStopsDuringSleep: false, detection: 'wall-minus-mono-or-tick-gap', tickGapBoundMs: 5 * M },
      monoContinues_tickGap2min: { ...DEFAULT_SIM, monoStopsDuringSleep: false, detection: 'wall-minus-mono-or-tick-gap', tickGapBoundMs: 2 * M },
      monoStops_tickGap2min: { ...DEFAULT_SIM, detection: 'wall-minus-mono-or-tick-gap', tickGapBoundMs: 2 * M },
    };
    const result: Record<string, unknown> = {};
    for (const [name, opts] of Object.entries(variants)) {
      const outcomes = sample(SEED + 7).map((a, i) => runOne(a, opts, SEED + 7 + i));
      result[name] = summarize(outcomes);
    }
    record('property-sleep-variants', { seed: SEED + 7, runs: RUNS, result });
    expect((result['monoStops_wallMinusMono'] as { maxInflationMs: number }).maxInflationMs).toBe(0);
  });
});
