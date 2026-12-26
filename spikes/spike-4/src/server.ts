// Spike 4. A fake server: one version per entity, a log, idempotency by operation ID (EP-VER, EP-IDM).
import { applyOp, clone, seedDocs, violations, type Doc, type Op } from './domain.js';

export type ServerMode = 'versioned' | 'last-writer-wins';
export type ApplyResult =
  | { status: 'APPLIED'; version: number }
  | { status: 'DUPLICATE_OPERATION'; version: number }
  | { status: 'STALE_VERSION'; current: number }
  | { status: 'CAPABILITY_NOT_ALLOWED' }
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
  /** Test hook standing in for the entitlements check: return false to refuse an operation. */
  gate: ((op: Op) => boolean) | null = null;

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
    // The entitlement and capability check comes before the version check (backend-and-aws.md, section 3).
    if (this.gate && !this.gate(op)) return { status: 'CAPABILITY_NOT_ALLOWED' };
    if (this.mode === 'versioned' && op.baseVersion !== e.version) return { status: 'STALE_VERSION', current: e.version };
    e.doc = applyOp(e.doc, op);
    e.version += 1;
    e.log.push({ version: e.version, op: clone(op) });
    e.appliedOps.set(op.opId, e.version);
    e.applied.push(op.editId);
    for (const v of violations(e.doc)) this.violationLog.push(`${op.entityId} v${String(e.version)}: ${v}`);
    return { status: 'APPLIED', version: e.version };
  }

  /** A text form of the whole server, for the browser harness to keep it across a page reload. */
  serialize(): string {
    return JSON.stringify({
      mode: this.mode,
      violationLog: this.violationLog,
      requests: this.requests,
      entries: [...this.entries.entries()].map(([id, e]) => [id, { ...e, appliedOps: [...e.appliedOps.entries()] }]),
    });
  }

  static restore(json: string): FakeServer {
    const data = JSON.parse(json) as { mode: ServerMode; violationLog: string[]; requests: number; entries: [string, Omit<Entry, 'appliedOps'> & { appliedOps: [string, number][] }][] };
    const s = new FakeServer(data.mode);
    s.violationLog.push(...data.violationLog);
    s.requests = data.requests;
    for (const [id, e] of data.entries) s.entries.set(id, { ...e, appliedOps: new Map(e.appliedOps) });
    return s;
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
