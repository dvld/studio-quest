import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  checkAll,
  checkData,
  checkFunctions,
  checkIgnored,
  checkPasswordPolicy,
  checkSecrets,
  checkTemplateNotWired,
  functionCalls,
} from './check-amplify.mjs';

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const temporary = [];

const GOOD_FUNCTION = `import { defineFunction } from '@aws-amplify/backend';
export const f = defineFunction({
  runtime: 24,
  memoryMB: 256,
  timeoutSeconds: 10,
  logging: { format: 'json', retention: '1 month' },
});
`;
const GOOD_DATA = `const schema = a.schema({
  Thing: a.model({ label: a.string() }).authorization((allow) => [allow.owner()]),
});
export const data = defineData({ schema, authorizationModes: { defaultAuthorizationMode: 'userPool' } });
`;
const GOOD_BACKEND = `import { defineBackend } from '@aws-amplify/backend';
import { auth } from './auth/resource';
const backend = defineBackend({ auth });
backend.auth.resources.cfnResources.cfnUserPool.policies = { passwordPolicy: { minimumLength: 12 } };
`;

function repo(files = {}) {
  const root = mkdtempSync(join(tmpdir(), 'sq-amplify-'));
  temporary.push(root);
  const all = {
    'amplify/backend.ts': GOOD_BACKEND,
    'amplify/data/resource.ts': GOOD_DATA,
    'amplify/functions/_template/resource.ts': GOOD_FUNCTION,
    ...files,
  };
  for (const [path, content] of Object.entries(all)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), content);
  }
  return root;
}

after(() => {
  for (const dir of temporary) rmSync(dir, { recursive: true, force: true });
});

describe('Amplify backend definition checks', () => {
  it('pass for the real repository', () => {
    assert.deepEqual(checkAll(repoRoot), []);
  });

  it('pass a compliant baseline', () => {
    const root = repo();
    assert.deepEqual(
      [
        ...checkFunctions(root),
        ...checkTemplateNotWired(root),
        ...checkData(root),
        ...checkPasswordPolicy(root),
        ...checkSecrets(root),
      ],
      [],
    );
  });

  it('extracts each defineFunction call, including nested braces', () => {
    const calls = functionCalls(
      `${GOOD_FUNCTION}\nexport const g = defineFunction({ runtime: 22 });\n`,
    );
    assert.equal(calls.length, 2);
    assert.match(calls[0].text, /retention: '1 month'/);
    assert.match(calls[1].text, /runtime: 22/);
  });

  it('ENG-BE-040: flags a function without runtime 24', () => {
    for (const replacement of ['runtime: 22,', '']) {
      const root = repo({
        'amplify/functions/x/resource.ts': GOOD_FUNCTION.replace('runtime: 24,', replacement),
      });
      assert.ok(
        checkFunctions(root).some((problem) => problem.includes('runtime: 24')),
        replacement || 'missing',
      );
    }
  });

  it('ENG-BE-042: flags missing memory, timeout and retention, and infinite retention', () => {
    const cases = [
      [GOOD_FUNCTION.replace('memoryMB: 256,', ''), 'memoryMB'],
      [GOOD_FUNCTION.replace('timeoutSeconds: 10,', ''), 'timeoutSeconds'],
      [GOOD_FUNCTION.replace(", retention: '1 month'", ''), 'logging.retention'],
      [GOOD_FUNCTION.replace("'1 month'", "'infinite'"), 'must not be infinite'],
    ];
    for (const [source, expected] of cases) {
      const root = repo({ 'amplify/functions/x/resource.ts': source });
      assert.ok(
        checkFunctions(root).some((problem) => problem.includes(expected)),
        expected,
      );
    }
  });

  it('R-03: flags the template wired into backend.ts before gate G3', () => {
    const root = repo({
      'amplify/backend.ts': `${GOOD_BACKEND}import { f } from './functions/_template/resource';\nvoid f;\n`,
    });
    assert.equal(checkTemplateNotWired(root).length, 1);
  });

  it('EP-AUTH: flags a model without authorization, and public, guest or every-user rules', () => {
    const noRule = repo({
      'amplify/data/resource.ts': GOOD_DATA.replace(
        '.authorization((allow) => [allow.owner()])',
        '',
      ),
    });
    assert.ok(checkData(noRule).some((problem) => problem.includes('every model needs')));
    for (const rule of ['allow.publicApiKey()', 'allow.guest()', 'allow.authenticated()']) {
      const root = repo({ 'amplify/data/resource.ts': GOOD_DATA.replace('allow.owner()', rule) });
      assert.ok(
        checkData(root).some((problem) => problem.includes('not default-deny')),
        rule,
      );
    }
  });

  it('EP-AUTH: flags a default authorization mode other than the user pool', () => {
    for (const mode of ['apiKey', 'iam', 'identityPool']) {
      const root = repo({
        'amplify/data/resource.ts': GOOD_DATA.replace("'userPool'", `'${mode}'`),
      });
      assert.ok(checkData(root).length > 0, mode);
    }
  });

  it('ADR-0019: flags a missing or short minimum password length', () => {
    assert.equal(
      checkPasswordPolicy(
        repo({
          'amplify/backend.ts': GOOD_BACKEND.replace('minimumLength: 12', 'minimumLength: 8'),
        }),
      ).length,
      1,
    );
    assert.equal(
      checkPasswordPolicy(
        repo({ 'amplify/backend.ts': GOOD_BACKEND.replace('minimumLength: 12', 'other: 1') }),
      ).length,
      1,
    );
  });

  it('ENG-BE-050: flags credential-like literals and process.env in definitions', () => {
    // Built at run time, so the repository never contains a credential-shaped literal and the
    // secret scan needs no exception for this file.
    const literals = [
      `'${'AK' + 'IA'}${'ABCDEFGHIJKLMNOP'}'`,
      `'${'sk_' + 'live_'}abcdefghijklmnop'`,
      `'${'-----BEGIN RSA ' + 'PRIVATE KEY-----'}'`,
    ];
    for (const literal of literals) {
      const root = repo({ 'amplify/auth/resource.ts': `export const key = ${literal};\n` });
      assert.equal(checkSecrets(root).length, 1, literal);
    }
    const env = repo({ 'amplify/auth/resource.ts': 'export const key = process.env.KEY;\n' });
    assert.equal(checkSecrets(env).length, 1);
  });

  it('ENG-SEC-011: reports generated output and env files that git would commit', () => {
    const root = repo();
    execFileSync('git', ['init', '-q'], { cwd: root });
    assert.equal(checkIgnored(root).length, 6);
    writeFileSync(join(root, '.gitignore'), 'amplify_outputs.json\n.amplify/\n.env\n.env.*\n');
    assert.deepEqual(checkIgnored(root), []);
  });
});
