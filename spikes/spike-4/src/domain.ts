// Spike 4 (throwaway, never merged). Entities, operations and the rules that decide overlap.
// Plain terms only: no RPG vocabulary. No clock, no randomness, no browser API.

export type Kind = 'note' | 'workflow' | 'task' | 'project';
export type Prov = Record<string, string>;

export interface NoteState {
  text: string; // tokens like "[e12]"; an edit adds its own token
}
export interface WorkflowState {
  order: Record<string, string[]>; // workflow phase -> ordered task ids
  budgets: Record<string, number>; // task id -> minutes
}
export interface TaskState {
  completed: boolean;
  checklist: Record<string, boolean>;
  revisions: number;
  flagged: boolean;
  flagNote: string;
}
export interface ProjectState {
  name: string;
  bpm: number;
  status: 'active' | 'archived';
  endDate: string | null;
}

/** A document: the state plus provenance (the edit that last wrote each target). Provenance is test instrumentation. */
export type Doc =
  | { kind: 'note'; state: NoteState; prov: Prov }
  | { kind: 'workflow'; state: WorkflowState; prov: Prov }
  | { kind: 'task'; state: TaskState; prov: Prov }
  | { kind: 'project'; state: ProjectState; prov: Prov };

interface OpBase {
  opId: string;
  editId: string;
  entityId: string;
  device: string;
  baseVersion: number;
}
export type ProjectField = 'name' | 'bpm' | 'status' | 'endDate';
export type Op = OpBase &
  (
    | { type: 'note.edit'; text: string }
    | { type: 'workflow.reorder'; phase: string; order: string[] }
    | { type: 'workflow.budget.override'; task: string; minutes: number }
    | { type: 'task.complete'; value: boolean }
    | { type: 'task.checklist.set'; item: string; value: boolean }
    | { type: 'task.flag.set'; note: string }
    | { type: 'task.flag.clear' }
    | { type: 'project.set'; field: ProjectField; value: string | number | null }
    | { type: 'conflict.resolve'; state: Doc['state']; prov: Prov; resolves: string[] }
  );

export const clone = <T>(value: T): T => structuredClone(value);
/** Stable text of a value: object keys sorted, so the order a document was built in does not matter. */
export function canonical(value: unknown): string {
  return JSON.stringify(value, (_key, v: unknown) =>
    v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v as Record<string, unknown>).sort(([x], [y]) => x.localeCompare(y))) : v,
  );
}
export const same = (a: unknown, b: unknown): boolean => canonical(a) === canonical(b);

// ---------------------------------------------------------------------------------------------
// Targets: the units a conflict is about. A resolution chooses per target.

export function targetsOfDoc(doc: Doc): string[] {
  switch (doc.kind) {
    case 'note':
      return ['text'];
    case 'workflow':
      return [...Object.keys(doc.state.order).map((p) => `order:${p}`), ...Object.keys(doc.state.budgets).map((t) => `budget:${t}`)];
    case 'task':
      return ['state', 'flag'];
    case 'project':
      return ['name', 'bpm', 'lifecycle'];
  }
}

export function getTarget(doc: Doc, target: string): unknown {
  switch (doc.kind) {
    case 'note':
      return doc.state.text;
    case 'workflow':
      return target.startsWith('order:') ? doc.state.order[target.slice(6)] : doc.state.budgets[target.slice(7)];
    case 'task':
      return target === 'state'
        ? { completed: doc.state.completed, checklist: doc.state.checklist, revisions: doc.state.revisions }
        : { flagged: doc.state.flagged, flagNote: doc.state.flagNote };
    case 'project':
      return target === 'lifecycle' ? { status: doc.state.status, endDate: doc.state.endDate } : doc.state[target as 'name' | 'bpm'];
  }
}

export function setTarget(doc: Doc, target: string, value: unknown, prov: string): void {
  doc.prov[target] = prov;
  switch (doc.kind) {
    case 'note':
      doc.state.text = value as string;
      return;
    case 'workflow':
      if (target.startsWith('order:')) doc.state.order[target.slice(6)] = clone(value as string[]);
      else doc.state.budgets[target.slice(7)] = value as number;
      return;
    case 'task':
      if (target === 'state') {
        const v = value as { completed: boolean; checklist: Record<string, boolean>; revisions: number };
        doc.state.completed = v.completed;
        doc.state.checklist = clone(v.checklist);
        doc.state.revisions = v.revisions;
      } else {
        const v = value as { flagged: boolean; flagNote: string };
        doc.state.flagged = v.flagged;
        doc.state.flagNote = v.flagNote;
      }
      return;
    case 'project':
      if (target === 'lifecycle') {
        const v = value as { status: 'active' | 'archived'; endDate: string | null };
        doc.state.status = v.status;
        doc.state.endDate = v.endDate;
      } else if (target === 'name') doc.state.name = value as string;
      else doc.state.bpm = value as number;
  }
}

export function targetsOfOp(op: Op): string[] {
  switch (op.type) {
    case 'note.edit':
      return ['text'];
    case 'workflow.reorder':
      return [`order:${op.phase}`];
    case 'workflow.budget.override':
      return [`budget:${op.task}`];
    case 'task.complete':
    case 'task.checklist.set':
      return ['state'];
    case 'task.flag.set':
    case 'task.flag.clear':
      return ['flag'];
    case 'project.set':
      return [op.field === 'status' || op.field === 'endDate' ? 'lifecycle' : op.field];
    case 'conflict.resolve':
      return ['*'];
  }
}

export function kindOfOp(op: Op): Kind {
  return op.type.startsWith('note') ? 'note' : op.type.startsWith('workflow') ? 'workflow' : op.type.startsWith('task') ? 'task' : op.type.startsWith('project') ? 'project' : 'note';
}

// ---------------------------------------------------------------------------------------------
// Applying an operation to a document. Pure, set-style (idempotent given the same base).

export function applyOp(doc: Doc, op: Op): Doc {
  const next = clone(doc);
  if (op.type === 'conflict.resolve') {
    next.state = clone(op.state) as never;
    next.prov = clone(op.prov);
    return next;
  }
  switch (op.type) {
    case 'note.edit':
      setTarget(next, 'text', op.text, op.editId);
      break;
    case 'workflow.reorder':
      setTarget(next, `order:${op.phase}`, op.order, op.editId);
      break;
    case 'workflow.budget.override':
      setTarget(next, `budget:${op.task}`, op.minutes, op.editId);
      break;
    case 'task.complete': {
      const s = next.state as TaskState;
      s.completed = op.value;
      if (!op.value) s.revisions += 1; // reopening records a revision (BR-TSK-004)
      next.prov['state'] = op.editId;
      break;
    }
    case 'task.checklist.set': {
      (next.state as TaskState).checklist[op.item] = op.value;
      next.prov['state'] = op.editId;
      break;
    }
    case 'task.flag.set': {
      const s = next.state as TaskState;
      s.flagged = true;
      s.flagNote = op.note;
      next.prov['flag'] = op.editId;
      break;
    }
    case 'task.flag.clear': {
      const s = next.state as TaskState;
      s.flagged = false;
      s.flagNote = '';
      next.prov['flag'] = op.editId;
      break;
    }
    case 'project.set': {
      const s = next.state as ProjectState;
      if (op.field === 'name') s.name = op.value as string;
      else if (op.field === 'bpm') s.bpm = op.value as number;
      else if (op.field === 'status') s.status = op.value as 'active' | 'archived';
      else s.endDate = op.value as string | null;
      next.prov[op.field === 'status' || op.field === 'endDate' ? 'lifecycle' : op.field] = op.editId;
      break;
    }
  }
  return next;
}

/** Invariants a merged result must keep (BR-TSK-001, BR-TSK-005, BR-WFC-002). */
export function violations(doc: Doc): string[] {
  const out: string[] = [];
  if (doc.kind === 'project') {
    if (doc.state.status === 'archived' && doc.state.endDate === null) out.push('archived project has no end date');
  }
  if (doc.kind === 'task') {
    const items = Object.values(doc.state.checklist);
    if (doc.state.completed && items.some((v) => !v)) out.push('completed task has an unchecked item');
    if (!doc.state.flagged && doc.state.flagNote !== '') out.push('flag note without a flag');
  }
  if (doc.kind === 'workflow') {
    for (const [phase, order] of Object.entries(doc.state.order)) {
      const expected = SEED_ORDER[phase];
      if (!expected || [...order].sort().join() !== [...expected].sort().join()) out.push(`phase ${phase} lost or duplicated a task`);
    }
  }
  return out;
}

// ---------------------------------------------------------------------------------------------
// Seed data: the same on the server and on both devices.

export const SEED_ORDER: Record<string, string[]> = {
  p1: ['t1', 't2', 't3'],
  p2: ['t4', 't5', 't6'],
};
export const CHECKLIST_ITEMS = ['c1', 'c2', 'c3'];
export const ENTITY_IDS = { notes: ['n1', 'n2'], workflows: ['w1', 'w2'], tasks: ['k1', 'k2', 'k3'], projects: ['j1', 'j2'] };

export function seedDocs(): Map<string, Doc> {
  const docs = new Map<string, Doc>();
  for (const id of ENTITY_IDS.notes) docs.set(id, { kind: 'note', state: { text: '' }, prov: {} });
  for (const id of ENTITY_IDS.workflows)
    docs.set(id, {
      kind: 'workflow',
      state: { order: clone(SEED_ORDER), budgets: { t1: 30, t2: 30, t3: 30, t4: 30, t5: 30, t6: 30 } },
      prov: {},
    });
  for (const id of ENTITY_IDS.tasks)
    docs.set(id, {
      kind: 'task',
      state: { completed: false, checklist: { c1: false, c2: false, c3: false }, revisions: 0, flagged: false, flagNote: '' },
      prov: {},
    });
  for (const id of ENTITY_IDS.projects)
    docs.set(id, { kind: 'project', state: { name: 'Untitled', bpm: 100, status: 'active', endDate: null }, prov: {} });
  return docs;
}

// ---------------------------------------------------------------------------------------------
// Overlap: which pairs of concurrent operations may merge without a conflict (BR-CNF-002, -003, -006).

export type SafeClass = 'C1' | 'C2' | 'C3' | 'C4';
export interface MergePolicy {
  /** Flat records: merge concurrent changes to different coupled groups ('groups'), to different fields ('fields', unsafe), or never. */
  flat: 'groups' | 'fields' | 'none';
  /** Candidate workflow and task classes. All start disabled (ADR-0022). */
  classes: ReadonlySet<SafeClass>;
}
export const DEFAULT_POLICY: MergePolicy = { flat: 'groups', classes: new Set() };
export const ALL_CLASSES_POLICY: MergePolicy = { flat: 'groups', classes: new Set<SafeClass>(['C1', 'C2', 'C3', 'C4']) };

export function classOf(a: Op, b: Op): SafeClass | 'flat' | null {
  if (a.type === 'conflict.resolve' || b.type === 'conflict.resolve') return null;
  if (a.type === 'workflow.budget.override' && b.type === 'workflow.budget.override' && a.task !== b.task) return 'C2';
  if (a.type === 'workflow.reorder' && b.type === 'workflow.reorder' && a.phase !== b.phase) return 'C3';
  // C4 (added after Spike 4): a time budget override against a reorder, which touch different targets.
  if ((a.type === 'workflow.budget.override' && b.type === 'workflow.reorder') || (a.type === 'workflow.reorder' && b.type === 'workflow.budget.override')) return 'C4';
  const isFlag = (o: Op) => o.type === 'task.flag.set' || o.type === 'task.flag.clear';
  const isState = (o: Op) => o.type === 'task.complete' || o.type === 'task.checklist.set';
  if ((isFlag(a) && isState(b)) || (isState(a) && isFlag(b))) return 'C1';
  if (a.type === 'project.set' && b.type === 'project.set') return 'flat';
  return null;
}

export function mergeable(a: Op, b: Op, policy: MergePolicy): boolean {
  if (a.entityId !== b.entityId) return true; // different entities never overlap
  const cls = classOf(a, b);
  if (cls === null) return false;
  if (cls === 'flat') {
    if (policy.flat === 'none' || a.type !== 'project.set' || b.type !== 'project.set') return false;
    if (policy.flat === 'fields') return a.field !== b.field;
    return targetsOfOp(a)[0] !== targetsOfOp(b)[0];
  }
  return policy.classes.has(cls);
}
