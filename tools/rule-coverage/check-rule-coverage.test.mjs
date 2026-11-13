import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import { checkRuleCoverage, parseRules } from './check-rule-coverage.mjs';

const script = join(dirname(fileURLToPath(import.meta.url)), 'check-rule-coverage.mjs');
const temporary = [];

const TABLE = `
| ID | Rule | Owner | Test | Enforcement |
|---|---|---|---|---|
| BR-AAA-001 | Needs a unit test. | \`alpha\` | unit | |
| BR-AAA-002 | Needs both. | \`alpha\` | unit, integration | EP-X |
| BR-BBB-001 | E2E only. | \`beta\` | e2e | |
| BR-BBB-002 | Needs integration. | \`beta\` | integration | |
`;

function build(specs) {
  const root = mkdtempSync(join(tmpdir(), 'sq-rules-'));
  temporary.push(root);
  mkdirSync(join(root, 'docs', 'product'), { recursive: true });
  writeFileSync(join(root, 'docs', 'product', 'business-rules.md'), TABLE);
  for (const [path, content] of Object.entries(specs)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), content);
  }
  return root;
}

after(() => {
  for (const dir of temporary) rmSync(dir, { recursive: true, force: true });
});

describe('ENG-TST-003: rule coverage', () => {
  it('selects only rules with a unit or integration test category', () => {
    assert.deepEqual(
      parseRules(TABLE).map((rule) => rule.id),
      ['BR-AAA-001', 'BR-AAA-002', 'BR-BBB-002'],
    );
  });

  it('reports rules that no test file cites', () => {
    const root = build({
      'libs/alpha/src/a.spec.ts': "it('BR-AAA-001: works', () => {});\n",
    });
    const result = checkRuleCoverage(root);
    assert.equal(result.total, 3);
    assert.equal(result.covered, 1);
    assert.deepEqual(
      result.uncovered.map((rule) => rule.id),
      ['BR-AAA-002', 'BR-BBB-002'],
    );
  });

  it('counts citations in spec.ts and test.mjs files', () => {
    const root = build({
      'libs/alpha/src/a.spec.ts': "it('BR-AAA-001 and BR-AAA-002', () => {});\n",
      'apps/web/src/b.test.mjs': "test('BR-BBB-002: ok', () => {});\n",
    });
    assert.deepEqual(checkRuleCoverage(root).uncovered, []);
  });

  it('ignores citations in non-test files, node_modules and tools', () => {
    const root = build({
      'libs/alpha/src/a.ts': '// BR-AAA-001\n',
      'node_modules/pkg/x.spec.ts': "it('BR-AAA-002', () => {});\n",
      'tools/x/x.test.mjs': "test('BR-BBB-002', () => {});\n",
    });
    assert.equal(checkRuleCoverage(root).covered, 0);
  });

  it('warns and exits 0 by default, and exits 1 with --strict', () => {
    const root = build({});
    const warning = spawnSync(process.execPath, [script, root], { encoding: 'utf8' });
    assert.equal(warning.status, 0);
    assert.match(warning.stdout, /WARNING {2}alpha: 2 not cited/);
    const strict = spawnSync(process.execPath, [script, '--strict', root], { encoding: 'utf8' });
    assert.equal(strict.status, 1);
    assert.match(strict.stdout, /ERROR {2}alpha/);
  });

  it('exits 0 in strict mode when every rule is cited', () => {
    const root = build({
      'libs/alpha/src/a.spec.ts': "it('BR-AAA-001 BR-AAA-002 BR-BBB-002', () => {});\n",
    });
    const result = spawnSync(process.execPath, [script, '--strict', root], { encoding: 'utf8' });
    assert.equal(result.status, 0);
    assert.match(result.stdout, /Rule coverage passed/);
  });
});
