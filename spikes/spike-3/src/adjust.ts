// Spike 3. Time corrections: immutable adjustment events with replacement durations (ADR-0027).
// Adjustments point at their parent adjustment (null for the original events). The integer
// priorVersion of the design is kept for comparison: it is ambiguous once a conflict is resolved.

export interface Adjustment {
  adjustmentId: string;
  targetEventId: string;
  /** The design's integer version. */
  priorVersion: number;
  /** Proposed in this spike: the adjustment this one builds on, null for the original events. */
  parentId: string | null;
  proposedMs: number;
  reason: string;
  resolves: string[];
  overlapConfirmedWith: string[];
  createdAt: number;
}

export interface Entry {
  /** The stop or recover event that closes the session. */
  targetEventId: string;
  startWall: number;
  pausedMs: number;
  originalMs: number;
}

export type AdjustStatus = 'original' | 'pending' | 'confirmed' | 'conflict';

export interface Effective {
  effectiveMs: number;
  status: AdjustStatus;
  lastConfirmedMs: number;
  proposals: { adjustmentId: string; proposedMs: number }[];
  history: string[];
  headId: string | null;
  /** The adjustment whose duration is in effect, null for the original events. */
  sourceId: string | null;
  lastConfirmedSourceId: string | null;
  heldForOverlap: boolean;
}

function unique(adjustments: readonly Adjustment[]): Adjustment[] {
  const byId = new Map<string, Adjustment>();
  for (const a of adjustments) if (!byId.has(a.adjustmentId)) byId.set(a.adjustmentId, a);
  return [...byId.values()].sort((a, b) => a.adjustmentId.localeCompare(b.adjustmentId));
}

/** Effective duration of one entry from the set of its adjustments and the server confirmations. */
export function effectiveOf(entry: Entry, all: readonly Adjustment[], confirmed: ReadonlySet<string>): Effective {
  const adjustments = unique(all).filter((a) => a.targetEventId === entry.targetEventId);
  const byId = new Map(adjustments.map((a) => [a.adjustmentId, a]));
  const resolved = new Set(adjustments.flatMap((a) => a.resolves));
  const hasChild = new Set(adjustments.map((a) => a.parentId).filter((p): p is string => p !== null));
  const heads = adjustments.filter((a) => !hasChild.has(a.adjustmentId) && !resolved.has(a.adjustmentId));
  const history = adjustments.map((a) => a.adjustmentId);

  const ancestors = (id: string | null): (string | null)[] => {
    const path: (string | null)[] = [];
    let cur = id;
    while (cur !== null) {
      path.push(cur);
      cur = byId.get(cur)?.parentId ?? null;
    }
    path.push(null);
    return path;
  };
  const durationAt = (id: string | null) => (id === null ? entry.originalMs : (byId.get(id)?.proposedMs ?? entry.originalMs));
  const lastConfirmedFrom = (id: string | null): { ms: number; id: string | null } => {
    for (const a of ancestors(id)) if (a === null || confirmed.has(a)) return { ms: durationAt(a), id: a };
    return { ms: entry.originalMs, id: null };
  };

  if (heads.length === 0) {
    return { effectiveMs: entry.originalMs, status: 'original', lastConfirmedMs: entry.originalMs, proposals: [], history, headId: null, sourceId: null, lastConfirmedSourceId: null, heldForOverlap: false };
  }
  if (heads.length === 1) {
    const head = heads[0] as Adjustment;
    const isConfirmed = confirmed.has(head.adjustmentId);
    const last = lastConfirmedFrom(head.adjustmentId);
    return {
      effectiveMs: head.proposedMs,
      status: isConfirmed ? 'confirmed' : 'pending',
      lastConfirmedMs: last.ms,
      proposals: [],
      history,
      headId: head.adjustmentId,
      sourceId: head.adjustmentId,
      lastConfirmedSourceId: last.id,
      heldForOverlap: false,
    };
  }
  // Concurrent branches: hold at the last confirmed duration of the version they share.
  const paths = heads.map((h) => ancestors(h.adjustmentId));
  const common = (paths[0] ?? [null]).find((p) => paths.every((path) => path.includes(p))) ?? null;
  const held = lastConfirmedFrom(common);
  return {
    effectiveMs: held.ms,
    status: 'conflict',
    lastConfirmedMs: held.ms,
    sourceId: held.id,
    lastConfirmedSourceId: held.id,
    proposals: heads.map((h) => ({ adjustmentId: h.adjustmentId, proposedMs: h.proposedMs })),
    history,
    headId: null,
    heldForOverlap: false,
  };
}

/** The design's integer versions: the adjustments a child with this priorVersion could build on. */
export function candidatesByInteger(entry: Entry, all: readonly Adjustment[], priorVersion: number): string[] {
  const adjustments = unique(all).filter((a) => a.targetEventId === entry.targetEventId);
  return adjustments.filter((a) => a.priorVersion + 1 === priorVersion).map((a) => a.adjustmentId);
}

export interface Interval {
  start: number;
  end: number;
}
export function occupied(entry: Entry, effectiveMs: number): Interval {
  return { start: entry.startWall, end: entry.startWall + effectiveMs + entry.pausedMs };
}
export function overlapMs(a: Interval, b: Interval): number {
  return Math.max(0, Math.min(a.end, b.end) - Math.max(a.start, b.start));
}

export type Validation =
  | { ok: true }
  | { ok: false; reason: 'negative' | 'in-future' }
  | { ok: false; reason: 'overlap'; overlaps: { targetEventId: string; overlapMs: number }[]; offeredMs: number | null };

/** The checks made when an engineer saves a correction (BR-TMR-015). */
export function validate(
  entry: Entry,
  proposedMs: number,
  others: readonly { entry: Entry; effectiveMs: number }[],
  nowWall: number,
  confirmedWith: readonly string[] = [],
): Validation {
  if (proposedMs < 0) return { ok: false, reason: 'negative' };
  const mine = occupied(entry, proposedMs);
  if (mine.end > nowWall) return { ok: false, reason: 'in-future' };
  const overlaps = others
    .filter((o) => o.entry.targetEventId !== entry.targetEventId)
    .map((o) => ({ targetEventId: o.entry.targetEventId, overlapMs: overlapMs(mine, occupied(o.entry, o.effectiveMs)) }))
    .filter((o) => o.overlapMs > 0 && !confirmedWith.includes(o.targetEventId));
  if (overlaps.length === 0) return { ok: true };
  // The longest duration that overlaps nothing, if any.
  const intervals = others.filter((o) => o.entry.targetEventId !== entry.targetEventId).map((o) => occupied(o.entry, o.effectiveMs));
  const coveringStart = intervals.some((i) => i.start <= entry.startWall && i.end > entry.startWall);
  const nextStart = Math.min(...intervals.filter((i) => i.start > entry.startWall).map((i) => i.start), Infinity);
  const offered = coveringStart ? null : Math.min(proposedMs, nextStart - entry.startWall - entry.pausedMs);
  return { ok: false, reason: 'overlap', overlaps, offeredMs: offered !== null && offered >= 0 ? offered : null };
}

/**
 * All entries together. An overlap between entries that nobody confirmed (for example two devices
 * corrected different entries offline) holds every adjustment involved at its last confirmed
 * duration, so time is never double-counted silently. Holding all of them, not only the
 * later-synchronized one, keeps the result independent of synchronization order.
 */
export function effectiveAll(entries: readonly Entry[], all: readonly Adjustment[], confirmed: ReadonlySet<string>): Map<string, Effective> {
  const result = new Map(entries.map((e) => [e.targetEventId, effectiveOf(e, all, confirmed)]));
  const byId = new Map(unique(all).map((a) => [a.adjustmentId, a]));
  for (let round = 0; round < entries.length + 1; round += 1) {
    let changed = false;
    for (const a of entries) {
      for (const b of entries) {
        if (a.targetEventId >= b.targetEventId) continue;
        const ea = result.get(a.targetEventId) as Effective;
        const eb = result.get(b.targetEventId) as Effective;
        if (overlapMs(occupied(a, ea.effectiveMs), occupied(b, eb.effectiveMs)) === 0) continue;
        const confirmedPair =
          (ea.sourceId !== null && byId.get(ea.sourceId)?.overlapConfirmedWith.includes(b.targetEventId)) ||
          (eb.sourceId !== null && byId.get(eb.sourceId)?.overlapConfirmedWith.includes(a.targetEventId));
        if (confirmedPair) continue;
        for (const [entry, eff] of [
          [a, ea],
          [b, eb],
        ] as const) {
          if (eff.status === 'pending' || eff.status === 'confirmed') {
            if (eff.effectiveMs !== eff.lastConfirmedMs || eff.status === 'pending') {
              result.set(entry.targetEventId, { ...eff, effectiveMs: eff.lastConfirmedMs, sourceId: eff.lastConfirmedSourceId, heldForOverlap: true });
              changed = true;
            }
          }
        }
      }
    }
    if (!changed) break;
  }
  return result;
}
