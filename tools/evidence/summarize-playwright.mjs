#!/usr/bin/env node
// Turns a Playwright JSON results file into the committed compatibility evidence (roadmap phase
// 04, risks R-01, R-04 and R-05). Dependency-free.
//
// The evidence standard: a risk is Verified only when an automated test produced the result in a
// named environment, with the commit SHA and a CI run or log reference. This tool records the
// environment (operating system, Node, exact browser builds), the commit, and every case result.
//
// Usage:
//   E2E_JSON=1 E2E_BROWSERS=chromium,firefox,webkit npm run e2e
//   node tools/evidence/summarize-playwright.mjs [--run-url <url>] [--json <out>] [--markdown <out>]

import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { arch, platform, release } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');

/** Case groups, in the order they are reported. The group is the spec file name. */
export const GROUPS = [
  { file: 'zoneless-and-controls.spec.ts', label: 'PrimeNG controls, zoneless (R-04)' },
  { file: 'forms-and-data.spec.ts', label: 'Reactive forms, table sorting and paging (R-04)' },
  { file: 'overlays.spec.ts', label: 'Dialog, drawer, menus, confirm dialog, toast (R-04)' },
  { file: 'indexeddb.spec.ts', label: 'IndexedDB adapter and account isolation' },
  { file: 'csp.spec.ts', label: 'Content security policy profiles (R-05)' },
  { file: 'smoke.spec.ts', label: 'Product shell: smoke' },
  { file: 'a11y.spec.ts', label: 'Product shell: accessibility and keyboard' },
  { file: 'pwa.spec.ts', label: 'Product shell: service worker' },
  { file: 'styles.spec.ts', label: 'Product shell: cascade layers' },
];

function walk(suite, trail, file, out, fileTitle) {
  const here = suite.title !== '' && suite.title !== fileTitle ? [...trail, suite.title] : trail;
  for (const spec of suite.specs ?? []) {
    for (const test of spec.tests ?? []) {
      const results = test.results ?? [];
      const last = results.at(-1);
      let status = test.status;
      if (status === 'expected') status = 'passed';
      if (status === 'unexpected') status = 'failed';
      out.push({
        file,
        title: [...here, spec.title].join(' › '),
        project: test.projectName,
        status,
        retries: Math.max(0, results.length - 1),
        durationMs: last?.duration ?? 0,
        annotations: (test.annotations ?? []).map((a) => ({
          type: a.type,
          description: a.description ?? '',
        })),
      });
    }
  }
  for (const child of suite.suites ?? []) walk(child, here, file, out, fileTitle);
}

/** Flattens a Playwright JSON report into one record per test and project. */
export function collectCases(report) {
  const cases = [];
  for (const fileSuite of report.suites ?? []) {
    const file = (fileSuite.file ?? fileSuite.title).split('/').at(-1);
    walk(fileSuite, [], file, cases, fileSuite.title);
  }
  return cases;
}

export function browserOf(project) {
  return project.split('-')[0];
}

export function summarize(cases) {
  const browserBuilds = {};
  const profileCounts = [];
  for (const item of cases) {
    for (const annotation of item.annotations) {
      if (annotation.type === 'browser')
        browserBuilds[browserOf(item.project)] = annotation.description;
      if (annotation.type === 'csp-violations') {
        profileCounts.push({ project: item.project, detail: annotation.description });
      }
    }
  }
  const totals = {};
  for (const item of cases) {
    const key = item.project;
    totals[key] ??= { passed: 0, failed: 0, skipped: 0, flaky: 0 };
    if (item.status === 'passed') totals[key].passed += 1;
    else if (item.status === 'skipped') totals[key].skipped += 1;
    else if (item.status === 'flaky') totals[key].flaky += 1;
    else totals[key].failed += 1;
  }
  return { browserBuilds, profileCounts, totals };
}

function gitValue(args) {
  try {
    return execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();
  } catch {
    return '';
  }
}

export function buildEvidence(report, { runUrl = null, now = new Date() } = {}) {
  const cases = collectCases(report);
  const { browserBuilds, profileCounts, totals } = summarize(cases);
  return {
    schema: 1,
    generatedAt: now.toISOString(),
    commit: gitValue(['rev-parse', 'HEAD']),
    workingTreeClean: gitValue(['status', '--porcelain']) === '',
    runUrl,
    environment: {
      os: `${platform()} ${release()} ${arch()}`,
      node: process.version,
      playwright: report.config?.version ?? '',
      browsers: browserBuilds,
    },
    totals,
    cspViolationCounts: profileCounts,
    cases: cases.map(({ file, title, project, status, retries, durationMs }) => ({
      file,
      title,
      project,
      status,
      retries,
      durationMs,
    })),
  };
}

/** A markdown summary: environment, then pass counts per case group and browser. */
export function renderMarkdown(evidence) {
  const lines = [];
  const cases = evidence.cases;
  const browsers = [...new Set(cases.map((item) => browserOf(item.project)))];
  lines.push('<!-- Generated by tools/evidence/summarize-playwright.mjs. Do not edit by hand. -->');
  lines.push('');
  lines.push('## Environment');
  lines.push('');
  lines.push(
    `- Commit tested: \`${evidence.commit || 'unknown'}\`${evidence.workingTreeClean ? '' : ' (with uncommitted changes)'}`,
  );
  lines.push(`- Run date: ${evidence.generatedAt.slice(0, 10)}`);
  lines.push(`- Run reference: ${evidence.runUrl ?? 'local run, no CI link yet'}`);
  lines.push(`- Operating system: ${evidence.environment.os}`);
  lines.push(`- Node.js: ${evidence.environment.node}`);
  lines.push(`- Playwright: ${evidence.environment.playwright}`);
  for (const browser of browsers) {
    lines.push(`- ${browser}: ${evidence.environment.browsers[browser] ?? 'version not recorded'}`);
  }
  lines.push('');
  lines.push('## Results by case group');
  lines.push('');
  lines.push(`| Case group | ${browsers.join(' | ')} |`);
  lines.push(`|---|${browsers.map(() => '---').join('|')}|`);
  for (const group of GROUPS) {
    const inGroup = cases.filter((item) => item.file === group.file);
    if (inGroup.length === 0) continue;
    const cells = browsers.map((browser) => {
      const mine = inGroup.filter((item) => browserOf(item.project) === browser);
      if (mine.length === 0) return 'not run';
      const passed = mine.filter((item) => item.status === 'passed').length;
      const skipped = mine.filter((item) => item.status === 'skipped').length;
      const failed = mine.length - passed - skipped;
      return `${passed}/${mine.length - skipped} pass${skipped > 0 ? `, ${skipped} skipped` : ''}${failed > 0 ? `, ${failed} FAIL` : ''}`;
    });
    lines.push(`| ${group.label} | ${cells.join(' | ')} |`);
  }
  lines.push('');
  lines.push(
    'Counts are test runs. The validation cases run under content security policy profiles P0, P2 and P3, so each appears three times per browser.',
  );
  lines.push('');
  if (evidence.cspViolationCounts.length > 0) {
    lines.push('## Content security policy violations counted');
    lines.push('');
    lines.push('| Browser and profile | Violations and directives |');
    lines.push('|---|---|');
    for (const entry of [...evidence.cspViolationCounts].sort((a, b) =>
      a.project.localeCompare(b.project),
    )) {
      lines.push(
        `| ${entry.project.replace('-csp-', ' ')} | ${entry.detail.replace(/^P\d: /, '')} |`,
      );
    }
    lines.push('');
  }
  const skipped = cases.filter((item) => item.status === 'skipped');
  if (skipped.length > 0) {
    lines.push('## Skipped cases');
    lines.push('');
    for (const item of skipped) lines.push(`- ${item.project}: ${item.file}, ${item.title}`);
    lines.push('');
  }
  return lines.join('\n');
}

function main() {
  const args = process.argv.slice(2);
  const option = (name) => {
    const index = args.indexOf(name);
    return index === -1 ? undefined : args[index + 1];
  };
  const input = option('--input') ?? join(root, 'test-results', 'results.json');
  const jsonOut =
    option('--json') ??
    join(root, 'docs', 'architecture', 'evidence', 'phase-04-compatibility-results.json');
  const markdownOut =
    option('--markdown') ??
    join(root, 'docs', 'architecture', 'evidence', 'phase-04-compatibility-results.md');
  const report = JSON.parse(readFileSync(input, 'utf8'));
  const evidence = buildEvidence(report, { runUrl: option('--run-url') ?? null });
  mkdirSync(dirname(jsonOut), { recursive: true });
  writeFileSync(jsonOut, JSON.stringify(evidence, null, 2) + '\n');
  writeFileSync(markdownOut, renderMarkdown(evidence) + '\n');
  const failed = Object.values(evidence.totals).reduce((sum, t) => sum + t.failed, 0);
  console.log(
    `Wrote ${jsonOut} and ${markdownOut}. ${String(evidence.cases.length)} cases, ${String(failed)} failed.`,
  );
  if (failed > 0) process.exitCode = 1;
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main();
}
