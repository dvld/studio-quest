#!/usr/bin/env node
// Checks the stylesheet setup of the web app (ENG-NG-052, ENG-NG-053, ENG-NG-054). Dependency-free.
//
// Source checks, no build needed:
//   - styles.css opens with one @layer order statement
//   - that statement equals LAYER_ORDER in core/theme/theme-preset.ts
//   - PrimeNG's layer comes after the Tailwind base and before the utilities layer
//   - app CSS and templates contain no !important and no @apply
//
// Build checks, when apps/web/dist exists (run `npm run build` first):
//   - the first @layer statement in the emitted stylesheet is that same order
//   - prints the stylesheet size, raw and gzip, for the record
//
// Usage: node tools/css-check/check-built-css.mjs [repo-root] [--require-build]

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { gzipSync } from 'node:zlib';

const THEME_PRESET = 'apps/web/src/app/core/theme/theme-preset.ts';
const STYLES = 'apps/web/src/styles.css';
const BUILD_DIR = 'apps/web/dist/web/browser';

const normalizeOrder = (text) =>
  text
    .split(',')
    .map((name) => name.trim())
    .filter(Boolean);

function stripCssComments(css) {
  return css.replace(/\/\*[\s\S]*?\*\//g, '');
}

/**
 * The first `@layer a, b, c;` order statement in a stylesheet, as an array of layer names.
 * A statement that names a single layer is skipped: Tailwind CSS 4 prepends `@layer properties;`
 * to its output for its `@property` fallbacks. That layer sorts below everything that follows,
 * so it does not change the relative order of the layers that matter here.
 */
export function firstLayerStatement(css) {
  for (const match of stripCssComments(css).matchAll(/@layer\s+([^{};]+);/g)) {
    const names = normalizeOrder(match[1] ?? '');
    if (names.length > 1) return names;
  }
  return undefined;
}

export function layerOrderFromPreset(typescript) {
  const match = /export const LAYER_ORDER\s*=\s*'([^']+)'/.exec(typescript);
  return match?.[1] === undefined ? undefined : normalizeOrder(match[1]);
}

function sourceFiles(dir, extensions, found = []) {
  if (!existsSync(dir)) return found;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) sourceFiles(path, extensions, found);
    else if (extensions.some((extension) => entry.name.endsWith(extension))) found.push(path);
  }
  return found;
}

export function checkSources(root) {
  const problems = [];
  const stylesPath = join(root, STYLES);
  const presetPath = join(root, THEME_PRESET);
  if (!existsSync(stylesPath)) return [`${STYLES} does not exist.`];
  if (!existsSync(presetPath)) return [`${THEME_PRESET} does not exist.`];

  const css = readFileSync(stylesPath, 'utf8');
  const fromCss = firstLayerStatement(css);
  const fromPreset = layerOrderFromPreset(readFileSync(presetPath, 'utf8'));
  const stripped = stripCssComments(css).trimStart();

  if (fromCss === undefined) problems.push(`${STYLES} has no @layer order statement.`);
  if (fromPreset === undefined) problems.push(`${THEME_PRESET} has no LAYER_ORDER constant.`);
  if (fromCss !== undefined && !stripped.startsWith('@layer')) {
    problems.push(`${STYLES}: the @layer order statement must come before every import and rule.`);
  }
  if (fromCss !== undefined && fromPreset !== undefined && fromCss.join() !== fromPreset.join()) {
    problems.push(
      `Layer order differs: ${STYLES} has "${fromCss.join(', ')}", LAYER_ORDER has "${fromPreset.join(', ')}".`,
    );
  }
  if (fromCss !== undefined) {
    const base = fromCss.indexOf('base');
    const prime = fromCss.indexOf('primeui');
    const utilities = fromCss.indexOf('utilities');
    if (base === -1 || prime === -1 || utilities === -1 || !(base < prime && prime < utilities)) {
      problems.push(
        'The primeui layer must come after base and before utilities, so utilities override PrimeNG.',
      );
    }
    if (utilities !== fromCss.length - 1) problems.push('The utilities layer must be last.');
  }

  const appDir = join(root, 'apps', 'web', 'src');
  for (const file of sourceFiles(appDir, ['.css', '.html'])) {
    const text = file.endsWith('.css')
      ? stripCssComments(readFileSync(file, 'utf8'))
      : readFileSync(file, 'utf8').replace(/<!--[\s\S]*?-->/g, '');
    const rel = relative(root, file);
    if (/!\s*important/i.test(text))
      problems.push(`${rel}: !important is not allowed (ENG-NG-052).`);
    if (/@apply\b/.test(text)) problems.push(`${rel}: @apply is not allowed (ENG-NG-053).`);
  }
  return problems;
}

export function checkBuild(root, { requireBuild = false } = {}) {
  const problems = [];
  const buildDir = join(root, BUILD_DIR);
  const sheets = existsSync(buildDir)
    ? readdirSync(buildDir).filter((f) => /^styles.*\.css$/.test(f))
    : [];
  if (sheets.length === 0) {
    if (requireBuild)
      problems.push(`No built stylesheet in ${BUILD_DIR}. Run npm run build first.`);
    return { problems, size: undefined };
  }
  const css = readFileSync(join(buildDir, sheets[0] ?? ''));
  const order = firstLayerStatement(css.toString('utf8'));
  const expected = layerOrderFromPreset(readFileSync(join(root, THEME_PRESET), 'utf8'));
  if (order === undefined || expected === undefined || order.join() !== expected.join()) {
    problems.push(
      `Built stylesheet opens with layer order "${order?.join(', ') ?? 'none'}", expected "${expected?.join(', ') ?? 'unknown'}".`,
    );
  }
  return { problems, size: { name: sheets[0], raw: css.length, gzip: gzipSync(css).length } };
}

function main() {
  const args = process.argv.slice(2);
  const requireBuild = args.includes('--require-build');
  const rootArg = args.find((arg) => !arg.startsWith('--'));
  const root = resolve(rootArg ?? join(dirname(fileURLToPath(import.meta.url)), '..', '..'));

  const problems = checkSources(root);
  const build = checkBuild(root, { requireBuild });
  problems.push(...build.problems);

  if (build.size !== undefined) {
    console.log(
      `Built stylesheet ${build.size.name}: ${build.size.raw} B raw, ${build.size.gzip} B gzip.`,
    );
  } else {
    console.log('No production build found: source checks only.');
  }
  if (problems.length === 0) {
    console.log('CSS check passed.');
    return;
  }
  for (const problem of problems) console.error(`ERROR  ${problem}`);
  console.error(`\nCSS check failed: ${problems.length} problem(s).`);
  process.exitCode = 1;
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main();
}
