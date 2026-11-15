import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  REQUIRED_JOBS,
  checkRepository,
  checkWorkflowText,
  parseJobs,
  protectionPayload,
} from './check-workflow.mjs';

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const temporary = [];
const CHECKOUT = 'actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1';
const SETUP_NODE = 'actions/setup-node@949feb2413d6458794dcd2491c4babbbce0c15c1 # v7.1.0';

function job(key, extra = '') {
  return `  ${key}:
    name: ${key}
    runs-on: ubuntu-latest
    timeout-minutes: 10
    steps:
      - uses: ${CHECKOUT}
        with:
          persist-credentials: false
      - uses: ${SETUP_NODE}
        with:
          node-version-file: .nvmrc
          cache: npm
      - name: Install
        run: npm ci
${extra}`;
}

function workflow({ head = '', jobs = REQUIRED_JOBS.map((key) => job(key)).join('\n') } = {}) {
  return `name: CI
on:
  pull_request:
    branches: [staging, master]
${head}
permissions:
  contents: read

concurrency:
  group: ci-\${{ github.workflow }}-\${{ github.ref }}
  cancel-in-progress: true

jobs:
${jobs}
`;
}

const problemsOf = (text) => checkWorkflowText(text, 'ci.yml').problems;

after(() => {
  for (const dir of temporary) rmSync(dir, { recursive: true, force: true });
});

describe('ENG-SEC-013: workflow lint', () => {
  it('passes the real workflows', () => {
    assert.deepEqual(checkRepository(repoRoot), []);
  });

  it('passes a compliant baseline', () => {
    assert.deepEqual(problemsOf(workflow()), []);
  });

  it('parses each job with its key and body', () => {
    const jobs = parseJobs(workflow().split('\n'));
    assert.deepEqual(
      jobs.map((entry) => entry.key),
      REQUIRED_JOBS,
    );
  });

  it('ENG-GIT-022: flags missing or broader top-level permissions', () => {
    assert.ok(
      problemsOf(workflow().replace('permissions:\n  contents: read\n', '')).some((p) =>
        p.includes('no top-level permissions'),
      ),
    );
    assert.ok(
      problemsOf(workflow().replace('  contents: read', '  contents: write')).some((p) =>
        p.includes('exactly `contents: read`'),
      ),
    );
    assert.ok(
      problemsOf(workflow().replace('  contents: read', '  contents: read\n  pull-requests: write'))
        .length > 0,
    );
    assert.ok(
      problemsOf(workflow().replace('permissions:\n  contents: read', 'permissions: write-all'))
        .length > 0,
    );
  });

  it('ENG-SEC-013: flags a job that grants write permissions', () => {
    const text = workflow({
      jobs: job('docs').replace(
        '    timeout-minutes: 10',
        '    timeout-minutes: 10\n    permissions:\n      contents: write',
      ),
    });
    assert.ok(problemsOf(text).some((p) => p.includes('write permissions')));
  });

  it('ENG-GIT-022: flags a missing concurrency cancel, a missing timeout and a schedule', () => {
    assert.ok(
      problemsOf(
        workflow().replace('  cancel-in-progress: true', '  cancel-in-progress: false'),
      ).some((p) => p.includes('concurrency')),
    );
    assert.ok(
      problemsOf(workflow({ jobs: job('docs').replace('    timeout-minutes: 10\n', '') })).some(
        (p) => p.includes('timeout-minutes'),
      ),
    );
    assert.ok(
      problemsOf(workflow({ head: '  schedule:\n    - cron: "0 0 * * *"' })).some((p) =>
        p.includes('scheduled'),
      ),
    );
  });

  it('ENG-SEC-013: flags third-party, tag-pinned and uncommented actions', () => {
    for (const bad of [
      'aws-actions/configure-aws-credentials@0123456789abcdef0123456789abcdef01234567 # v4',
      'someone/action@0123456789abcdef0123456789abcdef01234567 # v1',
      'actions/checkout@v4',
      'actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1',
    ]) {
      const text = workflow({ jobs: job('docs').replace(CHECKOUT, bad) });
      assert.ok(
        problemsOf(text).some((p) => p.includes('pinned to a full commit SHA')),
        bad,
      );
    }
  });

  it('ENG-SEC-013: flags a checkout that keeps credentials', () => {
    const text = workflow({
      jobs: job('docs').replace(
        '          persist-credentials: false\n',
        '          fetch-depth: 0\n',
      ),
    });
    assert.ok(problemsOf(text).some((p) => p.includes('persist-credentials')));
  });

  it('ENG-GIT-021: flags setup-node without .nvmrc and npm install', () => {
    assert.ok(
      problemsOf(
        workflow({ jobs: job('docs').replace('node-version-file: .nvmrc', "node-version: '24'") }),
      ).some((p) => p.includes('.nvmrc')),
    );
    assert.ok(
      problemsOf(workflow({ jobs: job('docs').replace('run: npm ci', 'run: npm install') })).some(
        (p) => p.includes('npm ci'),
      ),
    );
  });

  it('ENG-SEC-013: flags secrets, unapproved variables and AWS credentials', () => {
    const step = (line) =>
      workflow({
        jobs: job(
          'docs',
          `      - name: Step\n        run: echo ok\n        env:\n          ${line}\n`,
        ),
      });
    assert.ok(
      problemsOf(step('TOKEN: ${{ secrets.NPM_TOKEN }}')).some((p) => p.includes('reads a secret')),
    );
    assert.ok(
      problemsOf(step('OTHER: ${{ vars.SOMETHING_ELSE }}')).some((p) => p.includes('not approved')),
    );
    assert.ok(problemsOf(step('AWS_ACCESS_KEY_ID: x')).some((p) => p.includes('AWS credentials')));
    assert.deepEqual(problemsOf(step('PRIMENG_LICENSE_KEY: ${{ vars.PRIMENG_LICENSE_KEY }}')), []);
  });

  it('ENG-SEC-013: flags event values placed directly in a script, and allows them through env', () => {
    const direct = workflow({
      jobs: job(
        'docs',
        '      - name: Title\n        run: echo "${{ github.event.pull_request.title }}"\n',
      ),
    });
    assert.ok(problemsOf(direct).some((p) => p.includes('through env')));
    const viaEnv = workflow({
      jobs: job(
        'docs',
        '      - name: Title\n        env:\n          PR_TITLE: ${{ github.event.pull_request.title }}\n        run: echo "$PR_TITLE"\n',
      ),
    });
    assert.deepEqual(problemsOf(viaEnv), []);
  });

  it('ENG-GIT-020 and ADR-0015: the protection payload requires every check and no approving review', () => {
    const payload = protectionPayload();
    assert.deepEqual(
      payload.required_status_checks.checks.map((check) => check.context),
      REQUIRED_JOBS,
    );
    assert.equal(payload.required_pull_request_reviews.required_approving_review_count, 0);
    assert.equal(payload.allow_force_pushes, false);
    assert.equal(payload.allow_deletions, false);
  });

  it('ENG-GIT-020: flags a job whose name differs from its key, and a missing required job', () => {
    assert.ok(
      problemsOf(
        workflow({ jobs: job('docs').replace('    name: docs', '    name: Docs check') }),
      ).some((p) => p.includes('must have `name: docs`')),
    );
    const root = mkdtempSync(join(tmpdir(), 'sq-ci-'));
    temporary.push(root);
    mkdirSync(join(root, '.github', 'workflows'), { recursive: true });
    writeFileSync(
      join(root, '.github', 'workflows', 'ci.yml'),
      workflow({
        jobs: REQUIRED_JOBS.filter((key) => key !== 'e2e')
          .map((key) => job(key))
          .join('\n'),
      }),
    );
    assert.deepEqual(checkRepository(root), ['the required job e2e does not exist (ENG-GIT-020).']);
  });
});
