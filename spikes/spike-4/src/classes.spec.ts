import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { applyOp, ENTITY_IDS, seedDocs, same, targetsOfOp, violations, type Doc, type Kind, type Op } from './domain.js';
import { buildBody, mulberry32 } from './runner.js';

const PAIRS_PER_KIND = Number(process.env['SPIKE_PAIRS'] ?? 6000);
const SEED = 20261231;
const resultsDir = join(import.meta.dirname, '..', 'results');

const entityOf: Record<Kind, string> = { note: ENTITY_IDS.notes[0] as string, workflow: ENTITY_IDS.workflows[0] as string, task: ENTITY_IDS.tasks[0] as string, project: ENTITY_IDS.projects[0] as string };

function makeOp(doc: Doc, editId: string, rnd: () => number): Op | null {
  const body = buildBody(doc, editId, rnd);
  if (!body) return null;
  const op = { ...body, opId: `op-${editId}`, editId, device: editId, entityId: entityOf[doc.kind], baseVersion: 1 } as Op;
  return violations(applyOp(doc, op)).length === 0 ? op : null;
}

function label(op: Op): string {
  if (op.type === 'project.set') return `project.set(${op.field})`;
  return op.type;
}

/** A reachable base document: the seed with a few valid edits applied. */
function baseDoc(kind: Kind, rnd: () => number): Doc {
  let doc = [...seedDocs().values()].find((d) => d.kind === kind) as Doc;
  const steps = Math.floor(rnd() * 8);
  for (let i = 0; i < steps; i += 1) {
    const op = makeOp(doc, `b${String(i)}`, rnd);
    if (op) doc = applyOp(doc, op);
  }
  return doc;
}

interface Row {
  pairs: number;
  commute: number;
  invariantBroken: number;
  bothVisible: number;
}

describe('Spike 4: do the candidate safe-merge classes commute? (BR-CNF-003, ADR-0022)', () => {
  it('S4-Q3: operations of a class commute, lose no edit and keep every invariant. Pairs outside the classes are shown for contrast', () => {
    const rows: Record<string, Row> = {};
    for (const kind of ['note', 'workflow', 'task', 'project'] as const) {
      const rnd = mulberry32(SEED + kind.length);
      for (let n = 0; n < PAIRS_PER_KIND; n += 1) {
        const base = baseDoc(kind, rnd);
        const a = makeOp(base, 'a1', rnd);
        const b = makeOp(base, 'b1', rnd);
        if (!a || !b) continue;
        const ab = applyOp(applyOp(base, a), b);
        const ba = applyOp(applyOp(base, b), a);
        const ta = targetsOfOp(a);
        const tb = targetsOfOp(b);
        const sameTarget = ta.some((t) => tb.includes(t));
        const key = `${kind}: ${[label(a), label(b)].sort().join(' + ')}${sameTarget ? ' (same target)' : ''}`;
        const row = (rows[key] ??= { pairs: 0, commute: 0, invariantBroken: 0, bothVisible: 0 });
        row.pairs += 1;
        if (same(ab, ba)) row.commute += 1;
        if (violations(ab).length > 0 || violations(ba).length > 0) row.invariantBroken += 1;
        const visible = (doc: Doc) => ta.every((t) => doc.prov[t] === a.editId) && tb.every((t) => doc.prov[t] === b.editId);
        if (visible(ab) && visible(ba)) row.bothVisible += 1;
      }
    }
    mkdirSync(resultsDir, { recursive: true });
    writeFileSync(join(resultsDir, 'safe-merge-classes.json'), `${JSON.stringify({ seed: SEED, pairsPerKind: PAIRS_PER_KIND, rows }, null, 2)}\n`);

    const safe = (prefix: RegExp) => Object.entries(rows).filter(([k]) => prefix.test(k) && !k.endsWith('(same target)'));
    const claims: [string, RegExp][] = [
      ['C1 flag against state or checklist', /^task: task\.(complete|checklist\.set) \+ task\.flag\.(set|clear)$|^task: task\.flag\.(set|clear) \+ task\.(complete|checklist\.set)$/],
      ['C2 budgets on different tasks', /^workflow: workflow\.budget\.override \+ workflow\.budget\.override$/],
      ['C3 reorders in different workflow phases', /^workflow: workflow\.reorder \+ workflow\.reorder$/],
      ['C4 (new candidate) a budget against a reorder', /^workflow: workflow\.budget\.override \+ workflow\.reorder$/],
      ['flat groups: name, bpm and lifecycle', /^project: project\.set\((name|bpm)\) \+ project\.set\((name|bpm|status|endDate)\)$|^project: project\.set\((status|endDate)\) \+ project\.set\((name|bpm)\)$/],
    ];
    for (const [name, re] of claims) {
      const matched = safe(re).filter(([k]) => !/status\) \+ project\.set\(endDate|endDate\) \+ project\.set\(status/.test(k));
      expect(matched.length, name).toBeGreaterThan(0);
      for (const [k, r] of matched) {
        expect(r.pairs, `${name}: ${k} was generated`).toBeGreaterThan(20);
        expect(r.commute, `${name}: ${k} commutes`).toBe(r.pairs);
        expect(r.invariantBroken, `${name}: ${k} keeps the invariants`).toBe(0);
        expect(r.bothVisible, `${name}: ${k} keeps both edits`).toBe(r.pairs);
      }
    }

    // Contrast: pairs that are not in a class must not all be safe.
    const get = (k: string) => rows[k];
    const sameTargetLosses = Object.entries(rows).filter(([k, r]) => k.endsWith('(same target)') && r.bothVisible < r.pairs);
    expect(sameTargetLosses.length).toBeGreaterThan(0);
    const stateAgainstChecklist = Object.entries(rows).filter(([k]) => /task: task\.checklist\.set \+ task\.complete( \(same target\))?$/.test(k));
    const lifecycle = Object.entries(rows).filter(([k]) => /project\.set\(endDate\) \+ project\.set\(status\)( \(same target\))?$/.test(k));
    expect(stateAgainstChecklist.some(([, r]) => r.invariantBroken > 0)).toBe(true);
    expect(lifecycle.some(([, r]) => r.invariantBroken > 0)).toBe(true);
    void get;
  });
});
