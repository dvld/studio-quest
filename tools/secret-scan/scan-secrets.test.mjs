import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  PATTERNS,
  loadReviewed,
  scanLog,
  scanPaths,
  scanText,
  scanTracked,
} from './scan-secrets.mjs';

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const temporary = [];

// Every sample is assembled at run time, so this file contains no credential-shaped literal.
const join2 = (...parts) => parts.join('');
const SAMPLES = {
  'aws-access-key-id': join2('AK', 'IA', 'Q', 'ABCDEFGHIJKLMN', 'P'),
  'aws-secret-access-key': join2('aws_secret_access_key = ', 'a'.repeat(20), 'B'.repeat(20)),
  'private-key': join2('-----BEGIN ', 'OPENSSH ', 'PRIVATE KEY-----'),
  'github-token': join2('gh', 'p_', 'a1'.repeat(18)),
  'npm-token': join2('np', 'm_', 'b2'.repeat(18)),
  'slack-token': join2('xo', 'xb-', '1234567890-abcdef'),
  'stripe-live-key': join2('sk', '_live_', 'c3'.repeat(12)),
  'google-api-key': join2('AI', 'za', 'd'.repeat(35)),
  'primeng-license-key': join2('PRIMENG_LICENSE_KEY', '=', 'e4'.repeat(15)),
};

function gitRepo(files) {
  const root = mkdtempSync(join(tmpdir(), 'sq-secrets-'));
  temporary.push(root);
  const run = (...args) => execFileSync('git', args, { cwd: root, stdio: 'ignore' });
  run('init', '-q');
  run('config', 'user.email', 'test@example.invalid');
  run('config', 'user.name', 'Test');
  run('config', 'commit.gpgsign', 'false');
  for (const [path, content] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), content);
  }
  run('add', '-A');
  run('commit', '-q', '-m', 'first');
  return { root, run };
}

after(() => {
  for (const dir of temporary) rmSync(dir, { recursive: true, force: true });
});

describe('ENG-SEC-010: secret scan', () => {
  it('finds nothing in the tracked files of the real repository', () => {
    assert.deepEqual(scanTracked(repoRoot), []);
  });

  it('has a sample for every pattern, and finds each one', () => {
    assert.deepEqual(Object.keys(SAMPLES).sort(), PATTERNS.map((entry) => entry.id).sort());
    for (const [id, sample] of Object.entries(SAMPLES)) {
      const findings = scanText(`const value = "${sample}";`, 'x.ts');
      assert.deepEqual(
        findings.map((finding) => finding.id),
        [id],
        id,
      );
    }
  });

  it('reports the line, not the value', () => {
    const [finding] = scanText(`one\ntwo ${SAMPLES['github-token']}\n`, 'a.ts');
    assert.deepEqual(finding, { id: 'github-token', source: 'a.ts', line: 2 });
  });

  it('ignores look-alikes: placeholders, short values and an empty key', () => {
    const benign = [
      'AKIAEXAMPLE',
      'PRIMENG_LICENSE_KEY=',
      'PRIMENG_LICENSE_KEY: ${{ vars.PRIMENG_LICENSE_KEY }}',
      'const pattern = /-----BEGIN [A-Z ]*PRIVATE KEY-----/;',
      'sk_test_123',
      'gh' + 'p_short',
    ];
    for (const line of benign) assert.deepEqual(scanText(line, 'x'), [], line);
  });

  it('allows a line only with an explicit marker and a reason', () => {
    const sample = SAMPLES['google-api-key'];
    assert.deepEqual(
      scanText(`${sample} // secret-scan: allow public demo key from the vendor docs`, 'x'),
      [],
    );
    assert.equal(scanText(`${sample} // secret-scan: allow`, 'x').length, 1);
  });

  it('ENG-SEC-011: flags files that must never be tracked', () => {
    const paths = [
      '.env',
      'apps/web/.env.local',
      'amplify_outputs.json',
      'apps/web/amplify_outputs.json',
      'amplify/.amplify/artifacts/x.json',
      'apps/web/src/app/core/config/runtime-config.generated.ts',
      'deploy/server.pem',
    ];
    assert.equal(scanPaths(paths).length, paths.length);
    assert.deepEqual(scanPaths(['apps/web/.env.example', 'README.md', 'src/environment.ts']), []);
  });

  it('scans the tracked files of a repository, including forbidden file names', () => {
    const { root } = gitRepo({
      'src/ok.ts': 'export const a = 1;\n',
      'src/leak.ts': `export const key = '${SAMPLES['aws-access-key-id']}';\n`,
      '.env': 'X=1\n',
    });
    const ids = scanTracked(root).map((finding) => `${finding.id} ${finding.source}`);
    assert.deepEqual(ids.sort(), ['aws-access-key-id src/leak.ts', 'env-file .env']);
  });

  it('finds a secret in a commit range even when a later commit removed it', () => {
    const { root, run } = gitRepo({ 'README.md': 'start\n' });
    writeFileSync(join(root, 'config.ts'), `export const token = '${SAMPLES['npm-token']}';\n`);
    run('add', '-A');
    run('commit', '-q', '-m', 'add');
    writeFileSync(join(root, 'config.ts'), 'export const token = process.env.TOKEN;\n');
    run('add', '-A');
    run('commit', '-q', '-m', 'remove');

    assert.deepEqual(scanTracked(root), []);
    const findings = scanLog(root, ['HEAD~2..HEAD']);
    assert.equal(findings.length, 1);
    assert.equal(findings[0]?.id, 'npm-token');
    assert.match(findings[0]?.source ?? '', /^config\.ts \(commit [0-9a-f]{12}\)$/);
  });

  it('ADR-0039: the pre-push hook refuses master, staging and a push carrying a secret', () => {
    const hook = readFileSync(join(repoRoot, '.githooks', 'pre-push'), 'utf8');
    const scanner = readFileSync(
      join(repoRoot, 'tools', 'secret-scan', 'scan-secrets.mjs'),
      'utf8',
    );
    const { root, run } = gitRepo({
      '.githooks/pre-push': hook,
      'tools/secret-scan/scan-secrets.mjs': scanner,
    });
    const head = () =>
      execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();
    const zero = '0'.repeat(40);
    const push = (remoteRef) =>
      spawnSync('bash', [join(root, '.githooks', 'pre-push')], {
        cwd: root,
        input: `refs/heads/work ${head()} ${remoteRef} ${zero}\n`,
        encoding: 'utf8',
      });

    assert.equal(push('refs/heads/master').status, 1);
    assert.equal(push('refs/heads/staging').status, 1);
    assert.equal(push('refs/heads/feature/clean').status, 0);

    writeFileSync(join(root, 'leak.ts'), `export const key = '${SAMPLES['stripe-live-key']}';\n`);
    run('add', '-A');
    run('commit', '-q', '-m', 'leak');
    const refused = push('refs/heads/feature/leak');
    assert.equal(refused.status, 1);
    assert.match(refused.stderr, /stripe-live-key/);
    assert.doesNotMatch(refused.stderr + refused.stdout, new RegExp(SAMPLES['stripe-live-key']));
  });

  it('a reviewed finding is allowed only for its commit, file and pattern', () => {
    const { root, run } = gitRepo({ 'README.md': 'start\n' });
    writeFileSync(
      join(root, 'sample.test.ts'),
      `const a = '${SAMPLES['npm-token']}';\nconst b = '${SAMPLES['slack-token']}';\n`,
    );
    writeFileSync(join(root, 'other.ts'), `const c = '${SAMPLES['npm-token']}';\n`);
    run('add', '-A');
    run('commit', '-q', '-m', 'samples');
    const commit = execFileSync('git', ['rev-parse', 'HEAD'], {
      cwd: root,
      encoding: 'utf8',
    }).slice(0, 12);
    const reviewed = [
      {
        commit,
        file: 'sample.test.ts',
        ids: ['npm-token'],
        reason: 'synthetic test sample, reviewed',
      },
    ];

    const findings = scanLog(root, ['HEAD~1..HEAD'], reviewed).map(
      (f) => `${f.id} ${f.source.split(' ')[0]}`,
    );
    assert.deepEqual(findings.sort(), ['npm-token other.ts', 'slack-token sample.test.ts']);
  });

  it('the real reviewed list is valid, and the promotion range of the real repository passes', () => {
    const reviewed = loadReviewed(repoRoot);
    assert.ok(reviewed.length > 0);
    // Every reviewed commit exists in this repository.
    for (const entry of reviewed) {
      assert.doesNotThrow(() =>
        execFileSync('git', ['cat-file', '-e', `${entry.commit}^{commit}`], { cwd: repoRoot }),
      );
    }
    assert.throws(() => {
      const { root } = gitRepo({
        'tools/secret-scan/reviewed-findings.json':
          '[{"commit":"abc","file":"x","ids":[],"reason":"x"}]',
      });
      loadReviewed(root);
    });
  });

  it('pre-push mode reads only commits that no remote has, and a clean range passes', () => {
    const { root, run } = gitRepo({ 'a.ts': 'export const a = 1;\n' });
    writeFileSync(join(root, 'b.ts'), 'export const b = 2;\n');
    run('add', '-A');
    run('commit', '-q', '-m', 'clean');
    // With no remote, every commit is unpushed.
    assert.deepEqual(scanLog(root, ['HEAD', '--not', '--remotes']), []);
  });
});
