#!/usr/bin/env node
// Checks the progressive web app configuration (ADR-0026, ENG-NG-063). Dependency-free.
//
// Source checks:
//   - ngsw-config.json defines no dataGroups, so no API response or user data is ever cached
//   - asset groups list static files by path or glob, never an external URL
//   - the manifest has the fields and icons an installable app needs, and the icon files exist
// Build check, when apps/web/dist exists:
//   - the generated ngsw.json has no data groups and only same-origin asset paths
//
// Usage: node tools/pwa-check/check-pwa-config.mjs [repo-root] [--require-build]

import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const WEB = 'apps/web';
const NGSW_CONFIG = `${WEB}/ngsw-config.json`;
const MANIFEST = `${WEB}/public/manifest.webmanifest`;
const BUILT_NGSW = `${WEB}/dist/web/browser/ngsw.json`;

function readJson(root, rel, problems) {
  const path = join(root, rel);
  if (!existsSync(path)) {
    problems.push(`${rel} does not exist.`);
    return undefined;
  }
  try {
    return JSON.parse(readFileSync(path, 'utf8'));
  } catch {
    problems.push(`${rel} is not valid JSON.`);
    return undefined;
  }
}

const isExternal = (value) => /^([a-z][a-z0-9+.-]*:)?\/\//i.test(value);

export function checkSources(root) {
  const problems = [];

  const config = readJson(root, NGSW_CONFIG, problems);
  if (config !== undefined) {
    if ((config.dataGroups ?? []).length > 0) {
      problems.push(
        `${NGSW_CONFIG}: dataGroups would cache API responses or user data (ENG-NG-063).`,
      );
    }
    for (const group of config.assetGroups ?? []) {
      const entries = [...(group.resources?.files ?? []), ...(group.resources?.urls ?? [])];
      for (const entry of entries) {
        if (isExternal(entry))
          problems.push(
            `${NGSW_CONFIG}: asset group "${group.name}" lists an external URL (${entry}).`,
          );
        else if (!entry.startsWith('/'))
          problems.push(`${NGSW_CONFIG}: "${entry}" in "${group.name}" must start with /.`);
      }
    }
    if ((config.assetGroups ?? []).length === 0) problems.push(`${NGSW_CONFIG}: no asset groups.`);
  }

  const manifest = readJson(root, MANIFEST, problems);
  if (manifest !== undefined) {
    for (const field of [
      'name',
      'short_name',
      'start_url',
      'display',
      'background_color',
      'theme_color',
    ]) {
      if (typeof manifest[field] !== 'string' || manifest[field] === '') {
        problems.push(`${MANIFEST}: "${field}" is missing.`);
      }
    }
    if (
      manifest.display !== undefined &&
      !['standalone', 'fullscreen', 'minimal-ui'].includes(manifest.display)
    ) {
      problems.push(`${MANIFEST}: display "${String(manifest.display)}" is not installable.`);
    }
    const icons = Array.isArray(manifest.icons) ? manifest.icons : [];
    for (const size of ['192x192', '512x512']) {
      if (!icons.some((icon) => icon.sizes === size && icon.type === 'image/png')) {
        problems.push(`${MANIFEST}: no ${size} PNG icon.`);
      }
    }
    if (!icons.some((icon) => icon.purpose === 'maskable'))
      problems.push(`${MANIFEST}: no maskable icon.`);
    for (const icon of icons) {
      if (!existsSync(join(root, WEB, 'public', icon.src ?? ''))) {
        problems.push(`${MANIFEST}: icon file ${String(icon.src)} does not exist.`);
      }
    }
  }
  return problems;
}

export function checkBuild(root, { requireBuild = false } = {}) {
  const problems = [];
  if (!existsSync(join(root, BUILT_NGSW))) {
    if (requireBuild) problems.push(`No built ${BUILT_NGSW}. Run npm run build first.`);
    return problems;
  }
  const built = readJson(root, BUILT_NGSW, problems);
  if (built === undefined) return problems;
  if ((built.dataGroups ?? []).length > 0) problems.push(`${BUILT_NGSW}: contains dataGroups.`);
  const urls = (built.assetGroups ?? []).flatMap((group) => group.urls ?? []);
  if (urls.length === 0) problems.push(`${BUILT_NGSW}: no cached files.`);
  for (const url of urls) {
    if (isExternal(url) || !url.startsWith('/'))
      problems.push(`${BUILT_NGSW}: "${url}" is not a same-origin path.`);
  }
  return problems;
}

function main() {
  const args = process.argv.slice(2);
  const requireBuild = args.includes('--require-build');
  const rootArg = args.find((arg) => !arg.startsWith('--'));
  const root = resolve(rootArg ?? join(dirname(fileURLToPath(import.meta.url)), '..', '..'));
  const problems = [...checkSources(root), ...checkBuild(root, { requireBuild })];
  if (problems.length === 0) {
    console.log('PWA config check passed.');
    return;
  }
  for (const problem of problems) console.error(`ERROR  ${problem}`);
  console.error(`\nPWA config check failed: ${problems.length} problem(s).`);
  process.exitCode = 1;
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main();
}
