import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  checkRepository,
  extractSpecifiers,
  parseMatrix,
  sanitize,
} from './check-architecture.mjs';

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const temporary = [];

const MATRIX = `# Domain modules

| Library | May import |
|---|---|
| \`shared-kernel\` | nothing |
| \`alpha\` | none |
| \`beta\` | \`alpha\` (types) |
`;

const FLAGS = {
  strict: true,
  noUncheckedIndexedAccess: true,
  exactOptionalPropertyTypes: true,
  noImplicitOverride: true,
  noImplicitReturns: true,
  noFallthroughCasesInSwitch: true,
  noUnusedLocals: true,
  noUnusedParameters: true,
  verbatimModuleSyntax: true,
  isolatedModules: true,
};

const LIBRARIES = {
  'shared-kernel': [],
  alpha: ['shared-kernel'],
  beta: ['shared-kernel', 'alpha'],
};

function put(root, rel, content) {
  const path = join(root, rel);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, typeof content === 'string' ? content : JSON.stringify(content, null, 2));
}

/** Build a compliant temporary repository, then apply a mutation. */
function build(mutate) {
  const root = mkdtempSync(join(tmpdir(), 'sq-arch-'));
  temporary.push(root);
  put(root, 'docs/architecture/domain-modules.md', MATRIX);
  const paths = Object.fromEntries(
    Object.keys(LIBRARIES).map((m) => [`@studioquest/${m}`, [`./libs/${m}/src/index.ts`]]),
  );
  put(root, 'tsconfig.base.json', { compilerOptions: { ...FLAGS, paths } });
  put(root, 'tsconfig.json', {
    files: [],
    references: Object.keys(LIBRARIES).map((m) => ({ path: `./libs/${m}` })),
  });
  for (const [name, deps] of Object.entries(LIBRARIES)) {
    put(root, `libs/${name}/package.json`, {
      name: `@studioquest/${name}`,
      dependencies: Object.fromEntries(deps.map((d) => [`@studioquest/${d}`, '0.0.0'])),
    });
    put(root, `libs/${name}/tsconfig.json`, {
      extends: '../../tsconfig.base.json',
      compilerOptions: { composite: true },
      references: deps.map((d) => ({ path: `../${d}` })),
    });
    const imports = deps.map(
      (d) => `import { x as x_${d.replace('-', '_')} } from '@studioquest/${d}';`,
    );
    put(root, `libs/${name}/src/index.ts`, `${imports.join('\n')}\nexport const x = 1;\n`);
  }
  put(root, 'apps/web/package.json', { name: '@studioquest/web', dependencies: {} });
  put(root, 'apps/web/src/main.ts', "import { x } from '@studioquest/alpha';\nexport { x };\n");
  mutate?.(root);
  return root;
}

const codes = (root) => checkRepository(root).map((v) => v.code);

after(() => {
  for (const dir of temporary) rmSync(dir, { recursive: true, force: true });
});

describe('ENG-ARC-001: the real repository', () => {
  it('has no architecture violations', () => {
    assert.deepEqual(checkRepository(repoRoot), []);
  });

  it('parses all ten modules from the dependency matrix', () => {
    const matrix = parseMatrix(readMatrix());
    assert.equal(matrix.size, 10);
    assert.deepEqual([...matrix.get('analytics')].sort(), [
      'estimation-engine',
      'time-tracking',
      'workflow-engine',
    ]);
  });
});

describe('ENG-ARC-001: violations are detected', () => {
  it('passes a compliant baseline', () => {
    assert.deepEqual(checkRepository(build()), []);
  });

  it('flags a deep import into another library (IMPORT_DEEP)', () => {
    const root = build((r) =>
      put(
        r,
        'libs/beta/src/deep.ts',
        "import { y } from '@studioquest/alpha/src/y';\nexport { y };\n",
      ),
    );
    assert.ok(codes(root).includes('IMPORT_DEEP'));
  });

  it('flags a library import that the matrix does not allow (IMPORT_NOT_ALLOWED)', () => {
    const root = build((r) =>
      put(r, 'libs/alpha/src/bad.ts', "import { x } from '@studioquest/beta';\nexport { x };\n"),
    );
    assert.ok(codes(root).includes('IMPORT_NOT_ALLOWED'));
  });

  it('flags a relative import that leaves the library (IMPORT_ESCAPE)', () => {
    const root = build((r) =>
      put(r, 'libs/alpha/src/bad.ts', "import { x } from '../../beta/src/index';\nexport { x };\n"),
    );
    assert.ok(codes(root).includes('IMPORT_ESCAPE'));
  });

  it('flags Angular, AWS and idb imports (IMPORT_FORBIDDEN)', () => {
    for (const specifier of [
      '@angular/core',
      'aws-amplify',
      '@aws-sdk/client-s3',
      'idb',
      'node:fs',
    ]) {
      const root = build((r) =>
        put(r, 'libs/alpha/src/bad.ts', `import * as m from '${specifier}';\nexport { m };\n`),
      );
      assert.ok(codes(root).includes('IMPORT_FORBIDDEN'), specifier);
    }
  });

  it('allows vitest only in spec files (IMPORT_FORBIDDEN)', () => {
    const spec = build((r) =>
      put(r, 'libs/alpha/src/a.spec.ts', "import { it } from 'vitest';\nit('x', () => {});\n"),
    );
    assert.deepEqual(checkRepository(spec), []);
    const source = build((r) =>
      put(r, 'libs/alpha/src/a.ts', "import { it } from 'vitest';\nexport { it };\n"),
    );
    assert.ok(codes(source).includes('IMPORT_FORBIDDEN'));
  });

  it('flags an unapproved runtime dependency (DEP_EXTERNAL)', () => {
    const root = build((r) =>
      put(r, 'libs/alpha/package.json', {
        name: '@studioquest/alpha',
        dependencies: { '@studioquest/shared-kernel': '0.0.0', lodash: '4.0.0' },
      }),
    );
    assert.ok(codes(root).includes('DEP_EXTERNAL'));
  });

  it('flags a workspace dependency that the matrix does not allow (DEP_NOT_ALLOWED)', () => {
    const root = build((r) =>
      put(r, 'libs/alpha/package.json', {
        name: '@studioquest/alpha',
        dependencies: { '@studioquest/shared-kernel': '0.0.0', '@studioquest/beta': '0.0.0' },
      }),
    );
    assert.ok(codes(root).includes('DEP_NOT_ALLOWED'));
  });

  it('flags tsconfig references that differ from declared dependencies (REF_MISMATCH)', () => {
    const root = build((r) =>
      put(r, 'libs/beta/tsconfig.json', {
        extends: '../../tsconfig.base.json',
        compilerOptions: { composite: true },
        references: [{ path: '../shared-kernel' }],
      }),
    );
    assert.ok(codes(root).includes('REF_MISMATCH'));
  });

  it('flags a weakened strict flag in a library (TSCONFIG_WEAKENED)', () => {
    const root = build((r) =>
      put(r, 'libs/alpha/tsconfig.json', {
        extends: '../../tsconfig.base.json',
        compilerOptions: { composite: true, strict: false },
        references: [{ path: '../shared-kernel' }],
      }),
    );
    assert.ok(codes(root).includes('TSCONFIG_WEAKENED'));
  });

  it('flags a missing strict flag in the base configuration (TSCONFIG_WEAKENED)', () => {
    const root = build((r) =>
      put(r, 'tsconfig.base.json', {
        compilerOptions: {
          ...FLAGS,
          noUncheckedIndexedAccess: false,
          paths: Object.fromEntries(
            Object.keys(LIBRARIES).map((m) => [`@studioquest/${m}`, [`./libs/${m}/src/index.ts`]]),
          ),
        },
      }),
    );
    assert.ok(codes(root).includes('TSCONFIG_WEAKENED'));
  });

  it('flags paths that do not match the libraries (PATHS_MISMATCH)', () => {
    const root = build((r) =>
      put(r, 'tsconfig.base.json', {
        compilerOptions: {
          ...FLAGS,
          paths: { '@studioquest/alpha': ['./libs/alpha/src/other.ts'] },
        },
      }),
    );
    assert.ok(codes(root).includes('PATHS_MISMATCH'));
  });

  it('flags a library that is not in the matrix (LIB_UNKNOWN)', () => {
    const root = build((r) => put(r, 'libs/gamma/src/index.ts', 'export const g = 1;\n'));
    assert.ok(codes(root).includes('LIB_UNKNOWN'));
  });

  it('flags forbidden globals (FORBIDDEN_GLOBAL)', () => {
    const snippets = [
      'export const t = Date.now();',
      'export const t = new Date();',
      'export const t = performance.now();',
      'export const r = Math.random();',
      'export const r = crypto.randomUUID();',
      'export const s = localStorage;',
      'export const w = window;',
      'export const d = indexedDB;',
      "export const l = () => console.log('x');",
    ];
    for (const snippet of snippets) {
      const root = build((r) => put(r, 'libs/alpha/src/clock.ts', `${snippet}\n`));
      assert.ok(codes(root).includes('FORBIDDEN_GLOBAL'), snippet);
    }
  });

  it('ignores forbidden names in comments, strings, property names and dated constructors', () => {
    const root = build((r) =>
      put(
        r,
        'libs/alpha/src/ok.ts',
        [
          '// Date.now() is read through the Clock port, never directly.',
          '/* Math.random() */',
          "export const label = 'window and document and Date.now()';",
          'export const shape = { document: 1, window: 2 };',
          'export const fixed = new Date(0);',
          'export const read = (o: { document: number }) => o.document;',
        ].join('\n'),
      ),
    );
    assert.deepEqual(checkRepository(root), []);
  });

  it('does not apply the globals rule to spec files', () => {
    const root = build((r) =>
      put(
        r,
        'libs/alpha/src/a.spec.ts',
        "import { it } from 'vitest';\nit('x', () => { void Date.now(); });\n",
      ),
    );
    assert.deepEqual(checkRepository(root), []);
  });

  it('flags a dependency cycle (CYCLE)', () => {
    const root = build((r) => {
      put(r, 'libs/alpha/package.json', {
        name: '@studioquest/alpha',
        dependencies: { '@studioquest/shared-kernel': '0.0.0', '@studioquest/beta': '0.0.0' },
      });
    });
    assert.ok(codes(root).includes('CYCLE'));
  });

  it('ENG-TS-033: flags file names that are not kebab-case (FILE_NAME)', () => {
    for (const path of [
      'libs/alpha/src/MyFile.ts',
      'libs/alpha/src/my_file.ts',
      'apps/web/src/SomeThing.ts',
    ]) {
      const root = build((r) => put(r, path, 'export const a = 1;\n'));
      assert.ok(codes(root).includes('FILE_NAME'), path);
    }
    const ok = build((r) => {
      put(r, 'libs/alpha/src/my-file.ts', 'export const a = 1;\n');
      put(r, 'libs/alpha/src/my-file.spec.ts', 'export const b = 1;\n');
      put(r, 'apps/web/src/app.config.ts', 'export const c = 1;\n');
    });
    assert.deepEqual(checkRepository(ok), []);
  });

  it('flags zone.js in the application (ZONEJS)', () => {
    const imported = build((r) => put(r, 'apps/web/src/polyfills.ts', "import 'zone.js';\n"));
    assert.ok(codes(imported).includes('ZONEJS'));
    const declared = build((r) =>
      put(r, 'apps/web/package.json', {
        name: '@studioquest/web',
        dependencies: { 'zone.js': '0.15.0' },
      }),
    );
    assert.ok(codes(declared).includes('ZONEJS'));
    const configured = build((r) =>
      put(r, 'apps/web/angular.json', '{ "polyfills": ["zone.js"] }'),
    );
    assert.ok(codes(configured).includes('ZONEJS'));
  });

  it('flags the application reaching into a library (IMPORT_DEEP)', () => {
    const deep = build((r) =>
      put(
        r,
        'apps/web/src/a.ts',
        "import { x } from '@studioquest/alpha/src/index';\nexport { x };\n",
      ),
    );
    assert.ok(codes(deep).includes('IMPORT_DEEP'));
    const relative = build((r) =>
      put(
        r,
        'apps/web/src/a.ts',
        "import { x } from '../../../libs/alpha/src/index';\nexport { x };\n",
      ),
    );
    assert.ok(codes(relative).includes('IMPORT_DEEP'));
  });
});

describe('ENG-ARC-001: scanner helpers', () => {
  it('does not treat the word import inside a string as an import', () => {
    const text = "it('can use values it may import', () => { expect(a).toContain('x'); });";
    assert.deepEqual(extractSpecifiers(sanitize(text)), []);
  });

  it('extracts static, side-effect, dynamic and require specifiers', () => {
    const text = [
      "import { a } from 'one';",
      "export * from 'two';",
      "import 'three';",
      "const m = await import('four');",
      "const r = require('five');",
    ].join('\n');
    assert.deepEqual(extractSpecifiers(sanitize(text)).sort(), [
      'five',
      'four',
      'one',
      'three',
      'two',
    ]);
  });
});

function readMatrix() {
  return readFileSync(join(repoRoot, 'docs', 'architecture', 'domain-modules.md'), 'utf8');
}
