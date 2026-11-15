#!/usr/bin/env node
// Checks the Amplify Hosting drafts (gate G2, risks R-02 and R-05). Dependency-free.
//
// amplify.yml
//   - frontend only: no backend section, no ampx or amplify CLI command
//   - the monorepo app root is apps/web, built from the repository root
//   - Node comes from .nvmrc through nvm, and the version is printed (R-02 evidence)
//   - install with npm ci, never npm install
//   - the artifacts folder is the product build output
// customHttp.yml
//   - equals the file generated from tools/hosting/security-headers.mjs, so the deployed headers
//     equal the ones the end-to-end suite tests
//   - uses the same app root as amplify.yml
//
// Usage: node tools/hosting/check-hosting.mjs [repo-root]

import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { APP_ROOT, renderCustomHttp } from './write-custom-http.mjs';

export const ARTIFACTS = 'apps/web/dist/web/browser';

/** Lines without comments, for matching. */
const code = (text) =>
  text
    .split(/\r?\n/)
    .map((line) => line.replace(/(^|\s)#.*$/, '').trimEnd())
    .filter((line) => line.trim() !== '');

export function checkBuildSpec(text) {
  const problems = [];
  const lines = code(text);
  const joined = lines.join('\n');
  const commands = lines
    .map((line) => line.trim())
    .filter((line) => line.startsWith('- '))
    .map((line) => line.slice(2));

  if (!/^version:\s*1$/m.test(joined)) problems.push('amplify.yml: set `version: 1`.');
  if (!/^applications:$/m.test(joined))
    problems.push('amplify.yml: use the monorepo format with an applications list.');
  if (!new RegExp(`^\\s*-\\s*appRoot:\\s*${APP_ROOT}$`, 'm').test(joined))
    problems.push(`amplify.yml: appRoot must be ${APP_ROOT}.`);
  if (/^\s+backend:/m.test(joined))
    problems.push(
      'amplify.yml: has a backend section. The first hosting app is frontend only (gate G2).',
    );
  if (
    commands.some((command) =>
      /\b(ampx|amplify)\s+(pipeline-deploy|sandbox|push|publish)\b/.test(command),
    )
  ) {
    problems.push('amplify.yml: runs a backend deployment command.');
  }
  if (!/^\s+buildPath:\s*\/$/m.test(joined))
    problems.push(
      'amplify.yml: buildPath must be / so workspaces install from the repository root.',
    );

  const nvmInstall = commands.indexOf('nvm install');
  const nodeVersion = commands.indexOf('node --version');
  const install = commands.findIndex((command) => /^npm ci\b/.test(command));
  if (nvmInstall === -1 || !commands.includes('nvm use'))
    problems.push(
      'amplify.yml: install and use the .nvmrc version with `nvm install` and `nvm use`.',
    );
  if (nodeVersion === -1)
    problems.push('amplify.yml: print `node --version`, the evidence for R-02.');
  if (install === -1) problems.push('amplify.yml: install with `npm ci`.');
  if (nvmInstall !== -1 && install !== -1 && nvmInstall > install)
    problems.push('amplify.yml: select Node before npm ci.');
  if (commands.some((command) => /^npm (install|i)\b/.test(command)))
    problems.push('amplify.yml: use npm ci, not npm install.');
  if (!commands.includes('npm run build'))
    problems.push('amplify.yml: build with `npm run build`.');
  if (!new RegExp(`^\\s+baseDirectory:\\s*${ARTIFACTS}$`, 'm').test(joined))
    problems.push(`amplify.yml: baseDirectory must be ${ARTIFACTS}.`);
  return problems;
}

export function checkHosting(root) {
  const problems = [];
  const buildSpec = join(root, 'amplify.yml');
  const headers = join(root, 'customHttp.yml');
  if (!existsSync(buildSpec)) problems.push('amplify.yml does not exist.');
  else problems.push(...checkBuildSpec(readFileSync(buildSpec, 'utf8')));
  if (!existsSync(headers))
    problems.push('customHttp.yml does not exist. Run node tools/hosting/write-custom-http.mjs.');
  else if (readFileSync(headers, 'utf8') !== renderCustomHttp()) {
    problems.push(
      'customHttp.yml differs from tools/hosting/security-headers.mjs. Run node tools/hosting/write-custom-http.mjs.',
    );
  }
  return problems;
}

function main() {
  const root = resolve(
    process.argv[2] ?? join(dirname(fileURLToPath(import.meta.url)), '..', '..'),
  );
  const problems = checkHosting(root);
  if (problems.length === 0) {
    console.log('Hosting drafts check passed.');
    return;
  }
  for (const problem of problems) console.error(`ERROR  ${problem}`);
  console.error(`\nHosting drafts check failed: ${String(problems.length)} problem(s).`);
  process.exitCode = 1;
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main();
}
