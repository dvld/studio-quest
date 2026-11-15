#!/usr/bin/env node
// Checks the Amplify Gen 2 backend definition (ENG-BE-040, ENG-BE-042, ENG-BE-050, ENG-SEC-011,
// ADR-0019). Dependency-free. It reads the sources and never runs `ampx` or contacts AWS.
//
//   - every defineFunction sets runtime: 24, memoryMB, timeoutSeconds and logging.retention
//   - no function sets retention 'infinite'
//   - functions/_template is not imported by backend.ts until gate G3
//   - every data model has an authorization rule, and no rule is public, guest or API key
//   - the default authorization mode is the Cognito user pool
//   - the password policy keeps a minimum length of at least 12 (ADR-0019)
//   - no hardcoded secret-like literal, and secrets come from secret()
//   - amplify_outputs.json, .amplify/ and .env files are ignored by git
//
// Usage: node tools/amplify-check/check-amplify.mjs [repo-root]

import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { sanitize } from '../arch-check/check-architecture.mjs';

const AMPLIFY = 'amplify';

function files(dir, found = []) {
  if (!existsSync(dir)) return found;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (['node_modules', '.amplify'].includes(entry.name)) continue;
    const path = join(dir, entry.name);
    if (entry.isDirectory()) files(path, found);
    else if (path.endsWith('.ts')) found.push(path);
  }
  return found;
}

/** The text of each `defineFunction({ ... })` call, with comments and strings kept for values. */
export function functionCalls(source) {
  const { withStrings, withoutStrings } = sanitize(source);
  const calls = [];
  const pattern = /\bdefineFunction\s*\(\s*\{/g;
  let match;
  while ((match = pattern.exec(withoutStrings)) !== null) {
    let depth = 0;
    let end = match.index + match[0].length - 1;
    for (; end < withoutStrings.length; end += 1) {
      const char = withoutStrings[end];
      if (char === '{') depth += 1;
      if (char === '}') {
        depth -= 1;
        if (depth === 0) break;
      }
    }
    calls.push({
      code: withoutStrings.slice(match.index, end + 1),
      text: withStrings.slice(match.index, end + 1),
    });
  }
  return calls;
}

export function checkFunctions(root) {
  const problems = [];
  for (const file of files(join(root, AMPLIFY))) {
    const rel = relative(root, file);
    for (const { code, text } of functionCalls(readFileSync(file, 'utf8'))) {
      if (!/\bruntime\s*:\s*24\b/.test(code))
        problems.push(`${rel}: defineFunction must set runtime: 24 (ENG-BE-040).`);
      if (!/\bmemoryMB\s*:\s*\d+/.test(code))
        problems.push(`${rel}: defineFunction must set memoryMB (ENG-BE-042).`);
      if (!/\btimeoutSeconds\s*:\s*\d+/.test(code))
        problems.push(`${rel}: defineFunction must set timeoutSeconds (ENG-BE-042).`);
      if (!/\bretention\s*:/.test(code))
        problems.push(`${rel}: defineFunction must set logging.retention (ENG-BE-042).`);
      if (/\bretention\s*:\s*['"]infinite['"]/.test(text))
        problems.push(`${rel}: log retention must not be infinite (ENG-BE-042).`);
    }
  }
  return problems;
}

export function checkTemplateNotWired(root) {
  const backend = join(root, AMPLIFY, 'backend.ts');
  if (!existsSync(backend)) return [`${AMPLIFY}/backend.ts does not exist.`];
  const { withStrings } = sanitize(readFileSync(backend, 'utf8'));
  return /from\s*['"][^'"]*functions\/_template[^'"]*['"]/.test(withStrings)
    ? [`${AMPLIFY}/backend.ts imports functions/_template before gate G3 (risk R-03).`]
    : [];
}

export function checkData(root) {
  const path = join(root, AMPLIFY, 'data', 'resource.ts');
  if (!existsSync(path)) return [`${AMPLIFY}/data/resource.ts does not exist.`];
  const source = readFileSync(path, 'utf8');
  const { withoutStrings, withStrings } = sanitize(source);
  const problems = [];
  const models = (withoutStrings.match(/\ba\s*\.\s*model\s*\(/g) ?? []).length;
  const rules = (withoutStrings.match(/\.authorization\s*\(/g) ?? []).length;
  if (models === 0) problems.push(`${AMPLIFY}/data/resource.ts: no model found.`);
  if (rules < models)
    problems.push(
      `${AMPLIFY}/data/resource.ts: every model needs an authorization rule (EP-AUTH).`,
    );
  for (const [pattern, name] of [
    [/\ballow\s*\.\s*publicApiKey\s*\(/, 'publicApiKey'],
    [/\ballow\s*\.\s*guest\s*\(/, 'guest'],
    [/\ballow\s*\.\s*authenticated\s*\(/, 'authenticated (every signed-in user)'],
  ]) {
    if (pattern.test(withoutStrings))
      problems.push(`${AMPLIFY}/data/resource.ts: allow.${name} is not default-deny (EP-AUTH).`);
  }
  if (
    /\bapiKeyAuthorizationMode\b/.test(withoutStrings) ||
    /defaultAuthorizationMode\s*:\s*['"](apiKey|iam|identityPool)['"]/.test(withStrings)
  ) {
    problems.push(
      `${AMPLIFY}/data/resource.ts: the default authorization mode must be the user pool.`,
    );
  }
  if (!/defaultAuthorizationMode\s*:\s*['"]userPool['"]/.test(withStrings)) {
    problems.push(`${AMPLIFY}/data/resource.ts: set defaultAuthorizationMode to 'userPool'.`);
  }
  return problems;
}

export function checkPasswordPolicy(root) {
  const path = join(root, AMPLIFY, 'backend.ts');
  if (!existsSync(path)) return [];
  const { withoutStrings } = sanitize(readFileSync(path, 'utf8'));
  const match = /\bminimumLength\s*:\s*(\d+)/.exec(withoutStrings);
  if (match === null)
    return [`${AMPLIFY}/backend.ts: the password policy must set minimumLength (ADR-0019).`];
  return Number(match[1]) >= 12
    ? []
    : [`${AMPLIFY}/backend.ts: minimumLength must be at least 12 (ADR-0019).`];
}

const SECRET_LITERAL =
  /['"`](AKIA[0-9A-Z]{16}|[A-Za-z0-9/+=]{40}|sk_(live|test)_[A-Za-z0-9]{10,}|-----BEGIN [A-Z ]*PRIVATE KEY-----)['"`]/;

export function checkSecrets(root) {
  const problems = [];
  for (const file of files(join(root, AMPLIFY))) {
    const rel = relative(root, file);
    const { withStrings, withoutStrings } = sanitize(readFileSync(file, 'utf8'));
    if (SECRET_LITERAL.test(withStrings))
      problems.push(`${rel}: contains a literal that looks like a credential (ENG-BE-050).`);
    if (/\bprocess\s*\.\s*env\b/.test(withoutStrings) && !rel.includes('handler')) {
      problems.push(
        `${rel}: backend definitions read secrets with secret(), not process.env (ENG-BE-050).`,
      );
    }
  }
  return problems;
}

/** Paths that must be ignored by git, checked with git itself. */
export const MUST_BE_IGNORED = [
  'amplify_outputs.json',
  'apps/web/amplify_outputs.json',
  'amplify/.amplify/artifacts/cdk.out',
  '.env',
  'amplify/.env',
  'apps/web/.env.local',
];

export function checkIgnored(root) {
  const problems = [];
  for (const path of MUST_BE_IGNORED) {
    try {
      execFileSync('git', ['check-ignore', '-q', '--no-index', path], {
        cwd: root,
        stdio: 'ignore',
      });
    } catch {
      problems.push(`${path} is not ignored by git (ENG-SEC-011).`);
    }
  }
  return problems;
}

export function checkAll(root) {
  return [
    ...checkFunctions(root),
    ...checkTemplateNotWired(root),
    ...checkData(root),
    ...checkPasswordPolicy(root),
    ...checkSecrets(root),
    ...checkIgnored(root),
  ];
}

function main() {
  const root = resolve(
    process.argv[2] ?? join(dirname(fileURLToPath(import.meta.url)), '..', '..'),
  );
  const problems = checkAll(root);
  if (problems.length === 0) {
    console.log('Amplify backend check passed.');
    return;
  }
  for (const problem of problems) console.error(`ERROR  ${problem}`);
  console.error(`\nAmplify backend check failed: ${String(problems.length)} problem(s).`);
  process.exitCode = 1;
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main();
}
