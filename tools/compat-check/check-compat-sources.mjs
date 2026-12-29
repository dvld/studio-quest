#!/usr/bin/env node
// Source checks behind the compatibility validation (roadmap phase 04, risks R-01 and R-04).
// Dependency-free: it runs the TypeScript compiler that is already installed.
//
// R-01  Every strict flag of ENG-TS-001 is effective in every project (the application, the
//       validation build, the application tests, the end-to-end tests and each library), Angular
//       strict templates are on, and no source uses `any`, @ts-ignore, @ts-expect-error or
//       @ts-nocheck.
// R-04  No application or validation source calls markForCheck, detectChanges, NgZone or imports
//       zone.js. Updates must reach the screen through signals alone.
//
// Usage: node tools/compat-check/check-compat-sources.mjs [repo-root]

import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { sanitize } from '../arch-check/check-architecture.mjs';

/** The compiler flags ENG-TS-001 requires. They must be true in the effective configuration. */
export const REQUIRED_FLAGS = [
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

export const ANGULAR_PROJECTS = [
  'apps/web/tsconfig.app.json',
  'apps/web/tsconfig.validation.json',
  'apps/web/tsconfig.catalog.json',
  'apps/web/tsconfig.spec.json',
];

const FORBIDDEN_COMMENTS = /@ts-(ignore|expect-error|nocheck)\b/;
const ANY_TYPE = /(?::\s*any\b|\bas\s+any\b|<any>|\bany\[\]|Array<any>|\bany\s*[,>)=|&])/;
const CHANGE_DETECTION = /\b(markForCheck|detectChanges|ChangeDetectorRef|NgZone|ngZone)\b/;

/** The repository's own compiler. A repository under test without one (the unit tests) borrows it. */
function typescriptCompiler(root) {
  const own = join(root, 'node_modules', 'typescript', 'lib', 'tsc.js');
  if (existsSync(own)) return own;
  return join(
    dirname(fileURLToPath(import.meta.url)),
    '..',
    '..',
    'node_modules',
    'typescript',
    'lib',
    'tsc.js',
  );
}

/** The compiler options of one project after every `extends` is applied. */
export function effectiveOptions(root, project) {
  const output = execFileSync(
    process.execPath,
    [typescriptCompiler(root), '--showConfig', '-p', join(root, project)],
    {
      encoding: 'utf8',
      cwd: root,
    },
  );
  return JSON.parse(output).compilerOptions ?? {};
}

export function librariesProjects(root) {
  const libs = join(root, 'libs');
  if (!existsSync(libs)) return [];
  return readdirSync(libs, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && existsSync(join(libs, entry.name, 'tsconfig.json')))
    .map((entry) => `libs/${entry.name}/tsconfig.json`);
}

export function checkFlags(root, projects) {
  const problems = [];
  for (const project of projects) {
    if (!existsSync(join(root, project))) {
      problems.push(`${project} does not exist.`);
      continue;
    }
    const options = effectiveOptions(root, project);
    for (const flag of REQUIRED_FLAGS) {
      if (options[flag] !== true)
        problems.push(
          `${project}: "${flag}" is not enabled (effective value ${String(options[flag])}).`,
        );
    }
  }
  return problems;
}

export function checkAngularStrictTemplates(root) {
  const path = join(root, 'apps', 'web', 'tsconfig.json');
  if (!existsSync(path)) return ['apps/web/tsconfig.json does not exist.'];
  const config = JSON.parse(readFileSync(path, 'utf8'));
  return config.angularCompilerOptions?.strictTemplates === true
    ? []
    : ['apps/web/tsconfig.json: angularCompilerOptions.strictTemplates must be true.'];
}

function sourceFiles(dir, predicate, found = []) {
  if (!existsSync(dir)) return found;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (['node_modules', 'dist', '.angular', 'coverage'].includes(entry.name)) continue;
    const path = join(dir, entry.name);
    if (entry.isDirectory()) sourceFiles(path, predicate, found);
    else if (predicate(path)) found.push(path);
  }
  return found;
}

const isTypeScript = (path) => path.endsWith('.ts') && !path.endsWith('.d.ts');
const isTemplate = (path) => path.endsWith('.html');

/** No escape hatches from the type system, in any library, app, validation or end-to-end file. */
export function checkTypeEscapes(root) {
  const problems = [];
  const roots = ['libs', 'apps/web/src', 'tests/e2e'].map((dir) => join(root, dir));
  for (const file of roots.flatMap((dir) => sourceFiles(dir, isTypeScript))) {
    const text = readFileSync(file, 'utf8');
    const rel = relative(root, file);
    if (FORBIDDEN_COMMENTS.test(text))
      problems.push(`${rel}: contains a ts-ignore, ts-expect-error or ts-nocheck comment.`);
    // Strings and comments are removed first, so prose that mentions the word does not count.
    if (ANY_TYPE.test(sanitize(text).withoutStrings)) problems.push(`${rel}: uses the any type.`);
  }
  return problems;
}

/** Application and validation code reaches the screen through signals alone (zoneless, ADR-0004). */
export function checkZonelessDiscipline(root) {
  const problems = [];
  const webSrc = join(root, 'apps', 'web', 'src');
  const files = sourceFiles(webSrc, (path) => isTypeScript(path) && !path.endsWith('.spec.ts'));
  for (const file of files) {
    const rel = relative(root, file);
    const { withoutStrings, withStrings } = sanitize(readFileSync(file, 'utf8'));
    if (CHANGE_DETECTION.test(withoutStrings))
      problems.push(`${rel}: manual change detection or NgZone is not used in a zoneless app.`);
    if (/from\s*['"]zone\.js(\/[^'"]*)?['"]|import\s*['"]zone\.js/.test(withStrings))
      problems.push(`${rel}: imports zone.js.`);
  }
  for (const file of sourceFiles(webSrc, isTemplate)) {
    const text = readFileSync(file, 'utf8');
    if (/\bngZone\b|\bdetectChanges\b/.test(text))
      problems.push(`${relative(root, file)}: template uses change detection helpers.`);
  }
  return problems;
}

export function checkAll(root) {
  return [
    ...checkFlags(root, [
      ...ANGULAR_PROJECTS,
      'tests/e2e/tsconfig.json',
      'tsconfig.node.json',
      ...librariesProjects(root),
    ]),
    ...checkAngularStrictTemplates(root),
    ...checkTypeEscapes(root),
    ...checkZonelessDiscipline(root),
  ];
}

function main() {
  const root = resolve(
    process.argv[2] ?? join(dirname(fileURLToPath(import.meta.url)), '..', '..'),
  );
  const problems = checkAll(root);
  if (problems.length === 0) {
    console.log('Compatibility source checks passed.');
    return;
  }
  for (const problem of problems) console.error(`ERROR  ${problem}`);
  console.error(`\nCompatibility source checks failed: ${String(problems.length)} problem(s).`);
  process.exitCode = 1;
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main();
}
