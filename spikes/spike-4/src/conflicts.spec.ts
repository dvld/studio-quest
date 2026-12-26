import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { Device, Ledger, NO_FAULTS } from './device.js';
import { ALL_CLASSES_POLICY, DEFAULT_POLICY, type MergePolicy } from './domain.js';
import { check, frequentSyncSequenceArb, mulberry32, runSequence, sequenceArb, type Metrics } from './runner.js';
import { FakeServer } from './server.js';

const RUNS = Number(process.env['SPIKE_RUNS'] ?? 300);
const SEED = 20261226;
const resultsDir = join(import.meta.dirname, '..', 'results');
function record(name: string, data: unknown): void {
  mkdirSync(resultsDir, { recursive: true });
  writeFileSync(join(resultsDir, `${name}.json`), `${JSON.stringify(data, null, 2)}\n`);
}

function many(options: Parameters<typeof runSequence>[1], seed: number, runs = RUNS, arb: typeof sequenceArb = sequenceArb) {
  const sequences = fc.sample(arb, { numRuns: runs, seed });
  const results = sequences.map((s) => runSequence(s, options));
  const failing = results.map((r, i) => ({ i, problems: r.problems })).filter((r) => r.problems.length > 0);
  const sum = (f: (m: Metrics) => number) => results.reduce((a, r) => a + f(r.metrics), 0);
  const pairs: Record<string, { total: number; mergeable: number }> = {};
  const categories: Record<string, { total: number; mergeable: number }> = {};
  const records: Record<string, number> = {};
  for (const r of results) {
    for (const [k, v] of Object.entries(r.metrics.pairCategories)) {
      const b = (categories[k] ??= { total: 0, mergeable: 0 });
      b.total += v.total;
      b.mergeable += v.mergeable;
    }
    for (const [k, v] of Object.entries(r.metrics.concurrentPairs)) {
      const b = (pairs[k] ??= { total: 0, mergeable: 0 });
      b.total += v.total;
      b.mergeable += v.mergeable;
    }
    for (const [k, v] of Object.entries(r.metrics.conflictRecords)) records[k] = (records[k] ?? 0) + v;
  }
  return {
    sequences: results.length,
    edits: sum((m) => m.edits),
    conflictRecords: sum((m) => m.conflictsTotal),
    conflictRecordsByKind: records,
    concurrentPairsByKind: pairs,
    concurrentPairsByCategory: Object.fromEntries(Object.entries(categories).sort((x, y) => y[1].total - x[1].total)),
    conflictsPer100Edits: Math.round((sum((m) => m.conflictsTotal) / Math.max(1, sum((m) => m.edits))) * 1000) / 10,
    rebased: sum((m) => m.rebased),
    resolutions: sum((m) => m.resolutions),
    staleResolutions: sum((m) => m.staleResolutions),
    preventedInvalid: sum((m) => m.preventedInvalid),
    editsWhileConflict: sum((m) => m.editsWhileConflict),
    maxChain: Math.max(...results.map((r) => r.metrics.maxChain)),
    sequencesWithConflict: results.filter((r) => r.metrics.conflictsTotal > 0).length,
    sequencesNotSettled: results.filter((r) => r.settledRounds < 0).length,
    serverViolations: sum((m) => m.serverViolations),
    failingSequences: failing.length,
    firstProblems: failing.slice(0, 5).map((f) => ({ sequence: f.i, problems: f.problems.slice(0, 4) })),
  };
}

const variants: Record<string, MergePolicy> = {
  'default (flat groups only, no class enabled)': DEFAULT_POLICY,
  'flat groups and C1, C2, C3, C4 enabled': ALL_CLASSES_POLICY,
  'no automatic merge at all': { flat: 'none', classes: new Set() },
};

describe('Spike 4: randomized two-device edit sequences against the oracle', () => {
  for (const [name, policy] of Object.entries(variants)) {
    it(`S4-AC1, BR-CNF-001 to BR-CNF-010: no edit is lost or silently overwritten, ${name}`, () => {
      const result = many({ policy }, SEED + name.length);
      record(`sequences-${name.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}`, { seed: SEED + name.length, policy: name, ...result });
      expect(result.sequences).toBeGreaterThanOrEqual(200);
      expect(result.firstProblems).toEqual([]);
      expect(result.failingSequences).toBe(0);
      expect(result.sequencesNotSettled).toBe(0);
      // The generator must reach the interesting cases.
      expect(result.conflictRecords).toBeGreaterThan(20);
      expect(result.resolutions).toBeGreaterThan(10);
    });
  }

  it('S4-Q2: conflict volume when the devices synchronize often (everyday use), default and enabled classes', () => {
    const out: Record<string, unknown> = {};
    for (const [name, policy] of [
      ['default', DEFAULT_POLICY],
      ['classes enabled', ALL_CLASSES_POLICY],
    ] as const) {
      const result = many({ policy }, SEED + 5, RUNS, frequentSyncSequenceArb);
      expect(result.firstProblems).toEqual([]);
      expect(result.failingSequences).toBe(0);
      out[name] = result;
    }
    record('sequences-frequent-sync', { seed: SEED + 5, ...out });
  });

  it('S4-Q1: with lost responses, duplicates and reordering during the settle phase too', () => {
    const result = many({ policy: DEFAULT_POLICY, lossySettle: true }, SEED + 1);
    record('sequences-lossy-settle', { seed: SEED + 1, ...result });
    expect(result.firstProblems).toEqual([]);
    expect(result.failingSequences).toBe(0);
  });
});

describe('Spike 4: negative controls (the oracle must be able to fail)', () => {
  it('a last-writer-wins server loses edits and the oracle says so', () => {
    const result = many({ policy: DEFAULT_POLICY, mode: 'last-writer-wins' }, SEED + 2, 100);
    record('control-last-writer-wins', { seed: SEED + 2, ...result });
    expect(result.failingSequences).toBeGreaterThan(30);
    expect(JSON.stringify(result.firstProblems)).toContain('lost silently');
  });

  it('BR-CNF-006: merging flat records by field instead of by coupled group breaks an invariant, grouping does not', () => {
    // A project with an end date. One device archives it, the other clears the end date, at the same time.
    const script = (policy: MergePolicy) => {
      const server = new FakeServer();
      const ledger = new Ledger();
      const a = new Device('A', server, ledger, policy);
      const b = new Device('B', server, ledger, policy);
      const rnd = mulberry32(1);
      a.edit('j1', () => ({ type: 'project.set', field: 'endDate', value: '2026-12-31' }));
      a.sync(NO_FAULTS, rnd);
      b.pull();
      a.edit('j1', () => ({ type: 'project.set', field: 'status', value: 'archived' }));
      b.edit('j1', () => ({ type: 'project.set', field: 'endDate', value: null }));
      a.sync(NO_FAULTS, rnd);
      b.sync(NO_FAULTS, rnd);
      return { violations: server.violationLog.length, conflicts: b.allConflicts().length, final: server.snapshot('j1').doc.state };
    };
    const byField = script({ flat: 'fields', classes: new Set() });
    const byGroup = script(DEFAULT_POLICY);
    record('control-flat-by-field', { byField, byGroup });
    expect(byField.violations).toBe(1);
    expect(byField.conflicts).toBe(0);
    expect(byGroup.violations).toBe(0);
    expect(byGroup.conflicts).toBe(1);
    // The same check over random sequences, as information.
    const random = many({ policy: { flat: 'fields', classes: new Set() } }, SEED + 3, 400);
    record('control-flat-by-field-random', { seed: SEED + 3, serverViolations: random.serverViolations, failingSequences: random.failingSequences, sequences: random.sequences });
  });

  it('an engine that merges candidate classes is flagged by an oracle that does not allow them', () => {
    const sequences = fc.sample(sequenceArb, { numRuns: 200, seed: SEED + 4 });
    let flagged = 0;
    for (const s of sequences) {
      const r = runSequence(s, { policy: ALL_CLASSES_POLICY });
      expect(r.problems).toEqual([]);
      const strict = check(r.server, r.devices, r.ledger, DEFAULT_POLICY);
      if (strict.problems.some((p) => p.includes('has no conflict record holding both'))) flagged += 1;
    }
    record('control-oracle-strictness', { seed: SEED + 4, sequences: sequences.length, flaggedByStrictOracle: flagged });
    expect(flagged).toBeGreaterThan(0);
  });
});
