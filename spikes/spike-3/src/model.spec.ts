import { describe, expect, it } from 'vitest';
import {
  canStart,
  DEFAULT_CONFIG,
  derive,
  detectSuspension,
  promptFor,
  type Heartbeat,
  type Observer,
  type RecoverPayload,
  type TimerEvent,
} from './model.js';

const H = 60 * 60 * 1000;
const M = 60 * 1000;
const S = 1000;
const T0 = Date.UTC(2026, 11, 14, 9, 0, 0);

let n = 0;
function ev(type: TimerEvent['type'], wall: number, mono: number, runtimeId = 'r1', extra: Partial<TimerEvent> = {}): TimerEvent {
  n += 1;
  return { eventId: `e${String(n)}`, sessionId: 's1', taskId: 't1', type, deviceId: 'd1', runtimeId, seq: n, wall, mono, ...extra };
}
function observer(runtimeId: string, wall: number, mono: number, alive: string[] = [runtimeId]): Observer {
  return { runtimeId, wall, mono, aliveRuntimes: new Set(alive) };
}
function recover(option: RecoverPayload['option'], endWall: number, lastAlive: RecoverPayload['lastAlive'], confirmedFullGap = false): RecoverPayload {
  return { option, endWall, lastAlive, confirmedFullGap, suspension: false };
}

describe('Spike 3: elapsed time (BR-TMR-004, BR-TMR-008)', () => {
  it('the worked example in timer-reliability.md section 4 gives 2090 s up to the last heartbeat', () => {
    const events = [ev('start', T0, 1000 * S), ev('pause', T0 + 10 * M, 1600 * S), ev('resume', T0 + 15 * M, 1900 * S)];
    const hb: Heartbeat = { sessionId: 's1', runtimeId: 'r1', wall: T0 + 39 * M + 50 * S, mono: 1900 * S + 1490 * S };
    const d = derive(events, hb, observer('r2', T0 + 90 * M, 5 * S));
    expect(d.status).toBe('interrupted');
    expect(d.displayMs).toBe(2090 * S);
    expect(d.confirmedMs).toBe(600 * S);
    const keep = ev('recover', T0 + 90 * M, 6 * S, 'r2', { recover: recover('keep-heartbeat', hb.wall, { runtimeId: 'r1', wall: hb.wall, mono: hb.mono }) });
    expect(derive([...events, keep], hb, observer('r2', T0 + 90 * M, 6 * S)).confirmedMs).toBe(2090 * S);
    const now = ev('recover', T0 + 90 * M, 6 * S, 'r2', { recover: recover('through-now', T0 + 90 * M, { runtimeId: 'r1', wall: hb.wall, mono: hb.mono }) });
    expect(derive([...events, now], hb, observer('r2', T0 + 90 * M, 6 * S)).confirmedMs).toBe(2090 * S + 50 * M + 10 * S);
  });

  it('S4 and S5: wall-clock jumps inside one runtime do not change elapsed time', () => {
    const events = [ev('start', T0, 1000), ev('pause', T0 - 2 * H, 1000 + 10 * M)];
    expect(derive(events, null, observer('r1', T0, 0)).confirmedMs).toBe(10 * M);
    const forward = [ev('start', T0, 1000), ev('pause', T0 + 5 * H, 1000 + 10 * M)];
    expect(derive(forward, null, observer('r1', T0, 0)).confirmedMs).toBe(10 * M);
  });

  it('S5: a wall clock behind the last heartbeat never gives a negative gap or duration', () => {
    const events = [ev('start', T0, 1000)];
    const hb: Heartbeat = { sessionId: 's1', runtimeId: 'r1', wall: T0 + 20 * M, mono: 1000 + 20 * M };
    const d = derive(events, hb, observer('r2', T0 + 5 * M, 1));
    expect(d.displayMs).toBe(20 * M);
    expect(d.flags).toContain('clock-behind-last-alive');
    const r = ev('recover', T0 + 5 * M, 2, 'r2', { recover: recover('custom-end', T0 + 2 * M, { runtimeId: 'r1', wall: hb.wall, mono: hb.mono }) });
    expect(derive([...events, r], hb, observer('r2', T0 + 5 * M, 3)).confirmedMs).toBe(2 * M);
  });
});

describe('Spike 3: recovery trigger boundaries (BR-REC-005, BR-REC-006, ADR-0009)', () => {
  const start = ev('start', T0, 1000);
  const hb: Heartbeat = { sessionId: 's1', runtimeId: 'r1', wall: T0 + H, mono: 1000 + H };
  const alive = { runtimeId: 'r1', wall: hb.wall, mono: hb.mono };
  const cases: [string, number, boolean][] = [
    ['11 h 59 min', 11 * H + 59 * M, false],
    ['exactly 12 h', 12 * H, true],
    ['12 h 1 min', 12 * H + M, true],
    ['three days', 72 * H, true],
  ];
  for (const [label, gap, exceeds] of cases) {
    it(`BR-REC-006: a gap of ${label} ${exceeds ? 'exceeds' : 'stays under'} the trigger`, () => {
      const nowWall = hb.wall + gap;
      const d = derive([start], hb, observer('r2', nowWall, 1));
      expect(d.gapMs).toBe(gap);
      expect(d.exceedsTrigger).toBe(exceeds);
      expect(promptFor(d)).toEqual({ required: true, preselected: 'keep-heartbeat', throughNowNeedsFullGapConfirmation: exceeds });
      const plain = ev('recover', nowWall, 2, 'r2', { recover: recover('through-now', nowWall, alive, false) });
      const deliberate = ev('recover', nowWall, 2, 'r2', { recover: recover('through-now', nowWall, alive, true) });
      const plainResult = derive([start, plain], hb, observer('r2', nowWall, 3));
      expect(plainResult.status).toBe(exceeds ? 'interrupted' : 'stopped');
      if (exceeds) expect(plainResult.rejected[0]?.reason).toBe('full-gap-needs-deliberate-confirmation');
      expect(derive([start, deliberate], hb, observer('r2', nowWall, 3)).confirmedMs).toBe(H + gap);
    });
  }

  it('BR-REC-005: changing the trigger in configuration changes the behavior with no code change', () => {
    const nowWall = hb.wall + 9 * H;
    expect(derive([start], hb, observer('r2', nowWall, 1)).exceedsTrigger).toBe(false);
    expect(derive([start], hb, observer('r2', nowWall, 1), { ...DEFAULT_CONFIG, recoveryTriggerMs: 8 * H }).exceedsTrigger).toBe(true);
  });

  it('BR-REC-009: with no heartbeat, the session start is the last alive time', () => {
    const d = derive([start], null, observer('r2', T0 + 3 * H, 1));
    expect(d.lastAlive).toEqual({ runtimeId: 'r1', wall: T0, mono: 1000 });
    expect(d.displayMs).toBe(0);
    expect(d.gapMs).toBe(3 * H);
  });
});

describe('Spike 3: decisions and the prompt (BR-REC-001 to BR-REC-004, BR-TMR-012)', () => {
  const start = ev('start', T0, 1000);
  const hb: Heartbeat = { sessionId: 's1', runtimeId: 'r1', wall: T0 + H, mono: 1000 + H };
  const alive = { runtimeId: 'r1', wall: hb.wall, mono: hb.mono };

  it('BR-TMR-012: no new session can start while one is interrupted', () => {
    expect(canStart(derive([start], hb, observer('r2', T0 + 2 * H, 1)))).toBe(false);
  });

  it('BR-REC-001: a runtime that is still alive cannot recover its own session without a detected suspension', () => {
    const r = ev('recover', T0 + H, 1000 + H, 'r1', { recover: recover('keep-heartbeat', hb.wall, alive) });
    const d = derive([start, r], hb, observer('r1', T0 + H, 1000 + H));
    expect(d.rejected[0]?.reason).toBe('recover-in-live-runtime-without-suspension');
    expect(d.status).toBe('running');
  });

  it('BR-REC-003: a custom end time outside the session is refused', () => {
    const r = ev('recover', T0 + 2 * H, 1, 'r2', { recover: recover('custom-end', T0 + 3 * H, alive) });
    expect(derive([start, r], hb, observer('r2', T0 + 2 * H, 2)).rejected[0]?.reason).toBe('custom-end-out-of-range');
  });

  it('a session owned by another live tab is shown, not interrupted (S13)', () => {
    const d = derive([start], hb, observer('r2', T0 + H + 5 * S, 1, ['r1', 'r2']));
    expect(d.status).toBe('running');
    expect(d.needsDecision).toBe(false);
  });
});

describe('Spike 3: duplicates and ordering (S8, S9)', () => {
  it('S8: duplicate events change nothing', () => {
    const events = [ev('start', T0, 1000), ev('pause', T0 + M, 1000 + M)];
    const once = derive(events, null, null);
    const twice = derive([...events, ...events.map((e) => ({ ...e }))], null, null);
    expect(twice.confirmedMs).toBe(once.confirmedMs);
  });

  it('S9: sorting by device sequence survives a backward clock change, sorting by wall time does not', () => {
    // Pause at 09:10, the clock is moved back one hour, resume and stop.
    const a = ev('start', T0, 1000);
    const b = ev('pause', T0 + 10 * M, 1000 + 10 * M);
    const c = ev('resume', T0 + 15 * M - H, 1000 + 15 * M);
    const d = ev('stop', T0 + 20 * M - H, 1000 + 20 * M);
    const bySeq = derive([d, c, b, a], null, null, DEFAULT_CONFIG, 'seq');
    const byWall = derive([d, c, b, a], null, null, DEFAULT_CONFIG, 'wall');
    expect(bySeq.confirmedMs).toBe(15 * M);
    expect(byWall.confirmedMs).not.toBe(15 * M);
    expect(byWall.rejected.length).toBeGreaterThan(0);
  });
});

describe('Spike 3: takeover and suspension (section 8, S2)', () => {
  const start = ev('start', T0, 1000);
  const hb: Heartbeat = { sessionId: 's1', runtimeId: 'r1', wall: T0 + 10 * M, mono: 1000 + 10 * M };
  const alive = { runtimeId: 'r1', wall: hb.wall, mono: hb.mono };

  it('an adopt event within two heartbeat intervals continues the session and counts the gap', () => {
    const adopt = ev('adopt', hb.wall + 20 * S, 50 * S, 'r2', { adopt: { previousRuntimeId: 'r1', lastAlive: alive } });
    const d = derive([start, adopt], hb, observer('r2', hb.wall + 30 * S, 60 * S));
    expect(d.status).toBe('running');
    expect(d.confirmedMs).toBe(10 * M + 20 * S);
    expect(d.displayMs).toBe(10 * M + 30 * S);
  });

  it('an adopt event beyond the bound is refused, so the session is interrupted', () => {
    const adopt = ev('adopt', hb.wall + 31 * S, 50, 'r2', { adopt: { previousRuntimeId: 'r1', lastAlive: alive } });
    const d = derive([start, adopt], hb, observer('r2', hb.wall + 40 * S, 60));
    expect(d.rejected[0]?.reason).toBe('adopt-gap-out-of-bound');
    expect(d.status).toBe('interrupted');
  });

  it('suspension is detected when the wall clock moved more than twice the interval beyond the monotonic clock', () => {
    expect(detectSuspension({ wall: 0, mono: 0 }, { wall: 45 * S, mono: 15 * S })).toBe(false);
    expect(detectSuspension({ wall: 0, mono: 0 }, { wall: 46 * S, mono: 15 * S })).toBe(true);
  });
});
