import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import { checkBuild, checkSources } from './check-pwa-config.mjs';

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const temporary = [];

const GOOD_CONFIG = {
  index: '/index.html',
  assetGroups: [{ name: 'app-shell', resources: { files: ['/index.html', '/*.js'] } }],
};
const GOOD_MANIFEST = {
  name: 'App',
  short_name: 'App',
  start_url: '/',
  display: 'standalone',
  background_color: '#000000',
  theme_color: '#000000',
  icons: [
    { src: 'icons/a.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
    { src: 'icons/b.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
    { src: 'icons/c.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
  ],
};

function build({ config = GOOD_CONFIG, manifest = GOOD_MANIFEST, built, skipIcons = false } = {}) {
  const root = mkdtempSync(join(tmpdir(), 'sq-pwa-'));
  temporary.push(root);
  const files = {
    'apps/web/ngsw-config.json': JSON.stringify(config),
    'apps/web/public/manifest.webmanifest': JSON.stringify(manifest),
    ...(skipIcons
      ? {}
      : {
          'apps/web/public/icons/a.png': 'x',
          'apps/web/public/icons/b.png': 'x',
          'apps/web/public/icons/c.png': 'x',
        }),
    ...(built === undefined
      ? {}
      : { 'apps/web/dist/web/browser/ngsw.json': JSON.stringify(built) }),
  };
  for (const [path, content] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), content);
  }
  return root;
}

after(() => {
  for (const dir of temporary) rmSync(dir, { recursive: true, force: true });
});

describe('ENG-NG-063: PWA configuration', () => {
  it('passes for the real repository sources', () => {
    assert.deepEqual(checkSources(repoRoot), []);
  });

  it('passes a compliant baseline', () => {
    assert.deepEqual(checkSources(build()), []);
  });

  it('flags dataGroups, which would cache API responses', () => {
    const root = build({
      config: { ...GOOD_CONFIG, dataGroups: [{ name: 'api', urls: ['/api/**'] }] },
    });
    assert.ok(checkSources(root).some((problem) => problem.includes('dataGroups')));
  });

  it('flags external URLs and relative paths in asset groups', () => {
    const external = build({
      config: {
        assetGroups: [{ name: 'cdn', resources: { urls: ['https://cdn.example.com/x.js'] } }],
      },
    });
    assert.ok(checkSources(external).some((problem) => problem.includes('external URL')));
    const relative = build({
      config: { assetGroups: [{ name: 'g', resources: { files: ['index.html'] } }] },
    });
    assert.ok(checkSources(relative).some((problem) => problem.includes('must start with /')));
  });

  it('flags a manifest without required fields, icons or maskable icon', () => {
    const noName = build({ manifest: { ...GOOD_MANIFEST, name: '' } });
    assert.ok(checkSources(noName).some((problem) => problem.includes('"name" is missing')));
    const browserTab = build({ manifest: { ...GOOD_MANIFEST, display: 'browser' } });
    assert.ok(checkSources(browserTab).some((problem) => problem.includes('not installable')));
    const noIcons = build({ manifest: { ...GOOD_MANIFEST, icons: [] } });
    const problems = checkSources(noIcons);
    assert.ok(problems.some((problem) => problem.includes('192x192')));
    assert.ok(problems.some((problem) => problem.includes('512x512')));
    assert.ok(problems.some((problem) => problem.includes('maskable')));
  });

  it('flags icon files that do not exist', () => {
    assert.ok(
      checkSources(build({ skipIcons: true })).some((problem) =>
        problem.includes('does not exist'),
      ),
    );
  });

  it('checks the built ngsw.json when there is one', () => {
    const good = build({
      built: { assetGroups: [{ urls: ['/index.html', '/main.js'] }], dataGroups: [] },
    });
    assert.deepEqual(checkBuild(good), []);
    const data = build({
      built: { assetGroups: [{ urls: ['/a.js'] }], dataGroups: [{ name: 'x' }] },
    });
    assert.ok(checkBuild(data).some((problem) => problem.includes('dataGroups')));
    const external = build({ built: { assetGroups: [{ urls: ['https://x.example/a.js'] }] } });
    assert.ok(checkBuild(external).some((problem) => problem.includes('same-origin')));
  });

  it('needs a build only when asked', () => {
    const root = build();
    assert.deepEqual(checkBuild(root), []);
    assert.equal(checkBuild(root, { requireBuild: true }).length, 1);
  });
});
