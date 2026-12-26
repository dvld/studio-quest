// Spike 4 static server: the compare view page, the compiled spike code and the idb build. Localhost only.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';

const here = join(import.meta.dirname);
const spike = join(here, '..');
const root = join(spike, '..', '..');
const port = Number(process.env['SPIKE_PORT'] ?? 4430);
const types = { '.html': 'text/html', '.js': 'text/javascript', '.map': 'application/json' };

function resolvePath(url) {
  const path = normalize(decodeURIComponent(new URL(url, 'http://x').pathname));
  if (path === '/' || path === '/index.html') return join(here, 'index.html');
  if (path.startsWith('/dist/')) return join(spike, path);
  if (path.startsWith('/node_modules/idb/build/')) return join(root, path);
  return null;
}

createServer(async (req, res) => {
  const file = resolvePath(req.url ?? '/');
  if (!file || file.includes('..')) {
    res.writeHead(404).end();
    return;
  }
  try {
    const body = await readFile(file);
    res.writeHead(200, { 'content-type': types[extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-store' });
    res.end(body);
  } catch {
    res.writeHead(404).end();
  }
}).listen(port, '127.0.0.1', () => console.log(`spike-4 compare view on http://localhost:${String(port)}`));
