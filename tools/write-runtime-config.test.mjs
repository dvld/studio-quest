import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, describe, it } from 'node:test';

import {
  isValidKey,
  parseEnvFile,
  renderRuntimeConfig,
  resolveLicenseKey,
  writeRuntimeConfig,
} from './write-runtime-config.mjs';

const temporary = [];

function repo(envLocal) {
  const root = mkdtempSync(join(tmpdir(), 'sq-config-'));
  temporary.push(root);
  mkdirSync(join(root, 'apps', 'web'), { recursive: true });
  if (envLocal !== undefined) writeFileSync(join(root, 'apps', 'web', '.env.local'), envLocal);
  return root;
}

const generated = (root) =>
  readFileSync(
    join(root, 'apps', 'web', 'src', 'app', 'core', 'config', 'runtime-config.generated.ts'),
    'utf8',
  );

after(() => {
  for (const dir of temporary) rmSync(dir, { recursive: true, force: true });
});

describe('ENG-SEC-034: runtime configuration for the PrimeNG license key', () => {
  it('parses env files with comments, quotes and export prefixes', () => {
    const values = parseEnvFile('# comment\n\nA=1\nexport B="two"\nC=\'three\'\nbad line\n');
    assert.deepEqual(values, { A: '1', B: 'two', C: 'three' });
  });

  it('prefers the environment variable over the local file', () => {
    const result = resolveLicenseKey({
      env: { PRIMENG_LICENSE_KEY: 'from-env' },
      envLocalText: 'PRIMENG_LICENSE_KEY=from-file',
    });
    assert.deepEqual(result, { key: 'from-env', source: 'environment' });
  });

  it('falls back to the local file, then to no key', () => {
    assert.deepEqual(resolveLicenseKey({ env: {}, envLocalText: 'PRIMENG_LICENSE_KEY=abc' }), {
      key: 'abc',
      source: '.env.local',
    });
    assert.deepEqual(resolveLicenseKey({ env: {}, envLocalText: '' }), { key: '', source: 'none' });
  });

  it('writes an empty key when none is set', () => {
    const root = repo();
    const result = writeRuntimeConfig({ root, env: {} });
    assert.equal(result.hasKey, false);
    assert.match(generated(root), /primeLicenseKey: ""/);
  });

  it('writes the key from .env.local without returning or printing it', () => {
    const root = repo('PRIMENG_LICENSE_KEY=abc.DEF-123\n');
    const result = writeRuntimeConfig({ root, env: {} });
    assert.equal(result.hasKey, true);
    assert.equal(result.length, 11);
    assert.ok(!JSON.stringify(result).includes('abc.DEF-123'));
    assert.match(generated(root), /primeLicenseKey: "abc.DEF-123"/);
  });

  it('escapes the value so it cannot break out of the string', () => {
    assert.equal(isValidKey('a"b'), true);
    assert.match(renderRuntimeConfig('a"b'), /primeLicenseKey: "a\\"b"/);
  });

  it('rejects keys with spaces or control characters', () => {
    for (const key of ['a b', 'a\tb', 'a\u0000b', 'é']) assert.equal(isValidKey(key), false, key);
    const root = repo();
    assert.throws(() => writeRuntimeConfig({ root, env: { PRIMENG_LICENSE_KEY: 'two words' } }));
  });

  it('is idempotent: a second run leaves the file unchanged', () => {
    const root = repo('PRIMENG_LICENSE_KEY=k1\n');
    writeRuntimeConfig({ root, env: {} });
    const first = generated(root);
    writeRuntimeConfig({ root, env: {} });
    assert.equal(generated(root), first);
  });
});
