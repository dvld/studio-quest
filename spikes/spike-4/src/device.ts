// Spike 4. The client side: pending operations, conflict detection, rebasing, conflict records and
// resolution as an ordinary versioned operation (BR-CNF-001, -004, -005, -009, -010).
import {
  applyOp,
  clone,
  getTarget,
  kindOfOp,
  mergeable,
  same,
  setTarget,
  targetsOfDoc,
  violations,
  type Doc,
  type Kind,
  type MergePolicy,
  type Op,
} from './domain.js';
import type { FakeServer, Snapshot } from './server.js';

type Distribute<T> = T extends unknown ? Omit<T, 'opId' | 'editId' | 'device' | 'baseVersion' | 'entityId'> : never;
export type OpBody = Distribute<Op>;

export interface ConflictRecord {
  id: string;
  entityId: string;
  kind: Kind;
  baseVersion: number;
  baseDoc: Doc;
  localOps: Op[];
  localDoc: Doc;
  serverOps: Op[];
  serverDoc: Doc;
  serverVersion: number;
  linkedTo: string | null;
  status: 'open' | 'resolving' | 'resolved' | 'superseded';
  resolveOpId: string | null;
}

export interface Local {
  kind: Kind;
  confirmed: { version: number; doc: Doc; applied: string[] };
  pending: Op[];
  conflicts: ConflictRecord[];
  seen: string[];
  /** Operations the server refused for entitlement reasons. Kept, shown to the engineer, never deleted. */
  rejected?: Op[];
}

export interface EditInfo {
  editId: string;
  device: string;
  entityId: string;
  kind: Kind;
  op: Op;
  ctx: Set<string>;
  resolve: boolean;
}
export class Ledger {
  readonly edits = new Map<string, EditInfo>();
}

export interface Faults {
  lostAck: number;
  duplicate: number;
  reorder: number;
}
export const NO_FAULTS: Faults = { lostAck: 0, duplicate: 0, reorder: 0 };
export const LOSSY: Faults = { lostAck: 0.25, duplicate: 0.2, reorder: 0.2 };

export type Strategy = 'mine' | 'theirs' | 'merge';

export class Device {
  entities = new Map<string, Local>();
  online = true;
  counter = 0;
  conflictCounter = 0;
  stats = { rebased: 0, conflicts: 0, staleResolutions: 0, resolutions: 0, preventedInvalid: 0, editsWhileConflict: 0, rejected: 0 };

  constructor(
    readonly id: string,
    readonly server: FakeServer,
    readonly ledger: Ledger,
    readonly policy: MergePolicy,
  ) {
    for (const entityId of server.entries.keys()) {
      const s = server.snapshot(entityId);
      this.entities.set(entityId, { kind: s.doc.kind, confirmed: { version: s.version, doc: s.doc, applied: s.applied }, pending: [], conflicts: [], seen: [...s.applied] });
    }
  }

  // ------------------------------------------------------------------ reading

  local(entityId: string): Local {
    const l = this.entities.get(entityId);
    if (!l) throw new Error(`unknown entity ${entityId}`);
    return l;
  }
  openConflict(entityId: string): ConflictRecord | undefined {
    return this.local(entityId).conflicts.find((c) => c.status === 'open');
  }
  localDoc(entityId: string): Doc {
    const l = this.local(entityId);
    const open = this.openConflict(entityId);
    if (open) return open.localDoc;
    return l.pending.reduce((doc, op) => applyOp(doc, op), l.confirmed.doc);
  }
  allConflicts(): ConflictRecord[] {
    return [...this.entities.values()].flatMap((l) => l.conflicts);
  }
  openConflicts(): ConflictRecord[] {
    return this.allConflicts().filter((c) => c.status === 'open');
  }
  hasWork(): boolean {
    return [...this.entities.values()].some((l) => l.pending.length > 0 || l.conflicts.some((c) => c.status === 'open' || c.status === 'resolving'));
  }

  // ------------------------------------------------------------------ editing

  /** Makes a local edit. Returns null when the edit would break an invariant (the UI would not offer it). */
  edit(entityId: string, build: (doc: Doc, editId: string) => OpBody | null): Op | null {
    const l = this.local(entityId);
    this.counter += 1;
    const editId = `${this.id}${String(this.counter)}`;
    const doc = this.localDoc(entityId);
    const body = build(doc, editId);
    if (!body) return null;
    const op = { ...body, opId: `op-${editId}`, editId, device: this.id, entityId, baseVersion: l.confirmed.version } as Op;
    const next = applyOp(doc, op);
    if (violations(next).length > 0) return null;
    this.ledger.edits.set(editId, { editId, device: this.id, entityId, kind: l.kind, op, ctx: new Set(l.seen), resolve: false });
    const open = this.openConflict(entityId);
    if (open) {
      open.localOps.push(op);
      open.localDoc = next;
      this.stats.editsWhileConflict += 1;
    } else l.pending.push(op);
    l.seen.push(editId);
    return op;
  }

  // ------------------------------------------------------------------ synchronization

  pull(): void {
    for (const [entityId, l] of this.entities) {
      const s = this.server.snapshot(entityId);
      const open = this.openConflict(entityId);
      if (open) {
        open.serverDoc = s.doc;
        open.serverVersion = s.version;
        open.serverOps = this.server.logSince(entityId, open.baseVersion);
        l.confirmed = { version: s.version, doc: s.doc, applied: s.applied };
      } else if (l.pending.length === 0) {
        l.confirmed = { version: s.version, doc: s.doc, applied: s.applied };
        l.seen = [...new Set([...l.seen, ...s.applied])];
      }
    }
  }

  sync(faults: Faults, rnd: () => number): void {
    if (!this.online) return;
    const ids = [...this.entities.keys()].sort(() => rnd() - 0.5);
    for (const entityId of ids) this.flush(entityId, faults, rnd);
  }

  private flush(entityId: string, faults: Faults, rnd: () => number): void {
    const l = this.local(entityId);
    for (let guard = 0; l.pending.length > 0 && guard < 60; guard += 1) {
      if (l.pending.length > 1 && rnd() < faults.reorder) {
        // Delivery out of order: the second operation arrives before the first.
        this.server.apply({ ...(l.pending[1] as Op), baseVersion: l.confirmed.version + 1 });
      }
      const op = { ...(l.pending[0] as Op), baseVersion: l.confirmed.version };
      const res = this.server.apply(op);
      if (rnd() < faults.duplicate) this.server.apply(op); // a duplicate delivery, result ignored
      if (rnd() < faults.lostAck) return; // the response is lost: the device does not learn the result
      if (res.status === 'APPLIED') {
        l.confirmed = { version: res.version, doc: applyOp(l.confirmed.doc, op), applied: [...l.confirmed.applied, op.editId] };
        l.pending.shift();
        this.markResolved(entityId, op);
      } else if (res.status === 'CAPABILITY_NOT_ALLOWED') {
        // Not a conflict: the operation is beyond the tier. It is kept, the rest of the chain continues.
        l.rejected = [...(l.rejected ?? []), l.pending.shift() as Op];
        this.stats.rejected += 1;
      } else if (res.status === 'DUPLICATE_OPERATION' || (res.status === 'STALE_VERSION' && res.current >= op.baseVersion)) {
        if (this.reconcile(entityId) === 'conflict') return;
      } else return; // an operation ahead of the server (out of order) or a failure: try again later
    }
  }

  private markResolved(entityId: string, op: Op): void {
    if (op.type !== 'conflict.resolve') return;
    const c = this.local(entityId).conflicts.find((x) => x.resolveOpId === op.opId);
    if (c) c.status = 'resolved';
  }

  /** Learns what the server has, drops operations that were already applied, then rebases or records a conflict. */
  private reconcile(entityId: string): 'clean' | 'rebased' | 'conflict' {
    const l = this.local(entityId);
    const s: Snapshot = this.server.snapshot(entityId);
    const applied = new Set(s.appliedOps);
    const ownApplied: Op[] = [];
    while (l.pending.length > 0 && applied.has((l.pending[0] as Op).opId)) ownApplied.push(l.pending.shift() as Op);
    for (const op of ownApplied) this.markResolved(entityId, op);
    const ownIds = new Set(ownApplied.map((o) => o.opId));
    const foreign = this.server.logSince(entityId, l.confirmed.version).filter((o) => !ownIds.has(o.opId));
    const adopt = () => {
      l.confirmed = { version: s.version, doc: s.doc, applied: s.applied };
      l.seen = [...new Set([...l.seen, ...s.applied])];
    };
    if (l.pending.length === 0 || foreign.length === 0) {
      adopt();
      return 'clean';
    }
    if (l.pending.every((p) => foreign.every((f) => mergeable(p, f, this.policy)))) {
      adopt();
      this.stats.rebased += 1;
      return 'rebased';
    }
    // Conflict: both versions are kept in a record. The device's pending operations move into it.
    const baseDoc = ownApplied.reduce((doc, op) => applyOp(doc, op), l.confirmed.doc);
    const first = l.pending[0] as Op;
    const previous = first.type === 'conflict.resolve' ? l.conflicts.find((c) => c.resolveOpId === first.opId) : undefined;
    if (previous) {
      previous.status = 'superseded';
      this.stats.staleResolutions += 1;
    }
    this.conflictCounter += 1;
    const record: ConflictRecord = {
      id: `${this.id}-c${String(this.conflictCounter)}`,
      entityId,
      kind: l.kind,
      baseVersion: l.confirmed.version + ownApplied.length,
      baseDoc,
      localOps: [...l.pending],
      localDoc: l.pending.reduce((doc, op) => applyOp(doc, op), baseDoc),
      serverOps: foreign,
      serverDoc: s.doc,
      serverVersion: s.version,
      linkedTo: previous ? previous.id : null,
      status: 'open',
      resolveOpId: null,
    };
    l.conflicts.push(record);
    l.confirmed = { version: s.version, doc: s.doc, applied: s.applied };
    l.pending = [];
    this.stats.conflicts += 1;
    return 'conflict';
  }

  // ------------------------------------------------------------------ resolution

  /** The engineer resolves the open conflict of an entity: choose mine, choose theirs, or merge per target. */
  resolve(entityId: string, strategy: Strategy, rnd: () => number): boolean {
    const l = this.local(entityId);
    const c = this.openConflict(entityId);
    if (!c || !this.online) return false;
    const s = this.server.snapshot(entityId);
    c.serverDoc = s.doc;
    c.serverVersion = s.version;
    c.serverOps = this.server.logSince(entityId, c.baseVersion);
    this.counter += 1;
    const editId = `${this.id}${String(this.counter)}`;

    let resolved = strategy === 'mine' ? clone(c.localDoc) : clone(s.doc);
    if (strategy === 'merge') resolved = this.mergeDocs(c, s.doc, editId, rnd);
    return this.submitResolution(entityId, c, s, resolved, editId);
  }

  /**
   * The engineer's choices from the compare view: for each target, this device's value or the other device's.
   * For a note, `noteText` is the merged text. Returns false when the result would break an invariant.
   */
  resolveWith(entityId: string, picks: Record<string, 'mine' | 'theirs'>, noteText?: string): boolean {
    const c = this.openConflict(entityId);
    if (!c || !this.online) return false;
    const s = this.server.snapshot(entityId);
    c.serverDoc = s.doc;
    c.serverVersion = s.version;
    c.serverOps = this.server.logSince(entityId, c.baseVersion);
    this.counter += 1;
    const editId = `${this.id}${String(this.counter)}`;
    const resolved = clone(s.doc);
    if (resolved.kind === 'note' && noteText !== undefined) {
      resolved.state.text = noteText;
      resolved.prov['text'] = editId;
    } else {
      for (const target of targetsOfDoc(resolved)) {
        const pick = picks[target] ?? 'theirs';
        if (pick === 'mine') setTarget(resolved, target, getTarget(c.localDoc, target), c.localDoc.prov[target] ?? '');
      }
    }
    return this.submitResolution(entityId, c, s, resolved, editId, true);
  }

  private submitResolution(entityId: string, c: ConflictRecord, s: Snapshot, resolvedIn: Doc, editId: string, strict = false): boolean {
    const l = this.local(entityId);
    let resolved = resolvedIn;
    if (violations(resolved).length > 0) {
      if (strict) return false;
      resolved = clone(s.doc); // the interface would not offer an invalid result
      this.stats.preventedInvalid += 1;
    }
    const sidesIds = [...c.localOps, ...c.serverOps].map((o) => o.editId);
    const ctx = new Set([...l.seen, ...s.applied, ...sidesIds]);
    const op = {
      type: 'conflict.resolve',
      opId: `op-${editId}`,
      editId,
      entityId,
      device: this.id,
      baseVersion: s.version,
      state: resolved.state,
      prov: resolved.prov,
      resolves: [c.id],
    } as Op;
    this.ledger.edits.set(editId, { editId, device: this.id, entityId, kind: l.kind, op, ctx, resolve: true });
    l.seen = [...ctx, editId];
    l.confirmed = { version: s.version, doc: s.doc, applied: s.applied };
    l.pending = [op];
    c.status = 'resolving';
    c.resolveOpId = op.opId;
    this.stats.resolutions += 1;
    return true;
  }

  /** A three-way merge per target. Targets only one side changed are taken automatically. Overlaps are chosen. */
  private mergeDocs(c: ConflictRecord, serverDoc: Doc, editId: string, rnd: () => number): Doc {
    const out = clone(c.localDoc);
    if (out.kind === 'note' && serverDoc.kind === 'note' && c.localDoc.kind === 'note') {
      const tokens = (t: string): string[] => t.match(/\[[^\]]+\]/g) ?? [];
      const theirs = tokens(serverDoc.state.text);
      const mine = tokens(c.localDoc.state.text).filter((t) => !theirs.includes(t));
      out.state.text = [...theirs, ...mine].join('');
      out.prov['text'] = editId;
      return out;
    }
    for (const target of targetsOfDoc(out)) {
      const base = getTarget(c.baseDoc, target);
      const mine = getTarget(c.localDoc, target);
      const theirs = getTarget(serverDoc, target);
      if (same(mine, theirs)) continue;
      if (same(mine, base)) setTarget(out, target, theirs, serverDoc.prov[target] ?? '');
      else if (same(theirs, base)) continue;
      else {
        const pick = rnd();
        if (pick < 0.45) continue; // keep mine
        if (pick < 0.9) setTarget(out, target, theirs, serverDoc.prov[target] ?? '');
        else this.manualValue(out, target, editId);
      }
    }
    return out;
  }

  /** The engineer types a value that is neither side's. */
  private manualValue(doc: Doc, target: string, editId: string): void {
    if (doc.kind === 'workflow') {
      if (target.startsWith('budget:')) setTarget(doc, target, 99, editId);
      else setTarget(doc, target, [...(getTarget(doc, target) as string[])].reverse(), editId);
    } else if (doc.kind === 'project') {
      if (target === 'name') setTarget(doc, target, `manual-${editId}`, editId);
      else if (target === 'bpm') setTarget(doc, target, 140, editId);
    }
  }

  // ------------------------------------------------------------------ restart

  serialize(): string {
    return JSON.stringify({ id: this.id, online: this.online, counter: this.counter, conflictCounter: this.conflictCounter, stats: this.stats, entities: [...this.entities.entries()] });
  }

  static restore(json: string, server: FakeServer, ledger: Ledger, policy: MergePolicy): Device {
    const data = JSON.parse(json) as { id: string; online: boolean; counter: number; conflictCounter: number; stats: Device['stats']; entities: [string, Local][] };
    const d = new Device(data.id, server, ledger, policy);
    d.online = data.online;
    d.counter = data.counter;
    d.conflictCounter = data.conflictCounter;
    d.stats = data.stats;
    d.entities = new Map(data.entities);
    return d;
  }
}

export { kindOfOp };
