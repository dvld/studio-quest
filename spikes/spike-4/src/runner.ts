// Spike 4. Random two-device sequences and the oracle that checks them.
import fc from 'fast-check';
import { Device, Ledger, LOSSY, NO_FAULTS, type OpBody, type Strategy } from './device.js';
import { ENTITY_IDS, getTarget, mergeable, same, targetsOfOp, violations, type Doc, type MergePolicy, type Op } from './domain.js';
import { FakeServer, type ServerMode } from './server.js';

export const ALL_ENTITIES = [...ENTITY_IDS.notes, ...ENTITY_IDS.workflows, ...ENTITY_IDS.tasks, ...ENTITY_IDS.projects];

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export type Action =
  | { kind: 'edit'; device: 0 | 1; entity: number; seed: number }
  | { kind: 'sync'; device: 0 | 1; seed: number; lossy: boolean }
  | { kind: 'pull'; device: 0 | 1 }
  | { kind: 'offline'; device: 0 | 1 }
  | { kind: 'online'; device: 0 | 1 }
  | { kind: 'restart'; device: 0 | 1 }
  | { kind: 'resolve'; device: 0 | 1; entity: number; strategy: 0 | 1 | 2; seed: number };

const dev = fc.constantFrom(0 as const, 1 as const);
const entity = fc.oneof({ weight: 2, arbitrary: fc.nat(3) }, { weight: 1, arbitrary: fc.nat(ALL_ENTITIES.length - 1) });
export const actionArb: fc.Arbitrary<Action> = fc.oneof(
  { weight: 9, arbitrary: fc.record({ kind: fc.constant('edit' as const), device: dev, entity, seed: fc.nat() }) },
  { weight: 4, arbitrary: fc.record({ kind: fc.constant('sync' as const), device: dev, seed: fc.nat(), lossy: fc.boolean() }) },
  { weight: 2, arbitrary: fc.record({ kind: fc.constant('pull' as const), device: dev }) },
  { weight: 1, arbitrary: fc.record({ kind: fc.constant('offline' as const), device: dev }) },
  { weight: 1, arbitrary: fc.record({ kind: fc.constant('online' as const), device: dev }) },
  { weight: 1, arbitrary: fc.record({ kind: fc.constant('restart' as const), device: dev }) },
  {
    weight: 3,
    arbitrary: fc.record({ kind: fc.constant('resolve' as const), device: dev, entity, strategy: fc.constantFrom(0 as const, 1 as const, 2 as const), seed: fc.nat() }),
  },
);
export const sequenceArb = fc.array(actionArb, { minLength: 25, maxLength: 90 });

/** Builds one plausible edit for the document, or null. */
export function buildBody(doc: Doc, editId: string, rnd: () => number): OpBody | null {
  const pick = <T>(xs: T[]): T => xs[Math.floor(rnd() * xs.length)] as T;
  switch (doc.kind) {
    case 'note':
      return { type: 'note.edit', text: `${doc.state.text}[${editId}]` };
    case 'workflow': {
      if (rnd() < 0.5) {
        const phase = pick(Object.keys(doc.state.order));
        const order = [...(doc.state.order[phase] as string[])];
        for (let i = order.length - 1; i > 0; i -= 1) {
          const j = Math.floor(rnd() * (i + 1));
          [order[i], order[j]] = [order[j] as string, order[i] as string];
        }
        if (same(order, doc.state.order[phase])) order.reverse();
        return { type: 'workflow.reorder', phase, order };
      }
      return { type: 'workflow.budget.override', task: pick(Object.keys(doc.state.budgets)), minutes: 10 + Math.floor(rnd() * 100) };
    }
    case 'task': {
      const s = doc.state;
      const options: OpBody[] = [];
      const items = Object.keys(s.checklist);
      if (!s.completed) options.push({ type: 'task.checklist.set', item: pick(items), value: !s.checklist[pick(items)] });
      if (!s.completed && items.every((i) => s.checklist[i])) options.push({ type: 'task.complete', value: true });
      if (s.completed) options.push({ type: 'task.complete', value: false });
      options.push(s.flagged ? { type: 'task.flag.clear' } : { type: 'task.flag.set', note: `n${editId}` });
      const chosen = pick(options);
      if (chosen.type === 'task.checklist.set') {
        const item = pick(items);
        return { type: 'task.checklist.set', item, value: !s.checklist[item] };
      }
      return chosen;
    }
    case 'project': {
      const s = doc.state;
      const options: OpBody[] = [
        { type: 'project.set', field: 'name', value: `nm-${editId}` },
        { type: 'project.set', field: 'bpm', value: 60 + Math.floor(rnd() * 120) },
        { type: 'project.set', field: 'endDate', value: `d-${editId}` },
      ];
      if (s.status === 'active' && s.endDate !== null) options.push({ type: 'project.set', field: 'status', value: 'archived' });
      if (s.status === 'archived') options.push({ type: 'project.set', field: 'status', value: 'active' });
      if (s.status === 'active') options.push({ type: 'project.set', field: 'endDate', value: null });
      return pick(options);
    }
  }
}

export interface RunOptions {
  policy: MergePolicy;
  mode?: ServerMode;
  /** Run the settle phase with fault injection too. */
  lossySettle?: boolean;
}

export interface RunResult {
  problems: string[];
  metrics: Metrics;
  settledRounds: number;
}
export interface Metrics {
  edits: number;
  concurrentPairs: Record<string, { total: number; mergeable: number }>;
  pairCategories: Record<string, { total: number; mergeable: number }>;
  conflictRecords: Record<string, number>;
  conflictsTotal: number;
  rebased: number;
  staleResolutions: number;
  resolutions: number;
  preventedInvalid: number;
  maxChain: number;
  serverRequests: number;
  serverViolations: number;
}

const strategies: Strategy[] = ['mine', 'theirs', 'merge'];

export function runSequence(actions: readonly Action[], options: RunOptions): RunResult & { devices: Device[]; server: FakeServer; ledger: Ledger } {
  const server = new FakeServer(options.mode ?? 'versioned');
  const ledger = new Ledger();
  const devices = [new Device('A', server, ledger, options.policy), new Device('B', server, ledger, options.policy)];
  const d = (i: 0 | 1) => devices[i] as Device;
  for (const a of actions) {
    const rnd = mulberry32('seed' in a ? a.seed : 1);
    switch (a.kind) {
      case 'edit':
        d(a.device).edit(ALL_ENTITIES[a.entity] as string, (doc, editId) => buildBody(doc, editId, rnd));
        break;
      case 'sync':
        d(a.device).sync(a.lossy ? LOSSY : NO_FAULTS, rnd);
        break;
      case 'pull':
        if (d(a.device).online) d(a.device).pull();
        break;
      case 'offline':
        d(a.device).online = false;
        break;
      case 'online':
        d(a.device).online = true;
        break;
      case 'restart':
        devices[a.device] = Device.restore(d(a.device).serialize(), server, ledger, options.policy);
        break;
      case 'resolve':
        d(a.device).resolve(ALL_ENTITIES[a.entity] as string, strategies[a.strategy] as Strategy, rnd);
        break;
    }
  }
  const settledRounds = settle(devices, options.lossySettle ?? false);
  const { problems, metrics } = check(server, devices, ledger, options.policy);
  if (settledRounds < 0) problems.push('did not settle');
  return { problems, metrics, settledRounds, devices, server, ledger };
}

/** Everyone goes online, synchronizes and resolves until nothing is pending. Returns the rounds, or -1. */
export function settle(devices: Device[], lossy: boolean): number {
  const rnd = mulberry32(99);
  for (const x of devices) x.online = true;
  for (let round = 1; round <= 80; round += 1) {
    for (const x of [...devices].sort(() => rnd() - 0.5)) {
      x.sync(lossy && round < 6 ? LOSSY : NO_FAULTS, rnd);
      x.pull();
      for (const c of x.openConflicts()) x.resolve(c.entityId, strategies[Math.floor(rnd() * 3)] as Strategy, rnd);
    }
    if (devices.every((x) => !x.hasWork())) {
      for (const x of devices) x.pull();
      if (devices.every((x) => !x.hasWork())) return round;
    }
  }
  return -1;
}

// ------------------------------------------------------------------------------------------------
// The oracle. It uses the ledger of edits and their causal contexts, not the server's versions.

export function check(server: FakeServer, devices: Device[], ledger: Ledger, policy: MergePolicy): { problems: string[]; metrics: Metrics } {
  const problems: string[] = [];
  const edits = [...ledger.edits.values()];
  const content = edits.filter((e) => !e.resolve);
  const records = devices.flatMap((x) => x.allConflicts());
  const sides = (c: (typeof records)[number]) => new Set([...c.localOps, ...c.serverOps].map((o) => o.editId));

  // 1. Convergence and settledness.
  for (const x of devices)
    for (const [entityId, l] of x.entities) {
      const s = server.snapshot(entityId);
      if (l.pending.length > 0) problems.push(`${x.id}/${entityId}: pending operations remain`);
      if (l.conflicts.some((c) => c.status === 'open' || c.status === 'resolving')) problems.push(`${x.id}/${entityId}: unresolved conflict remains`);
      if (l.confirmed.version !== s.version || !same(l.confirmed.doc, s.doc)) problems.push(`${x.id}/${entityId}: did not converge to the server`);
    }

  // 2. Invariants on every document, and on every version the server ever held.
  for (const v of server.violationLog) problems.push(`invariant: ${v}`);
  for (const [id, e] of server.entries) for (const v of violations(e.doc)) problems.push(`invariant: ${id}: ${v}`);

  // 3. Each operation applied exactly once.
  for (const [id, e] of server.entries) {
    if (e.version - 1 !== e.appliedOps.size || e.applied.length !== e.appliedOps.size) problems.push(`${id}: version ${String(e.version)} does not match ${String(e.appliedOps.size)} applied operations`);
  }

  // 4. No edit silently lost: visible, overwritten by a later edit of its own history, or preserved in a conflict record.
  const preserved = new Set(records.flatMap((c) => [...sides(c)]));
  for (const e of content) {
    const final = server.entries.get(e.entityId)?.doc;
    if (!final) continue;
    const ok = targetsOfOp(e.op).every((t) => {
      if (final.prov[t] === e.editId) return true;
      return edits.some((o) => o.entityId === e.entityId && o.editId !== e.editId && o.ctx.has(e.editId) && (o.resolve || targetsOfOp(o.op).includes(t)));
    });
    if (!ok && !preserved.has(e.editId)) problems.push(`edit ${e.editId} on ${e.entityId} was lost silently`);
  }

  // 5. Every overlapping edit produced a record with both versions. Mergeable edits produced none.
  const pairs: Record<string, { total: number; mergeable: number }> = {};
  const categories: Record<string, { total: number; mergeable: number }> = {};
  const needless = new Map<string, boolean>();
  const byEntity = new Map<string, typeof edits>();
  for (const e of edits) byEntity.set(e.entityId, [...(byEntity.get(e.entityId) ?? []), e]);
  for (const [entityId, list] of byEntity) {
    let allMergeable = true;
    let anyPair = false;
    for (let i = 0; i < list.length; i += 1)
      for (let j = i + 1; j < list.length; j += 1) {
        const x = list[i];
        const y = list[j];
        if (!x || !y || x.device === y.device) continue;
        if (x.ctx.has(y.editId) || y.ctx.has(x.editId)) continue; // one had seen the other
        const merge = !x.resolve && !y.resolve && mergeable(x.op, y.op, policy);
        const bucket = (pairs[x.kind] ??= { total: 0, mergeable: 0 });
        bucket.total += 1;
        if (merge) bucket.mergeable += 1;
        const label = (e: (typeof edits)[number]) => (e.resolve ? 'resolve' : e.op.type);
        const sameTarget = !x.resolve && !y.resolve && targetsOfOp(x.op).some((t) => targetsOfOp(y.op).includes(t));
        const cat = (categories[`${x.kind}: ${[label(x), label(y)].sort().join(' + ')}${sameTarget ? ' (same target)' : ''}`] ??= { total: 0, mergeable: 0 });
        cat.total += 1;
        if (merge) cat.mergeable += 1;
        anyPair = true;
        if (merge) continue;
        allMergeable = false;
        const together = records.some((c) => c.entityId === entityId && sides(c).has(x.editId) && sides(c).has(y.editId));
        const absorbed = edits.some((r) => r.resolve && r.entityId === entityId && r.editId !== x.editId && r.editId !== y.editId && r.ctx.has(x.editId) !== r.ctx.has(y.editId));
        if (!together && !absorbed) problems.push(`overlap of ${x.editId} and ${y.editId} on ${entityId} has no conflict record holding both`);
      }
    if (anyPair && allMergeable && !list.some((e) => e.resolve)) needless.set(entityId, true);
  }
  for (const entityId of needless.keys()) if (records.some((c) => c.entityId === entityId)) problems.push(`needless conflict on ${entityId}`);

  // 6. A record holds both versions and is never deleted.
  for (const c of records) {
    if (c.localOps.length === 0 || c.serverOps.length === 0) problems.push(`record ${c.id} does not hold both versions`);
    if (c.status === 'open') problems.push(`record ${c.id} is still open`);
  }

  const conflictRecords: Record<string, number> = {};
  for (const c of records) conflictRecords[c.kind] = (conflictRecords[c.kind] ?? 0) + 1;
  const chain = (c: (typeof records)[number]): number => {
    let n = 1;
    let cur = c;
    while (cur.linkedTo) {
      const prev = records.find((r) => r.id === cur.linkedTo);
      if (!prev) break;
      n += 1;
      cur = prev;
    }
    return n;
  };
  const metrics: Metrics = {
    edits: content.length,
    concurrentPairs: pairs,
    pairCategories: categories,
    conflictRecords,
    conflictsTotal: records.length,
    rebased: devices.reduce((n, x) => n + x.stats.rebased, 0),
    staleResolutions: devices.reduce((n, x) => n + x.stats.staleResolutions, 0),
    resolutions: devices.reduce((n, x) => n + x.stats.resolutions, 0),
    preventedInvalid: devices.reduce((n, x) => n + x.stats.preventedInvalid, 0),
    maxChain: records.reduce((m, c) => Math.max(m, chain(c)), 0),
    serverRequests: server.requests,
    serverViolations: server.violationLog.length,
  };
  return { problems, metrics };
}

/** Everyday use: devices synchronize often, and offline stretches are short. */
export const frequentSyncActionArb: fc.Arbitrary<Action> = fc.oneof(
  { weight: 6, arbitrary: fc.record({ kind: fc.constant('edit' as const), device: dev, entity, seed: fc.nat() }) },
  { weight: 9, arbitrary: fc.record({ kind: fc.constant('sync' as const), device: dev, seed: fc.nat(), lossy: fc.boolean() }) },
  { weight: 5, arbitrary: fc.record({ kind: fc.constant('pull' as const), device: dev }) },
  { weight: 1, arbitrary: fc.record({ kind: fc.constant('offline' as const), device: dev }) },
  { weight: 2, arbitrary: fc.record({ kind: fc.constant('online' as const), device: dev }) },
  { weight: 1, arbitrary: fc.record({ kind: fc.constant('restart' as const), device: dev }) },
  {
    weight: 3,
    arbitrary: fc.record({ kind: fc.constant('resolve' as const), device: dev, entity, strategy: fc.constantFrom(0 as const, 1 as const, 2 as const), seed: fc.nat() }),
  },
);
export const frequentSyncSequenceArb = fc.array(frequentSyncActionArb, { minLength: 40, maxLength: 120 });

export { getTarget };
export type { Op };
