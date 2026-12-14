// Spike 1 static server: the harness page, the compiled spike code and the idb build.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url));
const root = join(here, '..', '..');
const port = Number(process.env['SPIKE_PORT'] ?? 4410);
const types = { '.html': 'text/html', '.js': 'text/javascript', '.map': 'application/json' };

function resolvePath(url) {
  const path = normalize(decodeURIComponent(new URL(url, 'http://x').pathname));
  if (path === '/' || path === '/index.html') return join(here, 'harness', 'index.html');
  if (path.startsWith('/dist/')) return join(here, path);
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
}).listen(port, () => console.log(`spike-1 harness on http://localhost:${String(port)}`));
