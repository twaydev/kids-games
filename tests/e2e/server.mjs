// Tiny static server for e2e: serves the repo root, emulates Vercel cleanUrls (/dino/progress -> progress.html).
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const PORT = +(process.env.PORT || 4173);
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.svg': 'image/svg+xml', '.css': 'text/css', '.txt': 'text/plain; charset=utf-8', '.mp3': 'audio/mpeg', '.ico': 'image/x-icon', '.webp': 'image/webp' };

function resolve(p) {
  const abs = path.join(ROOT, p);
  if (!abs.startsWith(ROOT)) return null;
  const isFile = f => { try { return fs.statSync(f).isFile(); } catch { return false; } };
  const isDir = f => { try { return fs.statSync(f).isDirectory(); } catch { return false; } };
  if (isFile(abs)) return abs;
  if (isDir(abs) && isFile(path.join(abs, 'index.html'))) return path.join(abs, 'index.html');
  if (isFile(abs + '.html')) return abs + '.html';
  return null;
}

http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  let p = decodeURIComponent(u.pathname);
  // cleanUrls: /foo.html -> /foo (308), /dino/index -> /dino/
  if (p.endsWith('.html')) {
    const clean = p.replace(/(\/index)?\.html$/, '') || '/';
    res.writeHead(308, { location: clean + u.search }); return res.end();
  }
  const f = resolve(p);
  if (!f) { res.writeHead(404, { 'content-type': 'text/plain' }); return res.end('not found'); }
  const h = { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-cache' };
  if (p === '/dino/sw.js') h['service-worker-allowed'] = '/dino/';
  res.writeHead(200, h);
  fs.createReadStream(f).pipe(res);
}).listen(PORT, '127.0.0.1', () => console.log('static server on http://localhost:' + PORT));
