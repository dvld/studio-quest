import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  REQUIRED_FLAGS,
  checkAll,
  checkAngularStrictTemplates,
  checkFlags,
  checkTypeEscapes,
  checkZonelessDiscipline,
} from './check-compat-sources.mjs';

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const temporary = [];

const flags = (overrides = {}) => ({
  ...Object.fromEntries(REQUIRED_FLAGS.map((flag) => [flag, true])),
  target: 'ES2023',
  ...overrides,
});

function repo(files = {}, projectFlags = flags()) {
  const root = mkdtempSync(join(tmpdir(), 'sq-compat-'));
  temporary.push(root);
  const all = {
    'tsconfig.base.json': JSON.stringify({ compilerOptions: flags() }),
    'apps/web/tsconfig.json': JSON.stringify({ angularCompilerOptions: { strictTemplates: true } }),
    'apps/web/tsconfig.app.json': JSON.stringify({
      extends: '../../tsconfig.base.json',
      compilerOptions: projectFlags,
      files: [],
    }),
    ...files,
  };
  for (const [path, content] of Object.entries(all)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), content);
  }
  return root;
}

after(() => {
  for (const dir of temporary) rmSync(dir, { recursive: true, force: true });
});

describe('R-01 and R-04: compatibility source checks', () => {
  it('pass for the real repository', () => {
    assert.deepEqual(checkAll(repoRoot), []);
  });

  it('R-01: accept a project that inherits every strict flag', () => {
    assert.deepEqual(checkFlags(repo(), ['apps/web/tsconfig.app.json']), []);
  });

  it('R-01: flag each strict flag that a project turns off', () => {
    for (const flag of REQUIRED_FLAGS) {
      const root = repo({}, flags({ [flag]: false }));
      const problems = checkFlags(root, ['apps/web/tsconfig.app.json']);
      assert.ok(
        problems.some((problem) => problem.includes(`"${flag}"`)),
        flag,
      );
    }
  });

  it('R-01: flag a missing project and missing strict templates', () => {
    assert.ok(checkFlags(repo(), ['apps/web/missing.json'])[0]?.includes('does not exist'));
    const root = repo({
      'apps/web/tsconfig.json': JSON.stringify({
        angularCompilerOptions: { strictTemplates: false },
      }),
    });
    assert.equal(checkAngularStrictTemplates(root).length, 1);
  });

  it('R-01: flag any, ts-ignore, ts-expect-error and ts-nocheck', () => {
    const cases = {
      'libs/a/src/x.ts': 'export const value: any = 1;\n',
      'apps/web/src/y.ts': 'export const value = JSON.parse("1") as any;\n',
      'apps/web/src/z.ts': '// @ts-ignore\nexport const v = 1;\n',
      'tests/e2e/w.ts': '// @ts-expect-error reason\nexport const v = 1;\n',
      'libs/a/src/n.ts': '// @ts-nocheck\nexport const v = 1;\n',
      'libs/a/src/g.ts': 'export function f(items: Array<any>): void { void items; }\n',
    };
    for (const [path, content] of Object.entries(cases)) {
      assert.equal(checkTypeEscapes(repo({ [path]: content })).length, 1, path);
    }
  });

  it('R-01: ignore the word any in prose, strings and identifiers', () => {
    const root = repo({
      'libs/a/src/ok.ts': [
        '// Accepts any value that validates.',
        'export const message = "any string at all";',
        'export const company = 1;',
        'export const manyItems = [1, 2];',
        '',
      ].join('\n'),
    });
    assert.deepEqual(checkTypeEscapes(root), []);
  });

  it('R-04: flag manual change detection, NgZone and zone.js in app and validation code', () => {
    const cases = {
      'apps/web/src/validation/a.ts':
        'export const x = (cd: { markForCheck(): void }) => cd.markForCheck();\n',
      'apps/web/src/app/b.ts':
        'export const y = (cd: { detectChanges(): void }) => { cd.detectChanges(); };\n',
      'apps/web/src/app/c.ts': 'import { NgZone } from "@angular/core";\nexport { NgZone };\n',
      'apps/web/src/app/d.ts': 'import "zone.js";\n',
    };
    for (const [path, content] of Object.entries(cases)) {
      assert.equal(checkZonelessDiscipline(repo({ [path]: content })).length, 1, path);
    }
  });

  it('R-04: allow change detection helpers in spec files, and in prose', () => {
    const root = repo({
      'apps/web/src/app/a.spec.ts':
        'export const t = (f: { detectChanges(): void }) => { f.detectChanges(); };\n',
      'apps/web/src/app/b.ts':
        '// Never call markForCheck here: signals schedule the render.\nexport const v = 1;\n',
    });
    assert.deepEqual(checkZonelessDiscipline(root), []);
  });
});
