// Spike 4 browser harness: a minimal compare view for a conflict, and persistence in IndexedDB.
// Two devices share this page and one fake server. Each is kept in its own IndexedDB record.
import { openDB } from 'idb';
import { Device, Ledger, NO_FAULTS, type ConflictRecord, type Faults } from './device.js';
import { DEFAULT_POLICY, getTarget, same, targetsOfDoc, type Doc } from './domain.js';
import { FakeServer } from './server.js';
import { mulberry32 } from './gen.js';

const DB = 'sq-spike4';
const db = () => openDB(DB, 1, { upgrade: (d) => void d.createObjectStore('state', { keyPath: 'id' }) });

let server = new FakeServer();
let ledger = new Ledger();
let devices: Record<'A' | 'B', Device> = { A: new Device('A', server, ledger, DEFAULT_POLICY), B: new Device('B', server, ledger, DEFAULT_POLICY) };

async function persist(): Promise<void> {
  const d = await db();
  const tx = d.transaction('state', 'readwrite');
  await Promise.all([
    tx.store.put({ id: 'server', json: server.serialize() }),
    tx.store.put({ id: 'device-A', json: devices.A.serialize() }),
    tx.store.put({ id: 'device-B', json: devices.B.serialize() }),
    tx.done,
  ]);
  d.close();
}

async function restore(): Promise<boolean> {
  const d = await db();
  const [s, a, b] = await Promise.all([d.get('state', 'server'), d.get('state', 'device-A'), d.get('state', 'device-B')]);
  d.close();
  if (!s || !a || !b) return false;
  server = FakeServer.restore((s as { json: string }).json);
  ledger = new Ledger();
  devices = {
    A: Device.restore((a as { json: string }).json, server, ledger, DEFAULT_POLICY),
    B: Device.restore((b as { json: string }).json, server, ledger, DEFAULT_POLICY),
  };
  return true;
}

async function reset(): Promise<void> {
  const d = await db();
  await d.clear('state');
  d.close();
  server = new FakeServer();
  ledger = new Ledger();
  devices = { A: new Device('A', server, ledger, DEFAULT_POLICY), B: new Device('B', server, ledger, DEFAULT_POLICY) };
}

// ---------------------------------------------------------------------------------------------
// Scenarios: device A and device B change the same entity while A is offline.

function sync(device: 'A' | 'B', faults: Faults = NO_FAULTS): void {
  devices[device].sync(faults, mulberry32(7));
}

const scenarios = {
  note: () => {
    devices.A.edit('n1', (doc, id) => ({ type: 'note.edit', text: `${(doc as { state: { text: string } }).state.text}[${id}]` }));
    devices.B.edit('n1', (doc, id) => ({ type: 'note.edit', text: `${(doc as { state: { text: string } }).state.text}[${id}]` }));
    sync('B');
    sync('A');
    return 'n1';
  },
  workflow: () => {
    devices.A.edit('w1', () => ({ type: 'workflow.budget.override', task: 't1', minutes: 45 }));
    devices.A.edit('w1', () => ({ type: 'workflow.reorder', phase: 'p1', order: ['t3', 't2', 't1'] }));
    devices.B.edit('w1', () => ({ type: 'workflow.budget.override', task: 't1', minutes: 20 }));
    devices.B.edit('w1', () => ({ type: 'workflow.reorder', phase: 'p2', order: ['t5', 't4', 't6'] }));
    sync('B');
    sync('A');
    return 'w1';
  },
  task: () => {
    devices.A.edit('k1', () => ({ type: 'task.checklist.set', item: 'c1', value: true }));
    devices.A.edit('k1', () => ({ type: 'task.flag.set', note: 'check the vocal comp' }));
    devices.B.edit('k1', () => ({ type: 'task.checklist.set', item: 'c2', value: true }));
    sync('B');
    sync('A');
    return 'k1';
  },
  project: () => {
    devices.A.edit('j1', () => ({ type: 'project.set', field: 'name', value: 'Harbour EP' }));
    devices.B.edit('j1', () => ({ type: 'project.set', field: 'name', value: 'Harbor EP' }));
    devices.B.edit('j1', () => ({ type: 'project.set', field: 'bpm', value: 120 }));
    sync('B');
    sync('A');
    return 'j1';
  },
};

// ---------------------------------------------------------------------------------------------
// The compare view. Built with DOM calls (no HTML strings), so no value is ever interpreted as markup.

const NAMES: Record<string, string> = { note: 'Project note', workflow: 'Workflow configuration', task: 'Task', project: 'Project' };

function el<K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> & { class?: string } = {}, ...children: (Node | string)[]): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  const { class: cls, ...rest } = props;
  Object.assign(node, rest);
  if (cls) node.className = cls;
  node.append(...children);
  return node;
}

function describeTarget(doc: Doc, target: string): string {
  const v = getTarget(doc, target);
  if (doc.kind === 'note') return String(v);
  if (doc.kind === 'workflow') return target.startsWith('order:') ? (v as string[]).join(', ') : `${String(v)} minutes`;
  if (doc.kind === 'task') {
    if (target === 'state') {
      const s = v as { completed: boolean; checklist: Record<string, boolean>; revisions: number };
      const items = Object.entries(s.checklist).map(([k, on]) => `${k} ${on ? 'checked' : 'not checked'}`);
      return `${s.completed ? 'Complete' : 'Not complete'}; ${items.join(', ')}`;
    }
    const f = v as { flagged: boolean; flagNote: string };
    return f.flagged ? `Flagged: ${f.flagNote}` : 'Not flagged';
  }
  if (target === 'lifecycle') {
    const l = v as { status: string; endDate: string | null };
    return `${l.status}, ${l.endDate ? `ends ${l.endDate}` : 'no end date'}`;
  }
  return String(v);
}

function label(doc: Doc, target: string): string {
  if (target.startsWith('order:')) return `Task order in workflow phase ${target.slice(6)}`;
  if (target.startsWith('budget:')) return `Time budget of task ${target.slice(7)}`;
  return { text: 'Text', state: 'State and checklist', flag: 'Review flag', name: 'Name', bpm: 'Tempo', lifecycle: 'Status and end date' }[target] ?? `${doc.kind} ${target}`;
}

let currentEntity = '';

function render(entityId: string): void {
  const c: ConflictRecord | undefined = devices.A.openConflict(entityId);
  const app = document.getElementById('app') as HTMLElement;
  app.replaceChildren();
  currentEntity = entityId;
  if (!c) {
    app.append(el('p', { textContent: 'No open conflict.', role: 'status' }));
    return;
  }
  const mine = c.localDoc;
  const theirs = devices.A.server.snapshot(entityId).doc;
  const base = c.baseDoc;
  const heading = el('h2', { id: 'conflict-heading', tabIndex: -1, textContent: `Conflict: ${NAMES[c.kind] ?? c.kind} ${entityId}` });
  const intro = el('p', { id: 'conflict-intro', textContent: 'This item was changed on this device and on another device. Both versions are kept. Compare them and choose what to keep.' });
  const form = el('form', { id: 'resolve-form', noValidate: false });
  form.setAttribute('aria-describedby', 'conflict-intro');

  if (c.kind === 'note') {
    const cols = el('div', { class: 'cols' });
    for (const [title, text, id] of [['This device', mine.state, 'text-mine'], ['Other device', theirs.state, 'text-theirs']] as const) {
      const section = el('section');
      section.setAttribute('aria-labelledby', id);
      section.append(el('h3', { id, textContent: title }), el('pre', { textContent: (text as { text: string }).text || '(empty)' }));
      cols.append(section);
    }
    const tokens = (t: string): string[] => t.match(/\[[^\]]+\]/g) ?? [];
    const combined = [...tokens((theirs.state as { text: string }).text), ...tokens((mine.state as { text: string }).text).filter((t) => !tokens((theirs.state as { text: string }).text).includes(t))].join('');
    const fieldset = el('fieldset');
    fieldset.append(el('legend', { textContent: 'What to keep' }));
    for (const [value, text] of [['mine', 'Keep the text from this device'], ['theirs', 'Keep the text from the other device'], ['combined', 'Combine both texts (edit below)']] as const) {
      const input = el('input', { type: 'radio', name: 'note-choice', value, required: true });
      fieldset.append(el('div', { class: 'row' }, el('label', {}, input, ` ${text}`)));
    }
    const area = el('textarea', { id: 'merged-text', name: 'merged', rows: 4, value: combined });
    form.append(cols, fieldset, el('div', { class: 'row' }, el('label', { htmlFor: 'merged-text', textContent: 'Combined text' }), area));
  } else {
    const table = el('table');
    table.append(el('caption', { textContent: 'Differences between the two versions' }));
    const head = el('tr');
    for (const h of ['Item', 'Original', 'This device', 'Other device', 'Changed', 'Keep']) head.append(el('th', { scope: 'col', textContent: h }));
    table.append(el('thead', {}, head));
    const body = el('tbody');
    for (const t of targetsOfDoc(mine)) {
      const bv = getTarget(base, t);
      const mv = getTarget(mine, t);
      const tv = getTarget(theirs, t);
      if (same(mv, tv)) continue;
      const changedMine = !same(mv, bv);
      const changedTheirs = !same(tv, bv);
      const who = changedMine && changedTheirs ? 'On both devices' : changedMine ? 'On this device only' : 'On the other device only';
      const row = el('tr');
      row.append(el('th', { scope: 'row', textContent: label(mine, t) }), el('td', { textContent: describeTarget(base, t) }), el('td', { textContent: describeTarget(mine, t) }), el('td', { textContent: describeTarget(theirs, t) }), el('td', { textContent: who }));
      const cell = el('td');
      const group = el('fieldset');
      group.append(el('legend', { class: 'visually-hidden', textContent: `Keep for ${label(mine, t)}` }));
      for (const [value, text] of [['mine', 'This device'], ['theirs', 'Other device']] as const) {
        const input = el('input', { type: 'radio', name: `pick:${t}`, value, required: true });
        input.checked = changedMine !== changedTheirs ? (changedMine ? value === 'mine' : value === 'theirs') : false;
        group.append(el('label', {}, input, ` ${text}`), ' ');
      }
      cell.append(group);
      row.append(cell);
      body.append(row);
    }
    table.append(body);
    form.append(table);
  }
  const submit = el('button', { type: 'submit', textContent: 'Resolve conflict' });
  form.append(el('div', { class: 'row' }, submit));
  const status = el('div', { id: 'result', role: 'status' });
  status.setAttribute('aria-live', 'polite');
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const data = new FormData(form);
    const picks: Record<string, 'mine' | 'theirs'> = {};
    let noteText: string | undefined;
    if (c.kind === 'note') {
      const choice = String(data.get('note-choice'));
      noteText = choice === 'mine' ? (mine.state as { text: string }).text : choice === 'theirs' ? (theirs.state as { text: string }).text : String(data.get('merged'));
    } else for (const [k, v] of data.entries()) if (k.startsWith('pick:')) picks[k.slice(5)] = v === 'mine' ? 'mine' : 'theirs';
    const ok = devices.A.resolveWith(entityId, picks, noteText);
    if (!ok) {
      status.textContent = 'This combination is not allowed because it would break a rule. Choose again.';
      return;
    }
    sync('A');
    void persist().then(() => {
      app.replaceChildren(el('h2', { id: 'conflict-heading', tabIndex: -1, textContent: 'Conflict resolved' }), el('p', { id: 'result', role: 'status', textContent: 'Your choice was saved and synchronized. Both original versions stay in the conflict record.' }));
      (document.getElementById('conflict-heading') as HTMLElement).focus();
    });
  });
  app.append(heading, intro, form, status);
  heading.focus();
}

function summary() {
  const records = (d: Device) => d.allConflicts().map((c) => ({ id: c.id, entity: c.entityId, status: c.status, linkedTo: c.linkedTo, local: c.localOps.length, server: c.serverOps.length }));
  const docs = Object.fromEntries([...server.entries.entries()].map(([k, e]) => [k, { version: e.version, state: e.doc.state }]));
  return {
    A: { open: devices.A.openConflicts().length, records: records(devices.A), pending: [...devices.A.entities.values()].reduce((n, l) => n + l.pending.length, 0) },
    B: { open: devices.B.openConflicts().length, records: records(devices.B), pending: [...devices.B.entities.values()].reduce((n, l) => n + l.pending.length, 0) },
    server: docs,
    serverRequests: server.requests,
    appliedOps: Object.fromEntries([...server.entries.entries()].map(([k, e]) => [k, e.appliedOps.size])),
  };
}

const api = {
  ready: true,
  async init(fresh: boolean): Promise<boolean> {
    if (fresh) {
      await reset();
      return false;
    }
    return restore();
  },
  persist,
  scenario: (kind: keyof typeof scenarios): string => scenarios[kind](),
  render,
  summary,
  sync: (device: 'A' | 'B', faults: Faults = NO_FAULTS): void => sync(device, faults),
  resolve: (entityId: string, picks: Record<string, 'mine' | 'theirs'>, noteText?: string): boolean => devices.A.resolveWith(entityId, picks, noteText),
  /** Sends the pending resolution again to the server, as a retry after a lost response would. */
  replay(entityId: string): string {
    const resolveOpId = devices.A.local(entityId).conflicts.find((c) => c.resolveOpId !== null)?.resolveOpId;
    const sent = server.entries.get(entityId)?.log.find((l) => l.op.opId === resolveOpId)?.op;
    return sent ? server.apply(sent).status : 'the resolution was not sent';
  },
  currentEntity: () => currentEntity,
};
declare global {
  interface Window {
    spike4: typeof api;
  }
}
window.spike4 = api;

// For a manual check: open /?scenario=note (or workflow, task, project) to start a fresh conflict and show its compare view.
const requested = new URLSearchParams(window.location.search).get('scenario');
if (requested && requested in scenarios) {
  void reset().then(() => {
    const entityId = scenarios[requested as keyof typeof scenarios]();
    render(entityId);
  });
}
