// Minimal static server for development. Serves the project root on localhost,
// which browsers treat as a secure context, so the microphone works.
import { createServer } from 'node:http';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = normalize(join(fileURLToPath(import.meta.url), '..', '..'));
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.wav': 'audio/wav', '.ico': 'image/x-icon',
};

const FIXTURE_NAME = /^\/fixtures\/([A-Za-z0-9_#.-]+\.wav)$/;
const MAX_UPLOAD = 100 * 1024 * 1024;

/** PUT /fixtures/<name>.wav saves a lab recording into fixtures/ (development only). */
async function saveFixture(req, res, name) {
  const chunks = [];
  let size = 0;
  for await (const c of req) {
    size += c.length;
    if (size > MAX_UPLOAD) { res.writeHead(413).end('too large'); return; }
    chunks.push(c);
  }
  const body = Buffer.concat(chunks);
  if (body.subarray(0, 4).toString() !== 'RIFF') { res.writeHead(400).end('not a WAV file'); return; }
  await mkdir(join(ROOT, 'fixtures'), { recursive: true });
  await writeFile(join(ROOT, 'fixtures', name), body);
  res.writeHead(201, { 'Content-Type': 'application/json' }).end(JSON.stringify({ saved: `fixtures/${name}`, bytes: body.length }));
}

export function startServer(port = Number(process.env.PORT) || 5173) {
  const server = createServer(async (req, res) => {
    const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (req.method === 'PUT') {
      const m = FIXTURE_NAME.exec(path);
      if (!m) { res.writeHead(405).end(); return; }
      await saveFixture(req, res, m[1]);
      return;
    }
    const file = normalize(join(ROOT, path.endsWith('/') ? path + 'index.html' : path));
    if (file !== ROOT && !file.startsWith(ROOT + sep)) { res.writeHead(403).end(); return; }
    try {
      const body = await readFile(file);
      res.writeHead(200, { 'Content-Type': TYPES[extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
      res.end(body);
    } catch {
      res.writeHead(404).end('not found');
    }
  });
  return new Promise((resolve) => server.listen(port, '127.0.0.1', () => resolve(server)));
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const s = await startServer();
  console.log(`serving ${ROOT} at http://localhost:${s.address().port}/`);
}
