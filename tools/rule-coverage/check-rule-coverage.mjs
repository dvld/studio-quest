#!/usr/bin/env node
// Rule coverage check (ENG-TST-003). Dependency-free.
//
// Lists every business rule whose Test column includes `unit` or `integration` and reports the
// ones that no test file cites. Test files are *.spec.ts and *.test.mjs outside node_modules.
//
// It starts as a warning (exit code 0) and becomes an error with --strict, which is the mode the
// MVP exit criteria use.
//
// Usage: node tools/rule-coverage/check-rule-coverage.mjs [--strict] [repo-root]

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const RULES_DOC = 'docs/product/business-rules.md';
const ID_PATTERN = /BR-[A-Z]+-\d+/g;

/** Rules that need a unit or integration test, with their owner module. */
export function parseRules(markdown) {
  const rules = [];
  for (const line of markdown.split('\n')) {
    const cells = line.split('|').map((cell) => cell.trim());
    // | ID | Rule | Owner | Test | Enforcement |
    if (cells.length < 6 || !/^BR-[A-Z]+-\d+$/.test(cells[1] ?? '')) continue;
    const tests = (cells[4] ?? '').split(',').map((test) => test.trim());
    if (tests.includes('unit') || tests.includes('integration')) {
      rules.push({ id: cells[1], owner: (cells[3] ?? '').replaceAll('`', ''), tests });
    }
  }
  return rules;
}

function findTestFiles(dir, found = []) {
  if (!existsSync(dir)) return found;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (['node_modules', 'dist', 'coverage', '.git', '.angular'].includes(entry.name)) continue;
    const path = join(dir, entry.name);
    if (entry.isDirectory()) findTestFiles(path, found);
    else if (/\.(spec\.ts|test\.mjs)$/.test(entry.name)) found.push(path);
  }
  return found;
}

/** Business rule IDs cited anywhere in test files. Fixture trees are not real tests. */
export function citedRules(root) {
  const cited = new Set();
  for (const file of findTestFiles(root)) {
    // Tests of the tools themselves use sample IDs. They are not product tests.
    if (relative(root, file).split(sep)[0] === 'tools') continue;
    for (const id of readFileSync(file, 'utf8').match(ID_PATTERN) ?? []) cited.add(id);
  }
  return cited;
}

export function checkRuleCoverage(root) {
  const rules = parseRules(readFileSync(join(root, RULES_DOC), 'utf8'));
  const cited = citedRules(root);
  const uncovered = rules.filter((rule) => !cited.has(rule.id));
  return { total: rules.length, covered: rules.length - uncovered.length, uncovered };
}

function main() {
  const args = process.argv.slice(2);
  const strict = args.includes('--strict');
  const rootArg = args.find((arg) => !arg.startsWith('--'));
  const root = resolve(rootArg ?? join(dirname(fileURLToPath(import.meta.url)), '..', '..'));
  const { total, covered, uncovered } = checkRuleCoverage(root);

  const byOwner = new Map();
  for (const rule of uncovered) {
    byOwner.set(rule.owner, [...(byOwner.get(rule.owner) ?? []), rule.id]);
  }
  const label = strict ? 'ERROR' : 'WARNING';
  console.log(
    `Business rules needing unit or integration tests: ${total}. Cited by a test: ${covered}.`,
  );
  if (uncovered.length === 0) {
    console.log('Rule coverage passed.');
    return;
  }
  for (const [owner, ids] of [...byOwner].sort()) {
    console.log(`${label}  ${owner}: ${ids.length} not cited (${ids.join(', ')})`);
  }
  console.log(
    strict
      ? `\nRule coverage failed: ${uncovered.length} rule(s) have no test citing their ID.`
      : `\n${uncovered.length} rule(s) have no test citing their ID. Warning mode: this becomes an error before the MVP exit criteria (ENG-TST-003).`,
  );
  if (strict) process.exitCode = 1;
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main();
}
