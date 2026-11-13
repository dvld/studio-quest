#!/usr/bin/env node
// Architecture boundary checker (ENG-ARCH rules, ADR-0016). Dependency-free: runs with plain node.
//
// Reads the library dependency matrix from docs/architecture/domain-modules.md and verifies the
// repository against it: imports, package.json dependencies, tsconfig references and paths,
// strict compiler flags, forbidden globals in domain libraries, zone.js, and dependency cycles.
//
// Usage: node tools/arch-check/check-architecture.mjs [repo-root]

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { basename, dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const SCOPE = '@studioquest/';
const KERNEL = 'shared-kernel';
const MATRIX_DOC = 'docs/architecture/domain-modules.md';

/** External packages a library may import or declare (ADR-0030: validation library). */
const ALLOWED_EXTERNALS = new Set(['valibot']);

/** Compiler flags required by ENG-TS-001. They must be present in the base and never weakened. */
const REQUIRED_FLAGS = [
  'strict',
  'noUncheckedIndexedAccess',
  'exactOptionalPropertyTypes',
  'noImplicitOverride',
  'noImplicitReturns',
  'noFallthroughCasesInSwitch',
  'noUnusedLocals',
  'noUnusedParameters',
  'verbatimModuleSyntax',
  'isolatedModules',
];

/** Globals that domain libraries must reach through ports instead. */
const FORBIDDEN_GLOBALS = [
  { name: 'Date.now()', pattern: /\bDate\s*\.\s*now\s*\(/ },
  { name: 'new Date() without arguments', pattern: /\bnew\s+Date\s*\(\s*\)/ },
  { name: 'performance.now()', pattern: /\bperformance\s*\.\s*now\s*\(/ },
  { name: 'Math.random()', pattern: /\bMath\s*\.\s*random\s*\(/ },
  { name: 'crypto.randomUUID()', pattern: /\bcrypto\s*\.\s*randomUUID\s*\(/ },
  { name: 'crypto.getRandomValues()', pattern: /\bcrypto\s*\.\s*getRandomValues\s*\(/ },
  { name: 'console', pattern: /(?<![.\w$])console\s*\./ },
  ...[
    'indexedDB',
    'localStorage',
    'sessionStorage',
    'BroadcastChannel',
    'navigator',
    'window',
    'document',
  ].map((name) => ({
    name,
    // An identifier that is not a property access (`.name`) and not an object key (`name:`).
    pattern: new RegExp(`(?<![.\\w$])${name}\\b(?!\\s*:)`),
  })),
];

function violation(code, file, message) {
  return { code, file, message };
}

/** Parse the dependency matrix table. Returns Map<library, Set<allowed libraries>>. */
export function parseMatrix(markdown) {
  const lines = markdown.split('\n');
  const start = lines.findIndex((line) => /^\|\s*Library\s*\|\s*May import\s*\|/.test(line));
  if (start === -1) {
    throw new Error(`Matrix table "| Library | May import |" not found in ${MATRIX_DOC}`);
  }
  const matrix = new Map();
  for (let i = start + 2; i < lines.length; i += 1) {
    const line = lines[i];
    if (!line.trim().startsWith('|')) break;
    const cells = line
      .split('|')
      .slice(1, -1)
      .map((cell) => cell.trim());
    const library = /`([^`]+)`/.exec(cells[0] ?? '')?.[1];
    if (library === undefined) continue;
    const allowed = new Set([...(cells[1] ?? '').matchAll(/`([^`]+)`/g)].map((m) => m[1]));
    matrix.set(library, allowed);
  }
  return matrix;
}

/** Remove comments, and optionally blank string contents. Keeps line structure. */
export function sanitize(source) {
  let withStrings = '';
  let withoutStrings = '';
  let i = 0;
  const n = source.length;
  const push = (kept, blanked) => {
    withStrings += kept;
    withoutStrings += blanked;
  };
  while (i < n) {
    const c = source[i];
    const next = source[i + 1];
    if (c === '/' && next === '/') {
      while (i < n && source[i] !== '\n') i += 1;
    } else if (c === '/' && next === '*') {
      i += 2;
      while (i < n && !(source[i] === '*' && source[i + 1] === '/')) {
        if (source[i] === '\n') push('\n', '\n');
        i += 1;
      }
      i += 2;
    } else if (c === "'" || c === '"' || c === '`') {
      push(c, c);
      i += 1;
      while (i < n && source[i] !== c) {
        if (source[i] === '\\') {
          push(source[i] ?? '', ' ');
          i += 1;
        }
        const ch = source[i] ?? '';
        push(ch, ch === '\n' ? '\n' : ' ');
        i += 1;
      }
      push(c, c);
      i += 1;
    } else {
      push(c ?? '', c ?? '');
      i += 1;
    }
  }
  return { withStrings, withoutStrings };
}

/** Module specifiers from import/export-from/dynamic import/require. */
export function extractSpecifiers({ withStrings, withoutStrings }) {
  // Keywords are located on the text with string contents blanked, so words inside strings
  // never match. Both texts have identical length, so the specifier is sliced from the original.
  const patterns = [
    /\b(?:import|export)\b[^'"`;]*?\bfrom\s*(['"])([^'"]*)\1/dg,
    /\bimport\s*(['"])([^'"]*)\1/dg,
    /\bimport\s*\(\s*(['"])([^'"]*)\1\s*\)/dg,
    /\brequire\s*\(\s*(['"])([^'"]*)\1\s*\)/dg,
  ];
  const found = [];
  for (const pattern of patterns) {
    for (const match of withoutStrings.matchAll(pattern)) {
      const [start, end] = match.indices?.[2] ?? [0, 0];
      found.push(withStrings.slice(start, end));
    }
  }
  return found;
}

function listFiles(dir, predicate) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name))
    .filter((file) => {
      const segments = relative(dir, file).split(sep);
      return !segments.includes('node_modules') && !segments.includes('dist') && predicate(file);
    });
}

function readJson(root, rel, violations) {
  const path = join(root, rel);
  if (!existsSync(path)) {
    violations.push(violation('FILE_MISSING', rel, `${rel} does not exist.`));
    return undefined;
  }
  try {
    return JSON.parse(readFileSync(path, 'utf8'));
  } catch {
    violations.push(violation('JSON_INVALID', rel, `${rel} is not valid JSON.`));
    return undefined;
  }
}

function setEquals(a, b) {
  return a.size === b.size && [...a].every((x) => b.has(x));
}

const fmt = (set) => (set.size === 0 ? 'none' : [...set].sort().join(', '));

function checkBase(root, libraries, violations) {
  const base = readJson(root, 'tsconfig.base.json', violations);
  if (base === undefined) return;
  const options = base.compilerOptions ?? {};
  for (const flag of REQUIRED_FLAGS) {
    if (options[flag] !== true) {
      violations.push(
        violation(
          'TSCONFIG_WEAKENED',
          'tsconfig.base.json',
          `Compiler flag "${flag}" must be true.`,
        ),
      );
    }
  }
  const expected = new Map(libraries.map((m) => [`${SCOPE}${m}`, [`./libs/${m}/src/index.ts`]]));
  const actual = options.paths ?? {};
  const same =
    Object.keys(actual).length === expected.size &&
    [...expected].every(([key, value]) => JSON.stringify(actual[key]) === JSON.stringify(value));
  if (!same) {
    violations.push(
      violation(
        'PATHS_MISMATCH',
        'tsconfig.base.json',
        `compilerOptions.paths must map exactly ${[...expected.keys()].join(', ')} to ./libs/<module>/src/index.ts.`,
      ),
    );
  }
  const solution = readJson(root, 'tsconfig.json', violations);
  if (solution !== undefined) {
    const refs = new Set((solution.references ?? []).map((r) => r.path.replace(/^\.\//, '')));
    const want = new Set(libraries.map((m) => `libs/${m}`));
    if (!setEquals(refs, want)) {
      violations.push(
        violation(
          'REF_MISMATCH',
          'tsconfig.json',
          `Root references must be exactly: ${fmt(want)}.`,
        ),
      );
    }
  }
}

function checkLibraryManifest(root, library, allowedLibs, violations) {
  const pkgRel = `libs/${library}/package.json`;
  const pkg = readJson(root, pkgRel, violations);
  const declared = new Set();
  if (pkg !== undefined) {
    if (pkg.name !== `${SCOPE}${library}`) {
      violations.push(
        violation('PACKAGE_NAME', pkgRel, `Package name must be ${SCOPE}${library}.`),
      );
    }
    const all = { ...(pkg.dependencies ?? {}), ...(pkg.peerDependencies ?? {}) };
    for (const name of Object.keys(all)) {
      if (name.startsWith(SCOPE)) {
        const target = name.slice(SCOPE.length);
        declared.add(target);
        if (!allowedLibs.has(target)) {
          violations.push(
            violation(
              'DEP_NOT_ALLOWED',
              pkgRel,
              `${library} may not depend on ${target} (ADR-0016).`,
            ),
          );
        }
      } else if (!ALLOWED_EXTERNALS.has(name)) {
        violations.push(
          violation(
            'DEP_EXTERNAL',
            pkgRel,
            `Unapproved runtime dependency "${name}" in a domain library.`,
          ),
        );
      }
    }
  }

  const tsRel = `libs/${library}/tsconfig.json`;
  const tsconfig = readJson(root, tsRel, violations);
  if (tsconfig !== undefined) {
    const options = tsconfig.compilerOptions ?? {};
    for (const flag of REQUIRED_FLAGS) {
      if (flag in options && options[flag] !== true) {
        violations.push(
          violation('TSCONFIG_WEAKENED', tsRel, `Compiler flag "${flag}" must not be weakened.`),
        );
      }
    }
    if (options.composite !== true) {
      violations.push(violation('TSCONFIG_WEAKENED', tsRel, 'composite must be true.'));
    }
    const refs = new Set(
      (tsconfig.references ?? []).map((r) => r.path.replace(/^\.\.\//, '').replace(/\/$/, '')),
    );
    if (!setEquals(refs, declared)) {
      violations.push(
        violation(
          'REF_MISMATCH',
          tsRel,
          `tsconfig references (${fmt(refs)}) must equal declared workspace dependencies (${fmt(declared)}).`,
        ),
      );
    }
  }
  return declared;
}

/** ENG-TS-033: kebab-case file names. Dots separate the role, as in app.config.ts. */
const KEBAB_FILE_NAME = /^[a-z0-9]+(-[a-z0-9]+)*(\.[a-z0-9]+(-[a-z0-9]+)*)*\.ts$/;

function checkFileName(file, rel, violations) {
  const name = basename(file);
  if (!KEBAB_FILE_NAME.test(name)) {
    violations.push(
      violation('FILE_NAME', rel, `File name "${name}" must be kebab-case (ENG-TS-033).`),
    );
  }
}

function checkLibrarySources(root, library, allowedLibs, violations) {
  const srcDir = join(root, 'libs', library, 'src');
  for (const file of listFiles(srcDir, (f) => f.endsWith('.ts'))) {
    const rel = relative(root, file).split(sep).join('/');
    checkFileName(file, rel, violations);
    const isSpec = file.endsWith('.spec.ts');
    const sanitized = sanitize(readFileSync(file, 'utf8'));
    const { withoutStrings } = sanitized;

    for (const specifier of extractSpecifiers(sanitized)) {
      if (specifier.startsWith('.')) {
        const target = resolve(dirname(file), specifier);
        if (target !== srcDir && !target.startsWith(srcDir + sep)) {
          violations.push(
            violation(
              'IMPORT_ESCAPE',
              rel,
              `Relative import "${specifier}" leaves the library source folder.`,
            ),
          );
        }
      } else if (specifier.startsWith(SCOPE)) {
        const rest = specifier.slice(SCOPE.length);
        const [target, ...deep] = rest.split('/');
        if (deep.length > 0) {
          violations.push(
            violation(
              'IMPORT_DEEP',
              rel,
              `Deep import "${specifier}". Import "${SCOPE}${target}" only.`,
            ),
          );
        } else if (!allowedLibs.has(target)) {
          violations.push(
            violation('IMPORT_NOT_ALLOWED', rel, `${library} may not import ${target} (ADR-0016).`),
          );
        }
      } else if (specifier === 'vitest' || specifier.startsWith('vitest/')) {
        if (!isSpec) {
          violations.push(
            violation('IMPORT_FORBIDDEN', rel, 'vitest may be imported only in *.spec.ts files.'),
          );
        }
      } else if (ALLOWED_EXTERNALS.has(specifier)) {
        // Approved external package.
      } else {
        violations.push(
          violation(
            'IMPORT_FORBIDDEN',
            rel,
            `Import "${specifier}" is not allowed in a domain library.`,
          ),
        );
      }
    }

    if (!isSpec) {
      for (const { name, pattern } of FORBIDDEN_GLOBALS) {
        if (pattern.test(withoutStrings)) {
          violations.push(
            violation(
              'FORBIDDEN_GLOBAL',
              rel,
              `Use of ${name}. Reach the clock, IDs, storage and browser APIs through ports.`,
            ),
          );
        }
      }
    }
  }
}

function checkApp(root, libraries, violations) {
  const appDir = join(root, 'apps', 'web');
  if (!existsSync(appDir)) return;
  for (const file of listFiles(join(appDir, 'src'), (f) => f.endsWith('.ts'))) {
    const rel = relative(root, file).split(sep).join('/');
    checkFileName(file, rel, violations);
    const sanitized = sanitize(readFileSync(file, 'utf8'));
    for (const specifier of extractSpecifiers(sanitized)) {
      if (specifier === 'zone.js' || specifier.startsWith('zone.js/')) {
        violations.push(
          violation('ZONEJS', rel, 'The application is zoneless. Do not import zone.js.'),
        );
      } else if (specifier.startsWith(SCOPE) && specifier.slice(SCOPE.length).includes('/')) {
        violations.push(
          violation('IMPORT_DEEP', rel, `Deep import "${specifier}". Import the module root only.`),
        );
      } else if (specifier.startsWith('.')) {
        const target = resolve(dirname(file), specifier);
        if (target.startsWith(join(root, 'libs') + sep)) {
          violations.push(
            violation('IMPORT_DEEP', rel, `Relative import "${specifier}" reaches into libs/.`),
          );
        }
      }
    }
  }
  const pkg = readJson(root, 'apps/web/package.json', violations);
  if (pkg !== undefined) {
    const all = { ...(pkg.dependencies ?? {}), ...(pkg.devDependencies ?? {}) };
    if ('zone.js' in all) {
      violations.push(
        violation('ZONEJS', 'apps/web/package.json', 'zone.js must not be a dependency.'),
      );
    }
  }
  const angularPath = join(appDir, 'angular.json');
  if (existsSync(angularPath) && /zone\.js/.test(readFileSync(angularPath, 'utf8'))) {
    violations.push(
      violation('ZONEJS', 'apps/web/angular.json', 'angular.json must not reference zone.js.'),
    );
  }
  void libraries;
}

function findCycles(graph) {
  const cycles = [];
  const state = new Map();
  const stack = [];
  const visit = (node) => {
    state.set(node, 'visiting');
    stack.push(node);
    for (const next of graph.get(node) ?? []) {
      if (state.get(next) === 'visiting') {
        cycles.push([...stack.slice(stack.indexOf(next)), next]);
      } else if (state.get(next) === undefined) {
        visit(next);
      }
    }
    stack.pop();
    state.set(node, 'done');
  };
  for (const node of graph.keys()) {
    if (state.get(node) === undefined) visit(node);
  }
  return cycles;
}

/** Check the whole repository. Returns a list of violations (empty when compliant). */
export function checkRepository(root) {
  const violations = [];
  const docPath = join(root, MATRIX_DOC);
  if (!existsSync(docPath)) {
    return [violation('FILE_MISSING', MATRIX_DOC, `${MATRIX_DOC} does not exist.`)];
  }
  let matrix;
  try {
    matrix = parseMatrix(readFileSync(docPath, 'utf8'));
  } catch (error) {
    return [violation('MATRIX_INVALID', MATRIX_DOC, error.message)];
  }
  const libraries = [...matrix.keys()];

  const libsDir = join(root, 'libs');
  const present = existsSync(libsDir)
    ? readdirSync(libsDir, { withFileTypes: true })
        .filter((e) => e.isDirectory())
        .map((e) => e.name)
    : [];
  for (const name of present) {
    if (!matrix.has(name)) {
      violations.push(
        violation('LIB_UNKNOWN', `libs/${name}`, `libs/${name} is not in the dependency matrix.`),
      );
    }
  }
  for (const name of libraries) {
    if (!present.includes(name)) {
      violations.push(
        violation('FILE_MISSING', `libs/${name}`, `Library ${name} from the matrix is missing.`),
      );
    }
  }

  checkBase(root, libraries, violations);

  const graph = new Map();
  for (const library of libraries.filter((name) => present.includes(name))) {
    const allowed = new Set(matrix.get(library));
    if (library !== KERNEL) allowed.add(KERNEL);
    graph.set(library, checkLibraryManifest(root, library, allowed, violations));
    checkLibrarySources(root, library, allowed, violations);
  }
  for (const cycle of findCycles(graph)) {
    violations.push(violation('CYCLE', 'libs', `Dependency cycle: ${cycle.join(' -> ')}.`));
  }

  checkApp(root, libraries, violations);
  return violations;
}

function main() {
  const root = resolve(
    process.argv[2] ?? join(dirname(fileURLToPath(import.meta.url)), '..', '..'),
  );
  const violations = checkRepository(root);
  if (violations.length === 0) {
    console.log('Architecture check passed.');
    return;
  }
  for (const v of violations) console.error(`${v.code}  ${v.file}  ${v.message}`);
  console.error(`\nArchitecture check failed: ${violations.length} violation(s).`);
  process.exitCode = 1;
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main();
}
