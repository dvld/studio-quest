// Spike 3 (throwaway, never merged). A pure timer model: events in, derived session out.
// No browser API, no real clock. Everything time-related comes in as data.

export type EventType = 'start' | 'pause' | 'resume' | 'stop' | 'recover' | 'adopt';
export type RecoverOption = 'keep-heartbeat' | 'custom-end' | 'through-now' | 'discard-and-resume';

/** The last moment the session's runtime was known to be alive. */
export interface AlivePoint {
  runtimeId: string;
  wall: number;
  mono: number;
}

export interface RecoverPayload {
  option: RecoverOption;
  /** The effective end chosen, as a wall-clock time. */
  endWall: number;
  /** The last alive point the prompt showed (a heartbeat, or the start when none exists). */
  lastAlive: AlivePoint;
  /** Deliberate confirmation of the full gap, required at or past the recovery trigger. */
  confirmedFullGap: boolean;
  /** True when the runtime itself detected a suspension (sleep) and recovers in place. */
  suspension: boolean;
}

export interface AdoptPayload {
  previousRuntimeId: string;
  lastAlive: AlivePoint;
}

export interface TimerEvent {
  eventId: string;
  sessionId: string;
  taskId: string;
  type: EventType;
  deviceId: string;
  runtimeId: string;
  /** Increasing per session and device, kept across runtimes through IndexedDB. */
  seq: number;
  wall: number;
  mono: number;
  recover?: RecoverPayload;
  adopt?: AdoptPayload;
}

export interface Heartbeat {
  sessionId: string;
  runtimeId: string;
  wall: number;
  mono: number;
}

export interface TimerConfig {
  recoveryTriggerMs: number;
  heartbeatIntervalMs: number;
  /** Suspension when wall delta minus monotonic delta exceeds this many heartbeat intervals. */
  suspendFactor: number;
  /** An adoption may bridge at most this many heartbeat intervals. */
  adoptBoundFactor: number;
}

export const DEFAULT_CONFIG: TimerConfig = {
  recoveryTriggerMs: 12 * 60 * 60 * 1000,
  heartbeatIntervalMs: 15_000,
  suspendFactor: 2,
  adoptBoundFactor: 2,
};

/** The runtime doing the deriving, when there is one. */
export interface Observer {
  runtimeId: string;
  wall: number;
  mono: number;
  /** Runtime IDs known to be alive right now (this one, and any live owner tab). */
  aliveRuntimes: ReadonlySet<string>;
  /** Set when this runtime detected a suspension of its own session. */
  suspendedSince?: AlivePoint;
}

export type Status = 'none' | 'running' | 'paused' | 'interrupted' | 'stopped';

export interface Derived {
  status: Status;
  taskId: string | null;
  /** Time that needs no further decision. */
  confirmedMs: number;
  /** For running: confirmed plus the live interval. For interrupted: capped at the last alive point. */
  displayMs: number;
  needsDecision: boolean;
  lastAlive: AlivePoint | null;
  gapMs: number | null;
  exceedsTrigger: boolean;
  /** Events that were refused: invalid transitions, invalid decisions, conflicting duplicates. */
  rejected: { eventId: string; reason: string }[];
  flags: string[];
  /** For audit and tests: how each confirmed piece came about. */
  pieces: { kind: 'mono' | 'recover-extension' | 'recover-trim' | 'adopt-gap'; ms: number; eventId: string }[];
}

export type SortKey = 'seq' | 'wall';

/** Duplicates by event ID are ignored. The same ID with different content is flagged. */
export function normalize(events: readonly TimerEvent[], sortKey: SortKey = 'seq'): { events: TimerEvent[]; flags: string[] } {
  const byId = new Map<string, TimerEvent>();
  const flags: string[] = [];
  for (const e of events) {
    const existing = byId.get(e.eventId);
    if (!existing) byId.set(e.eventId, e);
    else if (JSON.stringify(existing) !== JSON.stringify(e)) flags.push(`conflicting-duplicate:${e.eventId}`);
  }
  const unique = [...byId.values()];
  unique.sort((a, b) =>
    sortKey === 'seq'
      ? a.deviceId.localeCompare(b.deviceId) || a.seq - b.seq || a.eventId.localeCompare(b.eventId)
      : a.wall - b.wall || a.deviceId.localeCompare(b.deviceId) || a.seq - b.seq,
  );
  if (new Set(unique.map((e) => e.deviceId)).size > 1) flags.push('multi-device');
  return { events: unique, flags };
}

interface Open {
  wall: number;
  mono: number;
  runtimeId: string;
}

/** Elapsed from an open interval to its last alive point, using the monotonic clock only. */
function elapsedToAlive(open: Open, alive: AlivePoint): number {
  if (alive.runtimeId !== open.runtimeId) return 0; // no heartbeat in that runtime: the start is the last alive time
  return Math.max(0, alive.mono - open.mono);
}

export function derive(
  input: readonly TimerEvent[],
  heartbeat: Heartbeat | null,
  observer: Observer | null,
  config: TimerConfig = DEFAULT_CONFIG,
  sortKey: SortKey = 'seq',
): Derived {
  const { events, flags } = normalize(input, sortKey);
  const rejected: Derived['rejected'] = [];
  const pieces: Derived['pieces'] = [];
  let status: Status = 'none';
  let taskId: string | null = null;
  let confirmedMs = 0;
  let open: Open | null = null;
  let startWall = 0;

  const reject = (e: TimerEvent, reason: string) => rejected.push({ eventId: e.eventId, reason });

  for (const e of events) {
    switch (e.type) {
      case 'start':
        if (status !== 'none') reject(e, 'start-after-start');
        else {
          status = 'running';
          taskId = e.taskId;
          open = { wall: e.wall, mono: e.mono, runtimeId: e.runtimeId };
          startWall = e.wall;
        }
        break;
      case 'pause':
      case 'stop':
        if (e.type === 'pause' && status !== 'running') reject(e, 'pause-when-not-running');
        else if (e.type === 'stop' && status !== 'running' && status !== 'paused') reject(e, 'stop-when-not-active');
        else if (status === 'running' && open && open.runtimeId !== e.runtimeId) reject(e, 'other-runtime-needs-recover-or-adopt');
        else {
          if (status === 'running' && open) {
            const ms = e.mono - open.mono;
            if (ms < 0) flags.push(`negative-mono:${e.eventId}`);
            confirmedMs += Math.max(0, ms);
            pieces.push({ kind: 'mono', ms: Math.max(0, ms), eventId: e.eventId });
          }
          open = null;
          status = e.type === 'pause' ? 'paused' : 'stopped';
        }
        break;
      case 'resume':
        if (status !== 'paused') reject(e, 'resume-when-not-paused');
        else {
          status = 'running';
          open = { wall: e.wall, mono: e.mono, runtimeId: e.runtimeId };
        }
        break;
      case 'recover': {
        const r = e.recover;
        if (status !== 'running' || !open || !r) {
          reject(e, 'recover-when-not-running');
          break;
        }
        if (open.runtimeId === e.runtimeId && !r.suspension) {
          reject(e, 'recover-in-live-runtime-without-suspension');
          break;
        }
        const problem = checkDecision(r, startWall, e.wall, config);
        if (problem) {
          reject(e, problem);
          break;
        }
        const base = elapsedToAlive(open, r.lastAlive);
        confirmedMs += base;
        pieces.push({ kind: 'mono', ms: base, eventId: e.eventId });
        const delta = r.endWall - r.lastAlive.wall;
        if (delta >= 0) {
          confirmedMs += delta;
          if (delta > 0) pieces.push({ kind: 'recover-extension', ms: delta, eventId: e.eventId });
        } else {
          const trim = Math.min(base, -delta);
          confirmedMs -= trim;
          pieces.push({ kind: 'recover-trim', ms: -trim, eventId: e.eventId });
        }
        open = null;
        status = 'stopped';
        break;
      }
      case 'adopt': {
        const a = e.adopt;
        if (status !== 'running' || !open || !a || a.previousRuntimeId !== open.runtimeId || open.runtimeId === e.runtimeId) {
          reject(e, 'adopt-invalid');
          break;
        }
        const gap = e.wall - a.lastAlive.wall;
        const bound = config.adoptBoundFactor * config.heartbeatIntervalMs;
        if (gap < 0 || gap > bound) {
          reject(e, 'adopt-gap-out-of-bound');
          break;
        }
        const base = elapsedToAlive(open, a.lastAlive);
        confirmedMs += base + gap;
        pieces.push({ kind: 'mono', ms: base, eventId: e.eventId });
        pieces.push({ kind: 'adopt-gap', ms: gap, eventId: e.eventId });
        open = { wall: e.wall, mono: e.mono, runtimeId: e.runtimeId };
        break;
      }
    }
  }

  let displayMs = confirmedMs;
  let needsDecision = false;
  let lastAlive: AlivePoint | null = null;
  let gapMs: number | null = null;
  if (status === 'running' && open) {
    const live = observer?.aliveRuntimes.has(open.runtimeId) ?? false;
    const suspended = observer?.suspendedSince && observer.runtimeId === open.runtimeId;
    if (live && !suspended && observer && observer.runtimeId === open.runtimeId) {
      displayMs = confirmedMs + Math.max(0, observer.mono - open.mono);
    } else if (live && !suspended) {
      // Owned by another live tab: show its state, capped at the last heartbeat it wrote.
      const hb = heartbeat && heartbeat.runtimeId === open.runtimeId ? heartbeat : null;
      displayMs = confirmedMs + (hb ? Math.max(0, hb.mono - open.mono) : 0);
    } else {
      status = 'interrupted';
      needsDecision = true;
      lastAlive =
        observer?.suspendedSince ??
        (heartbeat && heartbeat.runtimeId === open.runtimeId
          ? { runtimeId: heartbeat.runtimeId, wall: heartbeat.wall, mono: heartbeat.mono }
          : { runtimeId: open.runtimeId, wall: open.wall, mono: open.mono });
      displayMs = confirmedMs + elapsedToAlive(open, lastAlive);
      if (observer) {
        gapMs = observer.wall - lastAlive.wall;
        if (gapMs < 0) flags.push('clock-behind-last-alive');
      }
    }
  }
  const exceedsTrigger = gapMs !== null && gapMs >= config.recoveryTriggerMs;
  return { status, taskId, confirmedMs, displayMs, needsDecision, lastAlive, gapMs, exceedsTrigger, rejected, flags, pieces };
}

/** Validation of an engineer's recovery decision. Returns a reason when it is refused. */
export function checkDecision(r: RecoverPayload, startWall: number, nowWall: number, config: TimerConfig): string | null {
  const gap = nowWall - r.lastAlive.wall;
  switch (r.option) {
    case 'keep-heartbeat':
    case 'discard-and-resume':
      return r.endWall === r.lastAlive.wall ? null : 'end-must-be-last-alive';
    case 'custom-end':
      return r.endWall >= startWall && r.endWall <= nowWall ? null : 'custom-end-out-of-range';
    case 'through-now':
      if (r.endWall !== nowWall) return 'through-now-must-end-now';
      if (gap >= config.recoveryTriggerMs && !r.confirmedFullGap) return 'full-gap-needs-deliberate-confirmation';
      return null;
  }
}

/** What the recovery prompt offers. The preselected option is always the safe one. */
export function promptFor(d: Derived): {
  required: boolean;
  preselected: RecoverOption;
  throughNowNeedsFullGapConfirmation: boolean;
} {
  return { required: d.needsDecision, preselected: 'keep-heartbeat', throughNowNeedsFullGapConfirmation: d.exceedsTrigger };
}

/** Starting a new session is refused while one is running, paused or interrupted. */
export function canStart(d: Derived): boolean {
  return d.status === 'none' || d.status === 'stopped';
}

/** Suspension inside one runtime: the wall clock moved much more than the monotonic clock. */
export function detectSuspension(
  previous: { wall: number; mono: number },
  now: { wall: number; mono: number },
  config: TimerConfig = DEFAULT_CONFIG,
): boolean {
  return now.wall - previous.wall - (now.mono - previous.mono) > config.suspendFactor * config.heartbeatIntervalMs;
}

/** Two sessions running at once across devices (S11): both are kept, and the engineer decides. */
export function concurrentRunning(sessions: readonly { sessionId: string; derived: Derived }[]): string[] {
  const running = sessions.filter((s) => s.derived.status === 'running' || s.derived.status === 'interrupted');
  return running.length > 1 ? running.map((s) => s.sessionId) : [];
}
