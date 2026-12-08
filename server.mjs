import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.join(root, 'public');
const dataDir = path.join(root, 'data');
const dbFile = path.join(dataDir, 'db.json');
const port = Number(process.env.PORT || process.argv[2] || 4180);

const mimeTypes = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
};

async function readBody(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  return Buffer.concat(chunks).toString('utf8');
}

async function ensureDataDir() {
  await fs.mkdir(dataDir, { recursive: true });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://127.0.0.1:${port}`);

  // Lightweight state persistence API for multi-tab / full-stack preview
  if (url.pathname === '/api/state') {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    if (req.method === 'GET') {
      try {
        const raw = await fs.readFile(dbFile, 'utf8');
        res.writeHead(200).end(raw);
      } catch (err) {
        if (err.code === 'ENOENT') {
          res.writeHead(200).end('null');
        } else {
          res.writeHead(500).end(JSON.stringify({ error: 'Failed to read state.' }));
        }
      }
      return;
    }
    if (req.method === 'PUT') {
      try {
        const body = await readBody(req);
        JSON.parse(body); // validate JSON
        await ensureDataDir();
        await fs.writeFile(dbFile, body, 'utf8');
        res.writeHead(200).end(JSON.stringify({ ok: true }));
      } catch {
        res.writeHead(400).end(JSON.stringify({ error: 'Invalid JSON payload.' }));
      }
      return;
    }
    res.writeHead(405).end(JSON.stringify({ error: 'Method not allowed.' }));
    return;
  }

  if (!['GET', 'HEAD'].includes(req.method)) {
    res.writeHead(405).end('Method not allowed');
    return;
  }

  try {
    const pathname = decodeURIComponent(url.pathname);
    const target = pathname === '/' ? '/index.html' : pathname;
    const filePath = path.resolve(publicDir, '.' + target);
    if (!filePath.startsWith(publicDir + path.sep) && filePath !== path.join(publicDir, 'index.html')) {
      res.writeHead(403).end('Forbidden');
      return;
    }
    const bytes = await fs.readFile(filePath);
    res.writeHead(200, {
      'Content-Type': mimeTypes[path.extname(filePath)] || 'application/octet-stream',
      'Content-Length': bytes.length,
      'Cache-Control': 'no-store',
    });
    res.end(req.method === 'HEAD' ? undefined : bytes);
  } catch (err) {
    res.writeHead(err.code === 'ENOENT' ? 404 : 500).end('Not found');
  }
});

server.listen(port, '127.0.0.1', () => {
  console.log(`DormCare High-Fidelity Prototype running at http://127.0.0.1:${port}`);
});
