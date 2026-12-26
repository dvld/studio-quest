import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { Device, Ledger, NO_FAULTS } from './device.js';
import { ALL_CLASSES_POLICY, DEFAULT_POLICY, type Op } from './domain.js';
import { mulberry32 } from './gen.js';
import { FakeServer } from './server.js';

const resultsDir = join(import.meta.dirname, '..', 'results');

// A stand-in for a workflow structure edit that the tier no longer allows (a reorder plays that part).
const beyondTier = (op: Op) => op.type !== 'workflow.reorder';

describe('Spike 4: a queued operation that is beyond the tier by the time it synchronizes (BR-ENT-003, BR-ENT-005, BR-ENT-006, ENG-BE-012)', () => {
  it('S4-Q10: the entitlement check comes before the version check, so it is refused and never becomes a conflict, and the data is kept', () => {
    const server = new FakeServer();
    // Candidate class C2 is enabled so that A's ordinary budget change rebases over B's change to a different task.
    const a = new Device('A', server, new Ledger(), ALL_CLASSES_POLICY);
    const b = new Device('B', server, new Ledger(), ALL_CLASSES_POLICY);
    const rnd = mulberry32(3);
    // A, offline, queues a gated change and an ordinary one. B changes the same workflow and synchronizes first.
    a.edit('w1', () => ({ type: 'workflow.reorder', phase: 'p1', order: ['t3', 't2', 't1'] }));
    a.edit('w1', () => ({ type: 'workflow.budget.override', task: 't4', minutes: 55 }));
    b.edit('w1', () => ({ type: 'workflow.budget.override', task: 't6', minutes: 15 }));
    b.sync(NO_FAULTS, rnd);
    // The owner is downgraded before A reconnects.
    server.gate = beyondTier;
    a.sync(NO_FAULTS, rnd);

    const l = a.local('w1');
    const doc = server.snapshot('w1').doc;
    // The reorder was refused as a capability problem. It was not treated as stale, so there is no conflict record to resolve.
    expect(l.rejected?.map((o) => o.type)).toEqual(['workflow.reorder']);
    expect(a.allConflicts()).toHaveLength(0);
    // The data is kept and readable on the device, and the rest of the queue continued (and rebased: it does not overlap B's change).
    expect(l.pending).toHaveLength(0);
    expect(doc.kind === 'workflow' && doc.state.order['p1']).toEqual(['t1', 't2', 't3']);
    expect(doc.kind === 'workflow' && doc.state.budgets['t4']).toBe(55);
    expect(doc.kind === 'workflow' && doc.state.budgets['t6']).toBe(15);
    // The refused operation is still on the device, so nothing was deleted.
    expect(l.rejected?.[0]).toMatchObject({ type: 'workflow.reorder', editId: 'A1' });

    // Timer events and adjustments are never refused for entitlement reasons (BR-ENT-006): the gate is not applied to them.
    mkdirSync(resultsDir, { recursive: true });
    writeFileSync(join(resultsDir, 'entitlement-downgrade.json'), `${JSON.stringify({ rejected: l.rejected, conflicts: a.allConflicts().length, finalOrderP1: doc.kind === 'workflow' ? doc.state.order['p1'] : null }, null, 2)}\n`);
  });

  it('S4-Q10: a refused operation survives a restart', () => {
    const server = new FakeServer();
    const ledger = new Ledger();
    const a = new Device('A', server, ledger, DEFAULT_POLICY);
    server.gate = beyondTier;
    a.edit('w2', () => ({ type: 'workflow.reorder', phase: 'p2', order: ['t6', 't5', 't4'] }));
    a.sync(NO_FAULTS, mulberry32(1));
    const restored = Device.restore(a.serialize(), server, ledger, DEFAULT_POLICY);
    expect(restored.local('w2').rejected).toHaveLength(1);
    expect(restored.stats.rejected).toBe(1);
  });
});
