// Spike 4. Two running timers (BR-REC-010, BR-TMR-001, BR-TMR-012). Times are whole minutes.
// The server holds one active session per user. A start refused with ACTIVE_TIMER_EXISTS keeps its
// events on the device in a conflict record. Settling is recorded as new events only: nothing is deleted.

export type TimerEventType = 'start' | 'pause' | 'resume' | 'stop' | 'adjust' | 'confirm-overlap';

export interface TimerEvent {
  eventId: string;
  sessionId: string;
  taskId: string;
  device: string;
  type: TimerEventType;
  wall: number;
  /** adjust: the replacement interval of the session (ADR-0027, replacement and not additive). */
  start?: number;
  end?: number;
  /** confirm-overlap: the other session whose overlap the engineer confirmed. */
  withSession?: string;
}

export type TimerResult = { status: 'APPLIED' } | { status: 'DUPLICATE_OPERATION' } | { status: 'ACTIVE_TIMER_EXISTS'; active: string } | { status: 'SESSION_NOT_ACTIVE' };

export class TimerServer {
  readonly log: TimerEvent[] = [];
  private readonly ids = new Set<string>();
  active: { sessionId: string } | null = null;
  maxActive = 0;
  /** Sessions whose start was refused: their events arrive only through settle(). */
  requests = 0;

  apply(ev: TimerEvent): TimerResult {
    this.requests += 1;
    if (this.ids.has(ev.eventId)) return { status: 'DUPLICATE_OPERATION' };
    if (ev.type === 'start') {
      if (this.active && this.active.sessionId !== ev.sessionId) return { status: 'ACTIVE_TIMER_EXISTS', active: this.active.sessionId };
      this.active = { sessionId: ev.sessionId };
    } else if (ev.type === 'pause' || ev.type === 'resume' || ev.type === 'stop') {
      if (!this.active || this.active.sessionId !== ev.sessionId) return { status: 'SESSION_NOT_ACTIVE' };
      if (ev.type === 'stop') this.active = null;
    }
    this.ids.add(ev.eventId);
    this.log.push(ev);
    this.maxActive = Math.max(this.maxActive, this.active ? 1 : 0);
    return { status: 'APPLIED' };
  }

  /** The settlement of a conflict: held events and new events, all appended in one step, idempotent. */
  settle(events: TimerEvent[]): TimerResult {
    this.requests += 1;
    for (const ev of events) {
      if (this.ids.has(ev.eventId)) continue;
      this.ids.add(ev.eventId);
      this.log.push(ev);
    }
    return { status: 'APPLIED' };
  }
}

export interface Held {
  sessionId: string;
  taskId: string;
  events: TimerEvent[];
  blockedBy: string;
}

export class TimerDevice {
  readonly events: TimerEvent[] = [];
  held: Held[] = [];
  private n = 0;
  constructor(
    readonly id: string,
    readonly server: TimerServer,
  ) {}

  private make(sessionId: string, taskId: string, type: TimerEventType, wall: number, extra: Partial<TimerEvent> = {}): TimerEvent {
    this.n += 1;
    const ev: TimerEvent = { eventId: `${this.id}-e${String(this.n)}`, sessionId, taskId, device: this.id, type, wall, ...extra };
    this.events.push(ev);
    return ev;
  }
  start(sessionId: string, taskId: string, wall: number): void {
    this.make(sessionId, taskId, 'start', wall);
  }
  pause(sessionId: string, taskId: string, wall: number): void {
    this.make(sessionId, taskId, 'pause', wall);
  }
  resume(sessionId: string, taskId: string, wall: number): void {
    this.make(sessionId, taskId, 'resume', wall);
  }
  stop(sessionId: string, taskId: string, wall: number): void {
    this.make(sessionId, taskId, 'stop', wall);
  }

  private sent = new Set<string>();
  /** Sends events in order. A refused start moves the whole session into a held conflict record. */
  sync(): void {
    for (const ev of this.events) {
      if (this.sent.has(ev.eventId)) continue;
      const heldSession = this.held.find((h) => h.sessionId === ev.sessionId);
      if (heldSession) {
        heldSession.events.push(ev);
        this.sent.add(ev.eventId);
        continue;
      }
      const res = this.server.apply(ev);
      if (res.status === 'ACTIVE_TIMER_EXISTS') {
        this.held.push({ sessionId: ev.sessionId, taskId: ev.taskId, events: [ev], blockedBy: res.active });
        this.sent.add(ev.eventId);
      } else this.sent.add(ev.eventId);
    }
  }

  /** The engineer settles a held session: its events are appended, with a stop if it was still running. Only new events are created. */
  settle(held: Held, plan: { end: number | null; trim?: { start: number; end: number }; confirmOverlapWith?: string }): void {
    const out: TimerEvent[] = [...held.events];
    const hasStop = held.events.some((e) => e.type === 'stop');
    if (!hasStop) {
      if (plan.end === null) throw new Error('a running held session needs an end time');
      this.n += 1;
      out.push({ eventId: `${this.id}-e${String(this.n)}`, sessionId: held.sessionId, taskId: held.taskId, device: this.id, type: 'stop', wall: plan.end });
    }
    out.push(...this.amendEvents(held.sessionId, held.taskId, plan));
    for (const e of out) if (!this.events.includes(e)) this.events.push(e);
    this.server.settle(out);
    this.held = this.held.filter((h) => h !== held);
  }

  /** The engineer settles an overlap between two finished sessions: a trim (a replacement interval) or a confirmation. */
  amend(sessionId: string, taskId: string, plan: { trim?: { start: number; end: number }; confirmOverlapWith?: string }): void {
    const out = this.amendEvents(sessionId, taskId, plan);
    this.events.push(...out);
    this.server.settle(out);
  }

  private amendEvents(sessionId: string, taskId: string, plan: { trim?: { start: number; end: number }; confirmOverlapWith?: string }): TimerEvent[] {
    const out: TimerEvent[] = [];
    if (plan.trim) {
      this.n += 1;
      out.push({ eventId: `${this.id}-e${String(this.n)}`, sessionId, taskId, device: this.id, type: 'adjust', wall: plan.trim.end, start: plan.trim.start, end: plan.trim.end });
    }
    if (plan.confirmOverlapWith) {
      this.n += 1;
      out.push({ eventId: `${this.id}-e${String(this.n)}`, sessionId, taskId, device: this.id, type: 'confirm-overlap', wall: 0, withSession: plan.confirmOverlapWith });
    }
    return out;
  }
}

// ----------------------------------------------------------------------------------------------
// Derived time. A pure function of the log.

export interface Derived {
  sessions: { sessionId: string; taskId: string; start: number; end: number | null; effectiveStart: number; effectiveEnd: number; paused: number }[];
  countedMinutes: number;
  unconfirmedOverlaps: [string, string, number][];
  confirmedOverlapMinutes: number;
}

export function derive(log: readonly TimerEvent[], now: number): Derived {
  const sessionIds = [...new Set(log.map((e) => e.sessionId))];
  const sessions = sessionIds.map((sessionId) => {
    const evs = log.filter((e) => e.sessionId === sessionId).sort((a, b) => a.wall - b.wall || a.eventId.localeCompare(b.eventId));
    const start = evs.find((e) => e.type === 'start');
    const stop = evs.find((e) => e.type === 'stop');
    let paused = 0;
    let pauseStart: number | null = null;
    for (const e of evs) {
      if (e.type === 'pause') pauseStart = e.wall;
      if (e.type === 'resume' && pauseStart !== null) {
        paused += e.wall - pauseStart;
        pauseStart = null;
      }
    }
    const adjust = [...evs].reverse().find((e) => e.type === 'adjust');
    const s = start?.wall ?? 0;
    const e = stop ? stop.wall : null;
    return {
      sessionId,
      taskId: start?.taskId ?? '',
      start: s,
      end: e,
      effectiveStart: adjust?.start ?? s,
      effectiveEnd: adjust?.end ?? e ?? now,
      paused,
    };
  });
  const len = (s: (typeof sessions)[number]) => Math.max(0, s.effectiveEnd - s.effectiveStart);
  const confirmed = new Set(log.filter((e) => e.type === 'confirm-overlap').map((e) => [e.sessionId, e.withSession].sort().join('|')));
  const unconfirmedOverlaps: [string, string, number][] = [];
  let confirmedOverlapMinutes = 0;
  let counted = sessions.reduce((n, s) => n + len(s), 0);
  for (let i = 0; i < sessions.length; i += 1)
    for (let j = i + 1; j < sessions.length; j += 1) {
      const a = sessions[i];
      const b = sessions[j];
      if (!a || !b) continue;
      const overlap = Math.max(0, Math.min(a.effectiveEnd, b.effectiveEnd) - Math.max(a.effectiveStart, b.effectiveStart));
      if (overlap === 0) continue;
      if (confirmed.has([a.sessionId, b.sessionId].sort().join('|'))) confirmedOverlapMinutes += overlap;
      else {
        unconfirmedOverlaps.push([a.sessionId, b.sessionId, overlap]);
        counted -= overlap; // never counted twice without a confirmation
      }
    }
  return { sessions, countedMinutes: counted, unconfirmedOverlaps, confirmedOverlapMinutes };
}
