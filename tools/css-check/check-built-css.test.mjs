import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  checkBuild,
  checkSources,
  firstLayerStatement,
  layerOrderFromPreset,
} from './check-built-css.mjs';

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const ORDER = 'theme, base, primeui, components, utilities';
const temporary = [];

const PRESET = (order = ORDER) => `export const LAYER_ORDER = '${order}';\n`;
const STYLES = (order = ORDER) =>
  `/* comment with !important and @apply */\n@layer ${order};\n@import 'tailwindcss';\n`;

function build({ preset = PRESET(), styles = STYLES(), extra = {} } = {}) {
  const root = mkdtempSync(join(tmpdir(), 'sq-css-'));
  temporary.push(root);
  const files = {
    'apps/web/src/app/core/theme/theme-preset.ts': preset,
    'apps/web/src/styles.css': styles,
    ...extra,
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

describe('ENG-NG-054: cascade layer order', () => {
  it('passes for the real repository sources', () => {
    assert.deepEqual(checkSources(repoRoot), []);
  });

  it('passes a compliant baseline', () => {
    assert.deepEqual(checkSources(build()), []);
  });

  it('skips the single-layer statement that Tailwind prepends', () => {
    const css =
      '@layer properties;@layer theme,base,primeui,components,utilities;@layer theme,base,components,utilities;';
    assert.deepEqual(firstLayerStatement(css), ORDER.split(', '));
  });

  it('reads the first layer statement and ignores comments', () => {
    assert.deepEqual(firstLayerStatement('/* @layer x; */ @layer a,b ;@layer c;'), ['a', 'b']);
    assert.equal(firstLayerStatement('body{}'), undefined);
    assert.deepEqual(layerOrderFromPreset(PRESET()), ORDER.split(', '));
  });

  it('flags a layer order that differs from the theme preset', () => {
    const root = build({ styles: STYLES('theme, base, components, primeui, utilities') });
    assert.ok(checkSources(root).some((p) => p.includes('Layer order differs')));
  });

  it('flags PrimeNG ordered after the utilities', () => {
    const order = 'theme, base, components, utilities, primeui';
    const root = build({ preset: PRESET(order), styles: STYLES(order) });
    assert.ok(checkSources(root).some((p) => p.includes('primeui layer must come after base')));
  });

  it('flags a layer statement that is not first', () => {
    const root = build({ styles: `@import 'tailwindcss';\n@layer ${ORDER};\n` });
    assert.ok(checkSources(root).some((p) => p.includes('must come before every import')));
  });

  it('ENG-NG-052: flags !important in app CSS and templates', () => {
    const css = build({ extra: { 'apps/web/src/app/x.css': '.a { color: red !important; }' } });
    assert.ok(checkSources(css).some((p) => p.includes('!important')));
    const html = build({
      extra: { 'apps/web/src/app/x.html': '<p style="color: red !important"></p>' },
    });
    assert.ok(checkSources(html).some((p) => p.includes('!important')));
  });

  it('ENG-NG-053: flags @apply', () => {
    const root = build({ extra: { 'apps/web/src/app/x.css': '.a { @apply p-4; }' } });
    assert.ok(checkSources(root).some((p) => p.includes('@apply')));
  });
});

describe('ENG-NG-054: built stylesheet', () => {
  it('reports no problems and no size when there is no build, unless one is required', () => {
    const root = build();
    assert.deepEqual(checkBuild(root), { problems: [], size: undefined });
    assert.equal(checkBuild(root, { requireBuild: true }).problems.length, 1);
  });

  it('accepts a build that opens with the expected order and records its size', () => {
    const root = build({
      extra: {
        'apps/web/dist/web/browser/styles-ABC.css': `@layer ${ORDER.replaceAll(', ', ',')};body{}`,
      },
    });
    const result = checkBuild(root);
    assert.deepEqual(result.problems, []);
    assert.equal(result.size?.name, 'styles-ABC.css');
    assert.ok((result.size?.raw ?? 0) > 0 && (result.size?.gzip ?? 0) > 0);
  });

  it('flags a build whose first layer statement is Tailwind’s own order', () => {
    const root = build({
      extra: {
        'apps/web/dist/web/browser/styles-ABC.css': '@layer theme,base,components,utilities;',
      },
    });
    assert.equal(checkBuild(root).problems.length, 1);
  });
});
