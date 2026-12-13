import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import { checkBuildSpec, checkHosting } from './check-hosting.mjs';
import { CSP_PROFILES, DEPLOY_PROFILE, SECURITY_HEADERS, headersFor } from './security-headers.mjs';
import { renderCustomHttp } from './write-custom-http.mjs';

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const SPEC = readFileSync(join(repoRoot, 'amplify.yml'), 'utf8');
const temporary = [];

after(() => {
  for (const dir of temporary) rmSync(dir, { recursive: true, force: true });
});

describe('ENG-SEC-033: hosting drafts', () => {
  it('pass for the real repository', () => {
    assert.deepEqual(checkHosting(repoRoot), []);
  });

  it('R-02: flag a build spec without the .nvmrc Node or the printed version', () => {
    assert.ok(
      checkBuildSpec(SPEC.replace('- nvm install\n', '')).some((p) => p.includes('nvm install')),
    );
    assert.ok(
      checkBuildSpec(SPEC.replace('- node --version\n', '')).some((p) =>
        p.includes('node --version'),
      ),
    );
  });

  it('G2: flag a backend section or a backend deployment command', () => {
    const backend = SPEC.replace(
      '    frontend:',
      '    backend:\n      phases:\n        build:\n          commands:\n            - echo hi\n    frontend:',
    );
    assert.ok(checkBuildSpec(backend).some((p) => p.includes('backend section')));
    const deploy = SPEC.replace(
      '- npm run build\n',
      '- npm run build\n            - npx ampx pipeline-deploy --branch $AWS_BRANCH\n',
    );
    assert.ok(checkBuildSpec(deploy).some((p) => p.includes('deployment command')));
  });

  it('flag npm install, a wrong app root, build path or artifacts folder', () => {
    assert.ok(
      checkBuildSpec(SPEC.replace('- npm ci --cache .npm --prefer-offline', '- npm install')).some(
        (p) => p.includes('npm ci'),
      ),
    );
    assert.ok(
      checkBuildSpec(SPEC.replace('appRoot: apps/web', 'appRoot: apps/other')).some((p) =>
        p.includes('appRoot'),
      ),
    );
    assert.ok(
      checkBuildSpec(SPEC.replace('buildPath: /', 'buildPath: apps/web')).some((p) =>
        p.includes('buildPath'),
      ),
    );
    assert.ok(
      checkBuildSpec(
        SPEC.replace('baseDirectory: apps/web/dist/web/browser', 'baseDirectory: dist'),
      ).some((p) => p.includes('baseDirectory')),
    );
  });

  it('ignores commands that only appear in comments', () => {
    assert.ok(
      checkBuildSpec(
        SPEC.replace('            - nvm install\n', '            # - nvm install\n'),
      ).some((p) => p.includes('nvm install')),
    );
  });

  it('flags a customHttp.yml that was edited by hand', () => {
    const root = mkdtempSync(join(tmpdir(), 'sq-hosting-'));
    temporary.push(root);
    writeFileSync(join(root, 'amplify.yml'), SPEC);
    writeFileSync(join(root, 'customHttp.yml'), renderCustomHttp().replace('DENY', 'SAMEORIGIN'));
    assert.deepEqual(checkHosting(root), [
      'customHttp.yml differs from tools/hosting/security-headers.mjs. Run node tools/hosting/write-custom-http.mjs.',
    ]);
  });

  it('ADR-0037: the deployment uses the accepted profile, which allows no inline script', () => {
    assert.equal(DEPLOY_PROFILE, 'P3');
    const policy = CSP_PROFILES[DEPLOY_PROFILE];
    assert.match(policy, /script-src 'self'(;|$)/);
    assert.doesNotMatch(policy, /script-src[^;]*unsafe/);
    assert.match(policy, /frame-ancestors 'none'/);
    assert.match(policy, /object-src 'none'/);
  });

  it('every header of ENG-SEC-033 is set, and the generated file carries each one', () => {
    for (const key of [
      'Strict-Transport-Security',
      'X-Content-Type-Options',
      'Referrer-Policy',
      'Permissions-Policy',
    ]) {
      assert.ok(key in SECURITY_HEADERS, key);
    }
    const file = renderCustomHttp();
    for (const [key, value] of Object.entries(headersFor(DEPLOY_PROFILE))) {
      assert.ok(file.includes(`key: "${key}"`), key);
      assert.ok(file.includes(`value: "${value}"`), key);
    }
    assert.throws(() => headersFor('P9'));
  });
});
