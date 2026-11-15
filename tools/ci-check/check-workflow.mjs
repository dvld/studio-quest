#!/usr/bin/env node
// Workflow lint for .github/workflows (ENG-SEC-013, ENG-GIT-021, ENG-GIT-022). Dependency-free.
//
// The workflow files are read as indented text, which is enough for the layout this repository
// uses: top-level keys at column 0, jobs at two spaces, job properties at four.
//
//   - top-level `permissions: contents: read`, and no job grants more
//   - a concurrency group that cancels superseded runs
//   - no scheduled trigger
//   - only official GitHub actions (actions/*), pinned to a full commit SHA with a version comment
//   - every checkout sets persist-credentials: false
//   - every job sets timeout-minutes
//   - every setup-node reads .nvmrc, every install is `npm ci`
//   - no secrets at all, no AWS credentials, and only the approved repository variables
//   - event values such as the pull request title reach scripts only through env (no injection)
//   - the required jobs exist, and each job's name equals its key, so check names stay stable
//
// Usage: node tools/ci-check/check-workflow.mjs [repo-root]

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

/** The required status checks for `master` (ENG-GIT-020). Listed for gate G4. */
export const REQUIRED_JOBS = [
  'docs',
  'format',
  'lint',
  'typecheck',
  'architecture',
  'unit',
  'build',
  'e2e',
  'audit',
  'secrets',
  'pr-title',
  'branch-name',
];

/** Repository variables a workflow may read. The PrimeNG key is not a secret (ADR-0032). */
export const ALLOWED_VARIABLES = new Set(['PRIMENG_LICENSE_KEY']);

const PINNED_ACTION = /^actions\/[a-z0-9-]+@[0-9a-f]{40}\s+#\s*v\d+(\.\d+){0,2}\s*$/;
const UNTRUSTED_CONTEXT = /\$\{\{\s*github\.(event\.|head_ref)/;

const indentOf = (line) => line.length - line.trimStart().length;
const stripComment = (line) => line.replace(/\s+#.*$/, '');

/** Splits the `jobs:` section into one block of lines per job. */
export function parseJobs(lines) {
  const start = lines.findIndex((line) => /^jobs:\s*$/.test(line));
  if (start === -1) return [];
  const jobs = [];
  for (let index = start + 1; index < lines.length; index += 1) {
    const line = lines[index];
    if (/^\S/.test(line)) break;
    const header = /^ {2}([A-Za-z0-9_-]+):\s*$/.exec(line);
    if (header !== null) {
      jobs.push({ key: header[1], line: index + 1, body: [] });
    } else if (jobs.length > 0) {
      jobs[jobs.length - 1].body.push({ text: line, line: index + 1 });
    }
  }
  return jobs;
}

export function checkWorkflowText(text, file) {
  const problems = [];
  const report = (line, message) => problems.push(`${file}:${String(line)} ${message}`);
  const lines = text.split(/\r?\n/);

  // Top-level permissions: exactly contents: read.
  const permissionsAt = lines.findIndex((line) => /^permissions:/.test(line));
  if (permissionsAt === -1) {
    report(1, 'sets no top-level permissions. Use `permissions: contents: read` (ENG-GIT-022).');
  } else {
    const granted = [];
    for (
      let index = permissionsAt + 1;
      index < lines.length && /^\s+\S/.test(lines[index]);
      index += 1
    ) {
      granted.push(stripComment(lines[index]).trim());
    }
    const inline = stripComment(lines[permissionsAt]).replace(/^permissions:\s*/, '');
    if (inline !== '' || granted.join('|') !== 'contents: read') {
      report(
        permissionsAt + 1,
        'top-level permissions must be exactly `contents: read` (ENG-GIT-022).',
      );
    }
  }

  if (!/^concurrency:\s*$/m.test(text) || !/^\s+cancel-in-progress:\s*true\s*$/m.test(text)) {
    report(1, 'needs a concurrency group with cancel-in-progress: true (ENG-GIT-022).');
  }

  lines.forEach((raw, index) => {
    const line = stripComment(raw);
    const number = index + 1;
    if (/^\s+schedule:/.test(line))
      report(number, 'has a scheduled trigger. CI runs on pull requests, pushes and by hand only.');
    if (/^\s+permissions:/.test(line)) {
      const block = [];
      for (
        let next = index + 1;
        next < lines.length && indentOf(lines[next]) > indentOf(raw);
        next += 1
      ) {
        block.push(stripComment(lines[next]).trim());
      }
      const value = line.replace(/^\s+permissions:\s*/, '');
      if (/write/.test(value) || block.some((entry) => /:\s*write\b/.test(entry))) {
        report(number, 'a job grants write permissions (ENG-SEC-013).');
      }
    }
    const uses = /^\s*-?\s*uses:\s*(.+)$/.exec(raw);
    if (uses !== null) {
      const value = uses[1].trim();
      if (!PINNED_ACTION.test(value)) {
        report(
          number,
          `\`${value}\` must be an official actions/* action pinned to a full commit SHA, with a version comment (ENG-SEC-013).`,
        );
      }
      if (/^actions\/checkout@/.test(value)) {
        const window = lines.slice(index + 1, index + 4).join('\n');
        if (!/persist-credentials:\s*false/.test(window))
          report(number, 'checkout must set persist-credentials: false (ENG-SEC-013).');
      }
      if (/^actions\/setup-node@/.test(value)) {
        const window = lines.slice(index + 1, index + 5).join('\n');
        if (!/node-version-file:\s*\.nvmrc/.test(window))
          report(number, 'setup-node must read node-version-file: .nvmrc (ENG-GIT-021).');
      }
    }
    if (/\bnpm (install|i)\b(?!\s+-g)/.test(line) && /^\s+(run:|-)/.test(line))
      report(number, 'installs with npm install. Use npm ci (ENG-GIT-021).');
    if (/\$\{\{\s*secrets\./.test(line))
      report(number, 'reads a secret. CI uses no secrets (ENG-SEC-013).');
    for (const match of line.matchAll(/\$\{\{\s*vars\.([A-Za-z0-9_]+)/g)) {
      if (!ALLOWED_VARIABLES.has(match[1]))
        report(number, `reads the repository variable ${match[1]}, which is not approved.`);
    }
    if (/aws-actions\/|AWS_ACCESS_KEY|AWS_SECRET|AWS_SESSION_TOKEN|role-to-assume/.test(line)) {
      report(number, 'uses AWS credentials. No CI job reads an AWS credential (ENG-SEC-013).');
    }
    if (UNTRUSTED_CONTEXT.test(line) && !/^\s+[A-Z][A-Z0-9_]*:\s*\$\{\{/.test(line)) {
      report(
        number,
        'puts an event value into a script directly. Pass it through env (ENG-SEC-013).',
      );
    }
  });

  const jobs = parseJobs(lines);
  for (const job of jobs) {
    const body = job.body.map((entry) => stripComment(entry.text));
    if (!body.some((line) => /^ {4}timeout-minutes:\s*\d+\s*$/.test(line))) {
      report(job.line, `job ${job.key} sets no timeout-minutes (ENG-GIT-022).`);
    }
    const name = body
      .map((line) => /^ {4}name:\s*(.+?)\s*$/.exec(line))
      .find((match) => match !== null);
    if (name === undefined || name[1] !== job.key) {
      report(
        job.line,
        `job ${job.key} must have \`name: ${job.key}\`, so its check name is stable (ENG-GIT-020).`,
      );
    }
  }
  return { problems, jobKeys: jobs.map((job) => job.key) };
}

export function checkRepository(root) {
  const dir = join(root, '.github', 'workflows');
  if (!existsSync(dir)) return ['.github/workflows does not exist.'];
  const files = readdirSync(dir).filter((name) => /\.ya?ml$/.test(name));
  const problems = [];
  const allJobs = new Set();
  for (const name of files) {
    const rel = `.github/workflows/${name}`;
    const result = checkWorkflowText(readFileSync(join(dir, name), 'utf8'), rel);
    problems.push(...result.problems);
    for (const key of result.jobKeys) allJobs.add(key);
  }
  for (const job of REQUIRED_JOBS) {
    if (!allJobs.has(job)) problems.push(`the required job ${job} does not exist (ENG-GIT-020).`);
  }
  return problems;
}

/**
 * The branch protection payload for `master` (gate G4, ADR-0015): a pull request is required with
 * no approving review, the required checks are the jobs above, force pushes and deletion are
 * blocked, and administrators are included.
 */
export function protectionPayload() {
  return {
    required_status_checks: { strict: true, checks: REQUIRED_JOBS.map((context) => ({ context })) },
    enforce_admins: true,
    required_pull_request_reviews: { required_approving_review_count: 0 },
    restrictions: null,
    allow_force_pushes: false,
    allow_deletions: false,
    required_linear_history: false,
    required_conversation_resolution: true,
  };
}

function main() {
  if (process.argv.includes('--protection-json')) {
    console.log(JSON.stringify(protectionPayload(), null, 2));
    return;
  }
  const rootArg = process.argv.slice(2).find((arg) => !arg.startsWith('--'));
  const root = resolve(rootArg ?? join(dirname(fileURLToPath(import.meta.url)), '..', '..'));
  const problems = checkRepository(root);
  if (problems.length === 0) {
    console.log(`Workflow check passed. Required checks: ${REQUIRED_JOBS.join(', ')}.`);
    return;
  }
  for (const problem of problems) console.error(`ERROR  ${problem}`);
  console.error(`\nWorkflow check failed: ${String(problems.length)} problem(s).`);
  process.exitCode = 1;
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main();
}
