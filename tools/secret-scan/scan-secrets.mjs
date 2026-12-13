#!/usr/bin/env node
// Secret scan (ENG-SEC-010, ADR-0039). Dependency-free.
//
// GitHub offers no secret scanning for a private repository owned by a personal account, so this
// check takes its place. It looks for high-confidence credential patterns and for files that must
// never be committed. It runs in CI on every pull request, and in the optional pre-push hook,
// where it stops a secret before it reaches GitHub.
//
// It is narrow on purpose: every pattern has a fixed, recognizable shape, so a finding is almost
// always real. It is not a replacement for care, and a secret that was pushed must be rotated.
//
// Modes:
//   (default)          every tracked file in the working tree
//   --range <a>..<b>   lines added by the commits in a range, including ones a later commit removed
//   --push <sha>       lines added by commits that no remote branch contains yet (the pre-push hook)
//
// A real false positive can be allowed on its line with `secret-scan: allow <reason>`.
//
// Usage: node tools/secret-scan/scan-secrets.mjs [--range a..b | --push sha] [repo-root]

import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

/** Credential patterns with a fixed shape. Each has an id that a finding reports. */
export const PATTERNS = [
  { id: 'aws-access-key-id', pattern: /\b(?:AKIA|ASIA|ABIA|ACCA|A3T[A-Z0-9])[A-Z2-7]{16}\b/ },
  {
    id: 'aws-secret-access-key',
    pattern: /aws_?secret_?access_?key["']?\s*[:=]\s*["']?[A-Za-z0-9/+=]{40}\b/i,
  },
  {
    id: 'private-key',
    pattern: /-----BEGIN (?:RSA |EC |DSA |OPENSSH |PGP |ENCRYPTED )?PRIVATE KEY(?: BLOCK)?-----/,
  },
  {
    id: 'github-token',
    pattern: /\b(?:gh[pousr]_[A-Za-z0-9]{36,}|github_pat_[A-Za-z0-9_]{60,})\b/,
  },
  { id: 'npm-token', pattern: /\bnpm_[A-Za-z0-9]{36}\b/ },
  { id: 'slack-token', pattern: /\bxox[abposr]-[A-Za-z0-9-]{10,}\b/ },
  { id: 'stripe-live-key', pattern: /\b(?:sk|rk)_live_[A-Za-z0-9]{20,}\b/ },
  { id: 'google-api-key', pattern: /\bAIza[0-9A-Za-z_-]{35}\b/ },
  // The PrimeNG key must not be published (ADR-0032). An assignment with a value is a finding.
  {
    id: 'primeng-license-key',
    pattern: /PRIMENG_LICENSE_KEY\s*[=:]\s*["']?[A-Za-z0-9+/=._-]{20,}/,
  },
];

/** Files that must never be tracked, whatever they contain (ENG-SEC-011, ENG-GIT-017). */
export const FORBIDDEN_FILES = [
  {
    id: 'env-file',
    test: (path) => /(^|\/)\.env(\..+)?$/.test(path) && !path.endsWith('.env.example'),
  },
  { id: 'amplify-outputs', test: (path) => /(^|\/)amplify_outputs(\..+)?\.json$/.test(path) },
  { id: 'amplify-folder', test: (path) => /(^|\/)\.amplify\//.test(path) },
  { id: 'runtime-config', test: (path) => /(^|\/)runtime-config\.generated\.ts$/.test(path) },
  { id: 'key-file', test: (path) => /\.(pem|key|p12|pfx)$/.test(path) },
];

const ALLOW = /secret-scan:\s*allow\s+\S/;
const MAX_FILE_BYTES = 2 * 1024 * 1024;

/** Findings in one block of text. `source` names where the text came from. */
export function scanText(text, source) {
  const findings = [];
  text.split(/\r?\n/).forEach((line, index) => {
    if (ALLOW.test(line)) return;
    for (const { id, pattern } of PATTERNS) {
      if (pattern.test(line)) findings.push({ id, source, line: index + 1 });
    }
  });
  return findings;
}

export function scanPaths(paths) {
  const findings = [];
  for (const path of paths) {
    for (const { id, test } of FORBIDDEN_FILES) {
      if (test(path)) findings.push({ id, source: path, line: 0 });
    }
  }
  return findings;
}

const git = (root, args) =>
  execFileSync('git', args, { cwd: root, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });

/** Every tracked file, as it is in the working tree. Binary and large files are skipped. */
export function scanTracked(root) {
  const paths = git(root, ['ls-files', '-z']).split('\0').filter(Boolean);
  const findings = scanPaths(paths);
  for (const path of paths) {
    const full = join(root, path);
    if (!existsSync(full) || statSync(full).size > MAX_FILE_BYTES) continue;
    const buffer = readFileSync(full);
    if (buffer.includes(0)) continue;
    findings.push(...scanText(buffer.toString('utf8'), path));
  }
  return findings;
}

/**
 * Lines added by a set of commits, read from `git log -p`. Every commit is read, so a secret that a
 * later commit removed is still found: it would still be pushed in the history.
 */
/**
 * Findings in history that were reviewed and are not credentials. Each entry allows only the
 * named pattern ids in one file of one commit, and must give a reason. History cannot be changed,
 * so without this a reviewed false positive would fail every later range that includes it.
 */
export function loadReviewed(root) {
  const path = join(root, 'tools', 'secret-scan', 'reviewed-findings.json');
  if (!existsSync(path)) return [];
  const entries = JSON.parse(readFileSync(path, 'utf8'));
  for (const entry of entries) {
    const valid =
      /^[0-9a-f]{12}$/.test(entry.commit ?? '') &&
      typeof entry.file === 'string' &&
      Array.isArray(entry.ids) &&
      entry.ids.length > 0 &&
      typeof entry.reason === 'string' &&
      entry.reason.trim().length >= 20;
    if (!valid) throw new Error(`reviewed-findings.json: invalid entry ${JSON.stringify(entry)}`);
  }
  return entries;
}

export function scanLog(root, revisionArgs, reviewed = loadReviewed(root)) {
  const isReviewed = (commit, file, id) =>
    reviewed.some(
      (entry) => entry.commit === commit && entry.file === file && entry.ids.includes(id),
    );
  const log = git(root, ['log', '-p', '--no-color', '--format=commit %H', ...revisionArgs, '--']);
  const findings = [];
  const paths = new Set();
  let commit = '';
  let file = '';
  for (const raw of log.split('\n')) {
    if (raw.startsWith('commit ')) commit = raw.slice(7, 19);
    else if (raw.startsWith('+++ b/')) {
      file = raw.slice(6);
      paths.add(file);
    } else if (raw.startsWith('+') && !raw.startsWith('+++')) {
      for (const finding of scanText(raw.slice(1), `${file} (commit ${commit})`)) {
        if (!isReviewed(commit, file, finding.id)) findings.push({ ...finding, line: 0 });
      }
    }
  }
  return [...scanPaths([...paths]), ...findings];
}

function parseArgs(argv) {
  const options = { mode: 'tracked', value: '', root: undefined };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === '--range' || arg === '--push') {
      options.mode = arg.slice(2);
      options.value = argv[index + 1] ?? '';
      index += 1;
    } else if (!arg.startsWith('--')) {
      options.root = arg;
    }
  }
  return options;
}

function main() {
  const options = parseArgs(process.argv.slice(2));
  const root = resolve(options.root ?? join(dirname(fileURLToPath(import.meta.url)), '..', '..'));
  let findings;
  if (options.mode === 'range') findings = scanLog(root, [options.value]);
  else if (options.mode === 'push') findings = scanLog(root, [options.value, '--not', '--remotes']);
  else findings = scanTracked(root);

  if (findings.length === 0) {
    console.log(`Secret scan passed (${options.mode}).`);
    return;
  }
  for (const { id, source, line } of findings) {
    console.error(`ERROR  ${id}: ${source}${line > 0 ? `:${String(line)}` : ''}`);
  }
  console.error(
    `\nSecret scan failed: ${String(findings.length)} finding(s). Values are not printed. ` +
      'Remove the secret, rotate it if it was ever pushed, and keep secrets in Amplify secret() or a gitignored .env.local.',
  );
  process.exitCode = 1;
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main();
}
