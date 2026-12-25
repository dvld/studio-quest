// Spike 4. A fake server: one version per entity, a log, idempotency by operation ID (EP-VER, EP-IDM).
import { applyOp, clone, seedDocs, violations, type Doc, type Op } from './domain.js';

export type ServerMode = 'versioned' | 'last-writer-wins';
export type ApplyResult =
  | { status: 'APPLIED'; version: number }
  | { status: 'DUPLICATE_OPERATION'; version: number }
  | { status: 'STALE_VERSION'; current: number }
  | { status: 'NOT_FOUND' };

interface Entry {
  doc: Doc;
  version: number;
  log: { version: number; op: Op }[];
  appliedOps: Map<string, number>;
  applied: string[]; // edit IDs, in order
}

export interface Snapshot {
  doc: Doc;
  version: number;
  applied: string[];
  appliedOps: string[];
}

export class FakeServer {
  readonly entries = new Map<string, Entry>();
  readonly violationLog: string[] = [];
  requests = 0;

  /** 'last-writer-wins' is the negative control: it applies stale operations. */
  constructor(readonly mode: ServerMode = 'versioned') {
    for (const [id, doc] of seedDocs()) this.entries.set(id, { doc, version: 1, log: [], appliedOps: new Map(), applied: [] });
  }

  apply(op: Op): ApplyResult {
    this.requests += 1;
    const e = this.entries.get(op.entityId);
    if (!e) return { status: 'NOT_FOUND' };
    const done = e.appliedOps.get(op.opId);
    if (done !== undefined) return { status: 'DUPLICATE_OPERATION', version: done };
    if (this.mode === 'versioned' && op.baseVersion !== e.version) return { status: 'STALE_VERSION', current: e.version };
    e.doc = applyOp(e.doc, op);
    e.version += 1;
    e.log.push({ version: e.version, op: clone(op) });
    e.appliedOps.set(op.opId, e.version);
    e.applied.push(op.editId);
    for (const v of violations(e.doc)) this.violationLog.push(`${op.entityId} v${String(e.version)}: ${v}`);
    return { status: 'APPLIED', version: e.version };
  }

  snapshot(entityId: string): Snapshot {
    const e = this.entries.get(entityId);
    if (!e) throw new Error(`unknown entity ${entityId}`);
    return { doc: clone(e.doc), version: e.version, applied: [...e.applied], appliedOps: [...e.appliedOps.keys()] };
  }

  logSince(entityId: string, version: number): Op[] {
    const e = this.entries.get(entityId);
    return e ? e.log.filter((l) => l.version > version).map((l) => clone(l.op)) : [];
  }
}
