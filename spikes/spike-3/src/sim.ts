// Spike 3. A simulated device for property tests: true time, a wall clock that can jump, monotonic
// clocks per runtime, heartbeats with throttling, crashes, sleep, a second tab and an engineer.
import {
  canStart,
  DEFAULT_CONFIG,
  derive,
  detectSuspension,
  type AlivePoint,
  type Derived,
  type Heartbeat,
  type RecoverOption,
  type TimerConfig,
  type TimerEvent,
} from './model.js';

export type Action =
  | { kind: 'start' }
  | { kind: 'pause' }
  | { kind: 'resume' }
  | { kind: 'stop' }
  | { kind: 'wait'; ms: number }
  | { kind: 'crash'; afterMs: number }
  | { kind: 'restart' }
  | { kind: 'sleep'; ms: number }
  | { kind: 'jump'; ms: number }
  | { kind: 'openSecondTab' }
  | { kind: 'closeOwner'; waitMs: number }
  | { kind: 'decide'; option: RecoverOption; customFraction: number; confirmFullGap: boolean }
  | { kind: 'doubleClick' };

export interface SimOptions {
  config: TimerConfig;
  /** Whether the monotonic clock stops while the device sleeps (Unverified on real devices). */
  monoStopsDuringSleep: boolean;
  /** Suspension detection: wall minus monotonic only, or also a long gap between timer ticks. */
  detection: 'wall-minus-mono' | 'wall-minus-mono-or-tick-gap';
  /** Extra delay a throttled tab adds to each heartbeat, at most. */
  throttleMaxMs: number;
  /** A tick gap above this counts as a suspension (tick-gap detection only). */
  tickGapBoundMs: number;
}

export const DEFAULT_SIM: SimOptions = {
  config: DEFAULT_CONFIG,
  monoStopsDuringSleep: true,
  detection: 'wall-minus-mono',
  throttleMaxMs: 45_000,
  tickGapBoundMs: 5 * 60_000,
};

interface Runtime {
  id: string;
  alive: boolean;
  /** mono = monoAtStart + (awake true time since start) */
  monoAtStart: number;
  awakeMs: number;
  /** The last tick this runtime observed, for suspension detection. */
  lastTick: { wall: number; mono: number };
  suspendedSince?: AlivePoint;
}

export class Sim {
  t = 1_800_000_000_000; // true time
  wallOffset = 0;
  events: TimerEvent[] = [];
  heartbeats = new Map<string, Heartbeat>(); // per session
  sessionId = '';
  taskId = 'task-1';
  seq = 0;
  ids = 0;
  owner: Runtime;
  second: Runtime | null = null;
  // Oracle
  trueRunningMs = new Map<string, number>(); // per session: true time running while its runtime was alive and awake
  allowedExtraMs = new Map<string, number>(); // per session: explicit extensions and bounded adoption gaps
  maxHeartbeatGapMs = 0;
  engineerEventIds = new Set<string>();
  automaticAppends: TimerEvent[] = [];
  decisionsRejected = 0;
  log: string[] = [];

  constructor(readonly opts: SimOptions = DEFAULT_SIM) {
    this.owner = this.newRuntime();
  }

  get wall(): number {
    return this.t + this.wallOffset;
  }
  private newRuntime(): Runtime {
    const monoAtStart = 1000 + (this.ids % 7) * 13;
    const r: Runtime = { id: `rt-${String(this.ids++)}`, alive: true, monoAtStart, awakeMs: 0, lastTick: { wall: 0, mono: 0 } };
    r.lastTick = { wall: this.wall, mono: monoAtStart };
    return r;
  }
  private mono(r: Runtime): number {
    return r.monoAtStart + r.awakeMs;
  }
  private observer(r: Runtime) {
    const alive = new Set<string>();
    if (this.owner.alive) alive.add(this.owner.id);
    if (this.second?.alive) alive.add(this.second.id);
    return {
      runtimeId: r.id,
      wall: this.wall,
      mono: this.mono(r),
      aliveRuntimes: alive,
      ...(r.suspendedSince ? { suspendedSince: r.suspendedSince } : {}),
    };
  }
  sessionEvents(sessionId = this.sessionId): TimerEvent[] {
    return this.events.filter((e) => e.sessionId === sessionId);
  }
  derived(r: Runtime = this.owner, sessionId = this.sessionId): Derived {
    return derive(this.sessionEvents(sessionId), this.heartbeats.get(sessionId) ?? null, this.observer(r), this.opts.config);
  }
  private append(r: Runtime, type: TimerEvent['type'], extra: Partial<TimerEvent> = {}, byEngineer = true): TimerEvent {
    const e: TimerEvent = {
      eventId: `ev-${String(this.ids++)}`,
      sessionId: this.sessionId,
      taskId: this.taskId,
      type,
      deviceId: 'dev-1',
      runtimeId: r.id,
      seq: this.seq++,
      wall: this.wall,
      mono: this.mono(r),
      ...extra,
    };
    this.events.push(e);
    if (byEngineer) this.engineerEventIds.add(e.eventId);
    else this.automaticAppends.push(e);
    return e;
  }
  private writeHeartbeat(r: Runtime): void {
    this.heartbeats.set(this.sessionId, { sessionId: this.sessionId, runtimeId: r.id, wall: this.wall, mono: this.mono(r) });
  }
  private isRunningIn(r: Runtime): boolean {
    const d = this.derived(r);
    return d.status === 'running' && this.lastOpenRuntime() === r.id;
  }
  private lastOpenRuntime(): string | null {
    const ev = [...this.sessionEvents()].reverse().find((e) => ['start', 'resume', 'adopt'].includes(e.type));
    return ev ? ev.runtimeId : null;
  }

  /** True time passes while the device is awake. Heartbeats are written with throttling jitter. */
  private advance(ms: number, rand: () => number): void {
    let remaining = ms;
    while (remaining > 0) {
      const writer = [this.owner, this.second].find((r) => r?.alive && this.isRunningIn(r) && !r.suspendedSince) ?? null;
      const step = writer
        ? Math.min(remaining, this.opts.config.heartbeatIntervalMs + Math.floor(rand() * this.opts.throttleMaxMs))
        : remaining;
      if (writer) this.trueRunningMs.set(this.sessionId, (this.trueRunningMs.get(this.sessionId) ?? 0) + step);
      this.t += step;
      for (const r of [this.owner, this.second]) if (r?.alive) r.awakeMs += step;
      remaining -= step;
      if (writer && remaining >= 0) {
        // The gap between two heartbeats of a running, awake session.
        this.maxHeartbeatGapMs = Math.max(this.maxHeartbeatGapMs, step);
        this.tick(writer);
        if (!writer.suspendedSince) this.writeHeartbeat(writer);
      }
    }
  }

  /** A timer tick in a live runtime: suspension detection, nothing else. Never appends events. */
  private tick(r: Runtime): void {
    const now = { wall: this.wall, mono: this.mono(r) };
    const wallMinusMono = detectSuspension(r.lastTick, now, this.opts.config);
    const tickGap = this.opts.detection === 'wall-minus-mono-or-tick-gap' && now.mono - r.lastTick.mono > this.opts.tickGapBoundMs;
    if ((wallMinusMono || tickGap) && this.isRunningIn(r) && !r.suspendedSince) {
      const hb = this.heartbeats.get(this.sessionId);
      const open = [...this.sessionEvents()].reverse().find((e) => ['start', 'resume', 'adopt'].includes(e.type));
      r.suspendedSince =
        hb && hb.runtimeId === r.id
          ? { runtimeId: r.id, wall: hb.wall, mono: hb.mono }
          : { runtimeId: r.id, wall: open?.wall ?? this.wall, mono: open?.mono ?? this.mono(r) };
    }
    r.lastTick = now;
  }

  apply(a: Action, rand: () => number): void {
    const d = this.derived();
    switch (a.kind) {
      case 'start':
        if (canStart(d)) {
          this.sessionId = `s-${String(this.ids++)}`;
          this.append(this.owner, 'start');
          this.writeHeartbeat(this.owner);
          this.owner.lastTick = { wall: this.wall, mono: this.mono(this.owner) };
        }
        break;
      case 'pause':
      case 'stop':
      case 'resume':
        if (this.owner.alive && !this.owner.suspendedSince && !d.needsDecision) {
          const ok =
            (a.kind === 'pause' && d.status === 'running') ||
            (a.kind === 'resume' && d.status === 'paused') ||
            (a.kind === 'stop' && (d.status === 'running' || d.status === 'paused'));
          if (ok && (a.kind === 'resume' || this.lastOpenRuntime() === this.owner.id || d.status === 'paused')) {
            this.append(this.owner, a.kind);
            if (a.kind === 'resume') {
              this.writeHeartbeat(this.owner);
              this.owner.lastTick = { wall: this.wall, mono: this.mono(this.owner) };
            }
          }
        }
        break;
      case 'doubleClick': {
        // The same click delivered twice: a duplicate event with the same ID.
        const last = this.events[this.events.length - 1];
        if (last) this.events.push({ ...last });
        break;
      }
      case 'wait':
        if (this.owner.alive || this.second?.alive) this.advance(a.ms, rand);
        else this.t += a.ms;
        break;
      case 'sleep': {
        // True and wall time pass. The monotonic clock may or may not advance. No timer runs.
        this.t += a.ms;
        if (!this.opts.monoStopsDuringSleep) for (const r of [this.owner, this.second]) if (r?.alive) r.awakeMs += a.ms;
        // On wake, the next tick runs.
        for (const r of [this.owner, this.second]) if (r?.alive && this.isRunningIn(r)) this.tick(r);
        break;
      }
      case 'jump':
        this.wallOffset += a.ms;
        break;
      case 'crash': {
        // The runtime keeps running for afterMs after its last heartbeat, then dies without writing another.
        const writer = [this.owner, this.second].find((r) => r?.alive && this.isRunningIn(r) && !r.suspendedSince);
        if (writer) {
          const ms = Math.min(a.afterMs, this.opts.config.heartbeatIntervalMs - 1);
          this.trueRunningMs.set(this.sessionId, (this.trueRunningMs.get(this.sessionId) ?? 0) + ms);
          this.t += ms;
          for (const r of [this.owner, this.second]) if (r?.alive) r.awakeMs += ms;
        }
        this.owner.alive = false;
        if (this.second) this.second.alive = false;
        this.second = null;
        break;
      }
      case 'restart':
        if (!this.owner.alive) {
          this.owner = this.newRuntime();
          // The app derives on start. It never appends anything by itself.
          this.derived();
        }
        break;
      case 'openSecondTab':
        if (this.owner.alive && !this.second) this.second = this.newRuntime();
        break;
      case 'closeOwner': {
        if (!this.second || !this.owner.alive) break;
        const ownerWasRunning = this.isRunningIn(this.owner) && !this.owner.suspendedSince;
        this.owner.alive = false;
        // The second tab notices after waitMs.
        this.t += a.waitMs;
        this.second.awakeMs += a.waitMs;
        this.owner = this.second;
        this.second = null;
        const hb = this.heartbeats.get(this.sessionId);
        const dd = this.derived(this.owner);
        if (ownerWasRunning && dd.status === 'interrupted' && hb && dd.lastAlive) {
          const gap = this.wall - hb.wall;
          if (gap >= 0 && gap <= this.opts.config.adoptBoundFactor * this.opts.config.heartbeatIntervalMs) {
            // Automatic takeover within the bound: an adopt event, which is allowed by design.
            const e = this.append(this.owner, 'adopt', { adopt: { previousRuntimeId: hb.runtimeId, lastAlive: dd.lastAlive } }, false);
            this.allowedExtraMs.set(this.sessionId, (this.allowedExtraMs.get(this.sessionId) ?? 0) + gap);
            this.log.push(`adopt ${e.eventId} gap ${String(gap)}`);
            this.writeHeartbeat(this.owner);
            this.owner.lastTick = { wall: this.wall, mono: this.mono(this.owner) };
          }
        }
        break;
      }
      case 'decide': {
        if (!d.needsDecision || !d.lastAlive || !this.owner.alive) break;
        const start = this.sessionEvents().find((e) => e.type === 'start');
        const startWall = start?.wall ?? this.wall;
        let endWall = d.lastAlive.wall;
        if (a.option === 'custom-end') endWall = Math.round(startWall + a.customFraction * (this.wall - startWall));
        if (a.option === 'through-now') endWall = this.wall;
        const suspension = this.owner.suspendedSince !== undefined;
        const before = this.derived().confirmedMs;
        this.append(this.owner, 'recover', {
          recover: { option: a.option, endWall, lastAlive: d.lastAlive, confirmedFullGap: a.confirmFullGap, suspension },
        });
        const after = this.derived();
        if (after.status !== 'stopped') {
          this.decisionsRejected += 1;
        } else {
          // Explicit extensions are the engineer's choice and are allowed.
          const ext = Math.max(0, endWall - d.lastAlive.wall);
          this.allowedExtraMs.set(this.sessionId, (this.allowedExtraMs.get(this.sessionId) ?? 0) + ext);
          delete this.owner.suspendedSince;
          void before;
          if (a.option === 'discard-and-resume') {
            this.sessionId = `s-${String(this.ids++)}`;
            this.append(this.owner, 'start');
            this.writeHeartbeat(this.owner);
            this.owner.lastTick = { wall: this.wall, mono: this.mono(this.owner) };
          }
        }
        break;
      }
    }
  }

  sessions(): string[] {
    return [...new Set(this.events.map((e) => e.sessionId))];
  }
}
