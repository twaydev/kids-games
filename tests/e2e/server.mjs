// Tiny static server for e2e: serves the repo root, emulates Vercel cleanUrls (/dino/progress -> progress.html),
// the `redirects` of vercel.json (permanent -> 308, else 307) and its /media/:path* rewrite to R2
// (dino-media.tway.dev), answered offline with tiny valid stub files (jpg/mp3/mp4, others 404).
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const PORT = +(process.env.PORT || 4173);
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.svg': 'image/svg+xml', '.css': 'text/css', '.txt': 'text/plain; charset=utf-8', '.mp3': 'audio/mpeg', '.ico': 'image/x-icon', '.webp': 'image/webp' };


// Vercel-style source pattern ("/a/:slug", "/media/:path*") -> RegExp with named groups.
export function vercelPattern(src) {
  const re = src.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/:(\w+)\*/g, '(?<$1>.*)').replace(/:(\w+)/g, '(?<$1>[^/]+)');
  return new RegExp('^' + re + '$');
}
const VERCEL = JSON.parse(fs.readFileSync(path.join(ROOT, 'vercel.json'), 'utf8'));
const REDIRECTS = (VERCEL.redirects || []).map(r => ({ re: vercelPattern(r.source), dest: r.destination, code: r.statusCode || (r.permanent === false ? 307 : 308) }));
const MEDIA_RW = (VERCEL.rewrites || []).filter(r => /^https:\/\/dino-media\.tway\.dev\//.test(r.destination)).map(r => vercelPattern(r.source));
const fill = (dest, groups) => dest.replace(/:(\w+)\*?/g, (_, k) => groups && groups[k] != null ? groups[k] : '');

// Stub media (generated with ffmpeg / Pillow): 8x8 JPEG, 0.1 s silent MP3, 1-frame 16x16 VP9 MP4.
export const STUB = {
  '.jpg': ['image/jpeg', Buffer.from('/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDABALDA4MChAODQ4SERATGCgaGBYWGDEjJR0oOjM9PDkzODdASFxOQERXRTc4UG1RV19iZ2hnPk1xeXBkeFxlZ2P/2wBDARESEhgVGC8aGi9jQjhCY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2NjY2P/wAARCAAIAAgDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwBKKKK4jzz/2Q==', 'base64')],
  '.mp3': ['audio/mpeg', Buffer.from('SUQzBAAAAAAAI1RTU0UAAAAPAAADTGF2ZjYwLjE2LjEwMAAAAAAAAAAAAAAA/+M4wAAAAAAAAAAAAEluZm8AAAAPAAAABAAAAfgAkpKSkpKSkpKSkpKSkpKSkpKSkpKSkpKStra2tra2tra2tra2tra2tra2tra2tra2ttvb29vb29vb29vb29vb29vb29vb29vb29v/////////////////////////////////AAAAAExhdmM2MC4zMQAAAAAAAAAAAAAAACQDoAAAAAAAAAH4QRrVIQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA/+MYxAAAAANIAAAAAExBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV/+MYxDsAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV/+MYxHYAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV/+MYxLEAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV', 'base64')],
  '.mp4': ['video/mp4', Buffer.from('AAAAHGZ0eXBpc29tAAACAGlzb21pc28ybXA0MQAAAAhmcmVlAAAAL21kYXSCSYNCAADwAPYAOCQcGEoAADBgAAAQv//3Ha////7tn////8z6AAAAAAL/bW9vdgAAAGxtdmhkAAAAAAAAAAAAAAAAAAAD6AAAAGQAAQAAAQAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAgAAAil0cmFrAAAAXHRraGQAAAADAAAAAAAAAAAAAAABAAAAAAAAAGQAAAAAAAAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAABAAAAAABAAAAAQAAAAAAAkZWR0cwAAABxlbHN0AAAAAAAAAAEAAABkAAAAAAABAAAAAAGhbWRpYQAAACBtZGhkAAAAAAAAAAAAAAAAAAAoAAAABABVxAAAAAAALWhkbHIAAAAAAAAAAHZpZGUAAAAAAAAAAAAAAABWaWRlb0hhbmRsZXIAAAABTG1pbmYAAAAUdm1oZAAAAAEAAAAAAAAAAAAAACRkaW5mAAAAHGRyZWYAAAAAAAAAAQAAAAx1cmwgAAAAAQAAAQxzdGJsAAAAqHN0c2QAAAAAAAAAAQAAAJh2cDA5AAAAAAAAAAEAAAAAAAAAAAAAAAAAAAAAABAAEABIAAAASAAAAAAAAAABGExhdmM2MC4zMS4xMDIgbGlidnB4LXZwOQAAAAAAAAAAGP//AAAAFHZwY0MBAAAAAAqCAgICAAAAAAAKZmllbAEAAAAAEHBhc3AAAAABAAAAAQAAABRidHJ0AAAAAAAADDAAAAwwAAAAGHN0dHMAAAAAAAAAAQAAAAEAAAQAAAAAHHN0c2MAAAAAAAAAAQAAAAEAAAABAAAAAQAAABRzdHN6AAAAAAAAACcAAAABAAAAFHN0Y28AAAAAAAAAAQAAACwAAABidWR0YQAAAFptZXRhAAAAAAAAACFoZGxyAAAAAAAAAABtZGlyYXBwbAAAAAAAAAAAAAAAAC1pbHN0AAAAJal0b28AAAAdZGF0YQAAAAEAAAAATGF2ZjYwLjE2LjEwMA==', 'base64')],
};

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
  for (const r of REDIRECTS) {
    const m = p.match(r.re);
    if (m) { res.writeHead(r.code, { location: fill(r.dest, m.groups) + u.search }); return res.end(); }
  }
  // cleanUrls: /foo.html -> /foo (308), /dino/index -> /dino/
  if (p.endsWith('.html')) {
    const clean = p.replace(/(\/index)?\.html$/, '') || '/';
    res.writeHead(308, { location: clean + u.search }); return res.end();
  }
  const f = resolve(p);
  const media = !f && MEDIA_RW.some(re => re.test(p));
  if (media) {
    const stub = STUB[path.extname(p).toLowerCase()];
    if (!stub) { res.writeHead(404, { 'content-type': 'text/plain' }); return res.end('not found'); }
    res.writeHead(200, { 'content-type': stub[0], 'content-length': stub[1].length, 'accept-ranges': 'none', 'cache-control': 'no-cache' });
    return res.end(req.method === 'HEAD' ? undefined : stub[1]);
  }
  if (!f) { res.writeHead(404, { 'content-type': 'text/plain' }); return res.end('not found'); }
  const h = { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-cache' };
  if (p === '/dino/sw.js') h['service-worker-allowed'] = '/dino/';
  res.writeHead(200, h);
  fs.createReadStream(f).pipe(res);
}).listen(PORT, '127.0.0.1', () => console.log('static server on http://localhost:' + PORT));
