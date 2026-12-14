// Spike 3 local server for the manual heartbeat measurement. Listens on localhost only.
import { createServer } from 'node:http';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url));
const resultsDir = join(here, '..', 'results');
const port = Number(process.env['SPIKE_PORT'] ?? 4420);
const MAX_BODY = 20 * 1024 * 1024;

function browserName(ua) {
  if (/Firefox\//.test(ua)) return 'firefox';
  if (/Edg\//.test(ua)) return 'edge';
  if (/Chrome\//.test(ua)) return 'chrome';
  if (/Safari\//.test(ua)) return 'safari';
  return 'other';
}

createServer(async (req, res) => {
  if (req.method === 'GET' && (req.url === '/' || req.url === '/heartbeat.html')) {
    res.writeHead(200, { 'content-type': 'text/html', 'cache-control': 'no-store' });
    res.end(await readFile(join(here, 'heartbeat.html')));
    return;
  }
  if (req.method === 'POST' && req.url === '/results') {
    let size = 0;
    const chunks = [];
    for await (const chunk of req) {
      size += chunk.length;
      if (size > MAX_BODY) {
        res.writeHead(413).end();
        return;
      }
      chunks.push(chunk);
    }
    let data;
    try {
      data = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    } catch {
      res.writeHead(400).end();
      return;
    }
    const name = `manual-${browserName(String(data.userAgent ?? ''))}-${new Date().toISOString().replace(/[:.]/g, '-')}.json`;
    await mkdir(resultsDir, { recursive: true });
    await writeFile(join(resultsDir, name), `${JSON.stringify(data, null, 2)}\n`);
    res.writeHead(200, { 'content-type': 'text/plain' }).end(name);
    return;
  }
  res.writeHead(404).end();
}).listen(port, '127.0.0.1', () => console.log(`spike-3 measurement page on http://localhost:${String(port)}`));
