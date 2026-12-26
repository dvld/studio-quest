// Spike 4. Entity lists, a seeded random generator and the edit builder. No dependency, so a browser page can use it.
import type { OpBody } from './device.js';
import { ENTITY_IDS, same, type Doc } from './domain.js';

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
