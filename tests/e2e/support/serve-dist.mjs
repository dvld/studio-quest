#!/usr/bin/env node
// Serves the production build of the web app for the end-to-end tests. Dependency-free.
//
// - Static files from apps/web/dist/web/browser, with single-page-app fallback to index.html
//   for addresses without a file extension.
// - The service worker script and its manifest are never cached by the browser HTTP cache, as a
//   real host would do, so updates are seen.
// - Only GET and HEAD are served, and a request can never leave the build folder.
//
// Usage: node tests/e2e/support/serve-dist.mjs   (port from E2E_PORT, default 4300)

import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { dirname, extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

import { CSP_PROFILES } from './csp-profiles.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
// E2E_DIST selects the build: web/browser (the product) or validation/browser (the compatibility
// validation build). E2E_CSP selects a content security policy profile (csp-profiles.mjs).
const distDir = join(
  root,
  'apps',
  'web',
  'dist',
  ...(process.env.E2E_DIST ?? 'web/browser').split('/'),
);
const port = Number(process.env.E2E_PORT ?? 4300);
const profile = process.env.E2E_CSP ?? 'P0';
if (!(profile in CSP_PROFILES)) {
  console.error(
    `Unknown E2E_CSP "${profile}". Use one of: ${Object.keys(CSP_PROFILES).join(', ')}.`,
  );
  process.exit(1);
}
const policy = CSP_PROFILES[profile];

const CONTENT_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
};

const NEVER_CACHE = new Set([
  '/ngsw-worker.js',
  '/ngsw.json',
  '/index.html',
  '/manifest.webmanifest',
]);

if (!existsSync(join(distDir, 'index.html'))) {
  console.error(`No production build at ${distDir}. Run "npm run build" first.`);
  process.exit(1);
}

/** Resolves a request path to a file inside the build folder, or undefined. */
export function resolveFile(urlPath) {
  const decoded = decodeURIComponent(urlPath.split('?')[0] ?? '/');
  const candidate = normalize(join(distDir, decoded));
  if (candidate !== distDir && !candidate.startsWith(distDir + sep)) return undefined;
  if (existsSync(candidate) && statSync(candidate).isFile()) return candidate;
  // Addresses with no file extension are application routes.
  if (extname(decoded) === '') return join(distDir, 'index.html');
  return undefined;
}

const server = createServer((request, response) => {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    response.writeHead(405, { Allow: 'GET, HEAD' }).end();
    return;
  }
  let file;
  try {
    file = resolveFile(request.url ?? '/');
  } catch {
    response.writeHead(400).end();
    return;
  }
  if (file === undefined) {
    response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Not found');
    return;
  }
  const path =
    '/' +
    file
      .slice(distDir.length + 1)
      .split(sep)
      .join('/');
  response.writeHead(200, {
    'Content-Type': CONTENT_TYPES[extname(file)] ?? 'application/octet-stream',
    'Cache-Control': NEVER_CACHE.has(path) ? 'no-cache' : 'public, max-age=31536000, immutable',
    'X-Content-Type-Options': 'nosniff',
    ...(policy === '' ? {} : { 'Content-Security-Policy': policy }),
  });
  if (request.method === 'HEAD') response.end();
  else createReadStream(file).pipe(response);
});

server.listen(port, '127.0.0.1', () => {
  console.log(`Serving ${distDir} at http://localhost:${String(port)} (CSP ${profile})`);
});
