// Fixture suite for the lint gates. Each fixture is a deliberately wrong file; the suite proves the
// configured rule fires on it, and that a clean file produces no message. It also proves every
// Active rule tagged `lint` in the Phase 04 spec is covered by at least one fixture.

import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { before, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import { ESLint } from 'eslint';

import { createConfig } from '../../eslint.config.mjs';

const fixtureRoot = dirname(fileURLToPath(import.meta.url));
const repoRoot = join(fixtureRoot, '..', '..');

const LIB = 'libs/identity/src';
const APP = 'apps/web/src/app';
const TS = '@typescript-eslint';
const NG = '@angular-eslint';
const TPL = '@angular-eslint/template';

/** One entry per fixture: the engineering rule it proves and the ESLint rules that must report. */
const FIXTURES = [
  { file: `${LIB}/any.ts`, id: 'ENG-TS-010', rules: [`${TS}/no-explicit-any`] },
  { file: `${LIB}/unsafe.ts`, id: 'ENG-TS-010', rules: [`${TS}/no-unsafe-member-access`] },
  { file: `${LIB}/non-null.ts`, id: 'ENG-TS-011', rules: [`${TS}/no-non-null-assertion`] },
  { file: `${LIB}/assertion.ts`, id: 'ENG-TS-011', rules: [`${TS}/no-unnecessary-type-assertion`] },
  { file: `${LIB}/switch.ts`, id: 'ENG-TS-014', rules: [`${TS}/switch-exhaustiveness-check`] },
  { file: `${LIB}/enum.ts`, id: 'ENG-TS-015', rules: ['no-restricted-syntax'] },
  { file: `${LIB}/readonly.ts`, id: 'ENG-TS-016', rules: [`${TS}/prefer-readonly`] },
  { file: `${LIB}/floating.ts`, id: 'ENG-TS-018', rules: [`${TS}/no-floating-promises`] },
  { file: `${LIB}/misused.ts`, id: 'ENG-TS-018', rules: [`${TS}/no-misused-promises`] },
  { file: `${LIB}/clock-now.ts`, id: 'ENG-TS-020', rules: ['no-restricted-properties'] },
  { file: `${LIB}/clock-new-date.ts`, id: 'ENG-TS-020', rules: ['no-restricted-syntax'] },
  { file: `${LIB}/random.ts`, id: 'ENG-TS-020', rules: ['no-restricted-properties'] },
  { file: `${LIB}/uuid.ts`, id: 'ENG-TS-020', rules: ['no-restricted-properties'] },
  { file: `${LIB}/performance.ts`, id: 'ENG-TS-020', rules: ['no-restricted-properties'] },
  { file: `${LIB}/console.ts`, id: 'ENG-TS-021', rules: ['no-console'] },
  { file: `${LIB}/deep-import.ts`, id: 'ENG-TS-030', rules: ['no-restricted-imports'] },
  { file: `${LIB}/deep-import.ts`, id: 'ENG-ARC-004', rules: ['no-restricted-imports'] },
  { file: `${LIB}/default-export.ts`, id: 'ENG-TS-031', rules: ['no-restricted-exports'] },
  { file: `${LIB}/type-import.ts`, id: 'ENG-TS-032', rules: [`${TS}/consistent-type-imports`] },
  { file: `${LIB}/naming-interface.ts`, id: 'ENG-TS-033', rules: [`${TS}/naming-convention`] },
  { file: `${LIB}/naming-class.ts`, id: 'ENG-TS-033', rules: [`${TS}/naming-convention`] },
  { file: `${LIB}/naming-function.ts`, id: 'ENG-TS-033', rules: [`${TS}/naming-convention`] },
  { file: `${LIB}/naming-boolean.ts`, id: 'ENG-TS-033', rules: [`${TS}/naming-convention`] },
  { file: `${LIB}/todo.ts`, id: 'ENG-TS-042', rules: ['no-warning-comments'] },
  { file: `${LIB}/disallowed-library.ts`, id: 'ENG-ARC-001', rules: ['no-restricted-imports'] },
  { file: `${LIB}/app-import.ts`, id: 'ENG-ARC-001', rules: ['no-restricted-imports'] },
  { file: `${LIB}/angular-import.ts`, id: 'ENG-ARC-002', rules: ['no-restricted-imports'] },
  { file: `${LIB}/idb-import.ts`, id: 'ENG-ARC-002', rules: ['no-restricted-imports'] },
  { file: `${LIB}/amplify-import.ts`, id: 'ENG-ARC-002', rules: ['no-restricted-imports'] },
  { file: `${LIB}/indexeddb-global.ts`, id: 'ENG-ARC-002', rules: ['no-restricted-globals'] },
  { file: `${LIB}/window-global.ts`, id: 'ENG-ARC-002', rules: ['no-restricted-globals'] },
  { file: `${LIB}/vitest-in-source.ts`, id: 'ENG-TST-005', rules: ['no-restricted-imports'] },
  { file: `${LIB}/timers.spec.ts`, id: 'ENG-TST-005', rules: ['no-restricted-globals'] },
  { file: `${APP}/shared/timers.spec.ts`, id: 'ENG-TST-005', rules: ['no-restricted-globals'] },
  {
    file: `${APP}/features/alpha/cross-feature.ts`,
    id: 'ENG-NG-022',
    rules: ['no-restricted-imports'],
  },
  {
    file: `${APP}/features/alpha/adapter-import.ts`,
    id: 'ENG-NG-024',
    rules: ['no-restricted-imports'],
  },
  {
    file: `${APP}/features/alpha/adapter-import.ts`,
    id: 'ENG-ARC-005',
    rules: ['no-restricted-imports'],
  },
  {
    file: `${APP}/features/alpha/idb-import.ts`,
    id: 'ENG-NG-025',
    rules: ['no-restricted-imports'],
  },
  {
    file: `${APP}/features/alpha/amplify-import.ts`,
    id: 'ENG-NG-025',
    rules: ['no-restricted-imports'],
  },
  {
    file: `${APP}/features/alpha/fetch-global.ts`,
    id: 'ENG-NG-025',
    rules: ['no-restricted-globals'],
  },
  {
    file: `${APP}/features/alpha/indexeddb-global.ts`,
    id: 'ENG-NG-025',
    rules: ['no-restricted-globals'],
  },
  {
    file: `${APP}/features/alpha/library-deep-import.ts`,
    id: 'ENG-ARC-004',
    rules: ['no-restricted-imports'],
  },
  {
    file: `${APP}/features/alpha/zone-import.ts`,
    id: 'ENG-NG-002',
    rules: ['no-restricted-imports'],
  },
  {
    file: `${APP}/features/alpha/ng-standalone.ts`,
    id: 'ENG-NG-001',
    rules: [`${NG}/prefer-standalone`],
  },
  {
    file: `${APP}/features/alpha/ng-onpush.ts`,
    id: 'ENG-NG-003',
    rules: [`${NG}/prefer-on-push-component-change-detection`],
  },
  { file: `${APP}/features/alpha/ng-inject.ts`, id: 'ENG-NG-004', rules: [`${NG}/prefer-inject`] },
  {
    file: `${APP}/features/alpha/ng-signals.ts`,
    id: 'ENG-NG-005',
    rules: [`${NG}/prefer-signals`],
  },
  {
    file: `${APP}/features/alpha/tpl-control-flow.html`,
    id: 'ENG-NG-006',
    rules: [`${TPL}/prefer-control-flow`],
  },
  {
    file: `${APP}/features/alpha/tpl-call-argument.html`,
    id: 'ENG-NG-030',
    rules: ['studioquest/template-signal-reads-only'],
  },
  {
    file: `${APP}/features/alpha/tpl-call-object.html`,
    id: 'ENG-NG-030',
    rules: ['studioquest/template-signal-reads-only'],
  },
  { file: `${APP}/features/alpha/tpl-alt-text.html`, id: 'ENG-NG-031', rules: [`${TPL}/alt-text`] },
  {
    file: `${APP}/features/alpha/tpl-alt-text.html`,
    id: 'ENG-A11Y-001',
    rules: [`${TPL}/alt-text`],
  },
  {
    file: `${APP}/features/alpha/tpl-autofocus.html`,
    id: 'ENG-NG-031',
    rules: [`${TPL}/no-autofocus`],
  },
  { file: `${APP}/features/alpha/tpl-aria.html`, id: 'ENG-NG-031', rules: [`${TPL}/valid-aria`] },
  {
    file: `${APP}/features/alpha/tpl-click.html`,
    id: 'ENG-NG-032',
    rules: [`${TPL}/click-events-have-key-events`, `${TPL}/interactive-supports-focus`],
  },
  { file: `${APP}/shared/bypass.ts`, id: 'ENG-SEC-031', rules: ['no-restricted-properties'] },
];

const CLEAN = [
  `${LIB}/clean.ts`,
  `${LIB}/spec-clean.spec.ts`,
  `${APP}/core/adapters/store.ts`,
  `${APP}/features/alpha/clean.ts`,
  `${APP}/features/beta/beta-value.ts`,
  `${APP}/features/alpha/tpl-clean.html`,
];

let eslint;

before(() => {
  eslint = new ESLint({
    cwd: fixtureRoot,
    overrideConfigFile: true,
    overrideConfig: createConfig({ root: fixtureRoot, matrixRoot: repoRoot }),
  });
});

async function ruleIds(file) {
  const [result] = await eslint.lintFiles([file]);
  assert.ok(result, `no lint result for ${file}`);
  return result.messages.map((message) => message.ruleId ?? `parse-error: ${message.message}`);
}

describe('Lint fixtures: each configured rule fires', () => {
  for (const { file, id, rules } of FIXTURES) {
    it(`${id}: ${file} reports ${rules.join(', ')}`, async () => {
      const reported = await ruleIds(file);
      for (const rule of rules) {
        assert.ok(reported.includes(rule), `expected ${rule}, got [${reported.join(', ')}]`);
      }
    });
  }

  for (const file of CLEAN) {
    it(`${file} is clean`, async () => {
      assert.deepEqual(await ruleIds(file), []);
    });
  }
});

function activeLintRules() {
  const spec = readFileSync(
    join(repoRoot, '.kiro', 'specs', 'phase-04-scaffold', 'requirements.md'),
    'utf8',
  );
  const block = spec.slice(spec.indexOf('**Active**'), spec.indexOf('**Harness**'));
  const active = new Set(block.match(/ENG-[A-Z0-9]+-\d+/g));

  const lintTagged = new Set();
  const docsDir = join(repoRoot, 'docs', 'development');
  for (const name of readdirSync(docsDir).filter((f) => f.endsWith('.md'))) {
    for (const line of readFileSync(join(docsDir, name), 'utf8').split('\n')) {
      const cells = line.split('|').map((cell) => cell.trim());
      // Full rule rows: | ID | rule | tags | tool |
      if (cells.length >= 6 && /^ENG-[A-Z0-9]+-\d+$/.test(cells[1] ?? '')) {
        const tags = (cells[3] ?? '').split(',').map((tag) => tag.trim());
        if (tags.includes('lint')) lintTagged.add(cells[1]);
      }
    }
  }
  return [...active].filter((id) => lintTagged.has(id)).sort();
}

describe('Lint fixtures: every Active lint rule is covered', () => {
  const covered = new Set(FIXTURES.map((fixture) => fixture.id));
  const expected = activeLintRules();

  it('finds the Active rules tagged lint', () => {
    assert.ok(expected.length >= 25, `found only ${expected.length} Active lint rules`);
  });

  for (const id of expected) {
    it(`${id} has at least one fixture`, () => {
      assert.ok(covered.has(id), `${id} is Active and tagged lint, but no fixture proves it`);
    });
  }
});
