// Internal link check: crawl the site from / (same origin only) through the landing page, /articles, every
// article, /dino/words and /dino/progress, and request every internal link (status 200 after redirects).
// The game itself (/dino/) is only loaded by status, never crawled. mailto: and external links are skipped.
import { test, expect } from './fixtures.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const INDEX = JSON.parse(fs.readFileSync(path.join(ROOT, 'articles/index.json'), 'utf8'));

// Pages whose links are followed. Anything else internal is only requested.
const CRAWL = p => p === '/' || p === '/articles' || /^\/articles\/[^/]+$/.test(p) || p === '/dino/words' || p === '/dino/progress';

test('mọi liên kết nội bộ từ trang chủ, bài học, kho từ, tiến độ đều trả 200', async ({ page, baseURL }) => {
  test.setTimeout(120_000);
  const origin = new URL(baseURL).origin;
  const queue = ['/', '/articles', ...INDEX.map(x => `/articles/${x.slug}`), '/dino/words', '/dino/progress'];
  const crawled = new Set();
  const found = new Map(); // url (no hash) -> first page that links to it
  const badHash = [];
  while (queue.length) {
    const p = queue.shift();
    if (crawled.has(p)) continue;
    crawled.add(p);
    const res = await page.goto(p);
    expect(res.status(), `GET ${p}`).toBe(200);
    const links = await page.$$eval('a[href]', as => as.map(a => ({ raw: a.getAttribute('href'), abs: a.href })));
    // Tài nguyên cùng site của trang (icon, ảnh) cũng phải có thật
    const assets = await page.$$eval('link[rel~="icon"][href], link[rel="apple-touch-icon"][href], link[rel="manifest"][href], img[src]',
      es => es.map(e => e.href || e.src));
    for (const { raw, abs } of links) {
      if (!raw || /^(mailto|tel|javascript):/i.test(raw)) continue;
      const u = new URL(abs);
      if (u.origin !== origin) continue;
      if (raw.startsWith('#')) {
        if (raw.length > 1 && !(await page.locator(`[id="${decodeURIComponent(raw.slice(1))}"]`).count())) badHash.push(`${p} -> ${raw}`);
        continue;
      }
      const key = u.pathname + u.search;
      if (!found.has(key)) found.set(key, p);
      if (!u.search && CRAWL(u.pathname) && !crawled.has(u.pathname)) queue.push(u.pathname);
    }
    for (const a of assets) {
      const u = new URL(a);
      if (u.origin === origin && !found.has(u.pathname + u.search)) found.set(u.pathname + u.search, p);
    }
  }
  // Đủ các trang chính đã được đi qua
  for (const must of ['/', '/articles', '/dino/words', '/dino/progress', ...INDEX.map(x => `/articles/${x.slug}`)]) expect(crawled.has(must), must).toBe(true);
  expect(found.has('/dino/'), 'có liên kết vào game').toBe(true);

  const broken = [];
  for (const [u, from] of found) {
    const r = await page.request.get(u); // follows redirects (cleanUrls 308, vercel.json redirects)
    if (r.status() !== 200) broken.push(`${u} (${r.status()}) — từ ${from}`);
  }
  expect(broken, 'liên kết nội bộ hỏng').toEqual([]);
  expect(badHash, 'liên kết #id không có đích').toEqual([]);
  expect(found.size).toBeGreaterThan(5);
});

test('cuối trang chủ có Vào game, Bài học mỗi ngày, Tiến độ học, Kho từ vựng', async ({ page }) => {
  await page.goto('/');
  const foot = page.locator('footer');
  for (const [text, href] of [['Vào game', '/dino/'], ['Bài học mỗi ngày', '/articles'], ['Tiến độ học', '/dino/progress'], ['Kho từ vựng', '/dino/words']]) {
    const a = foot.getByRole('link', { name: text, exact: true });
    await expect(a, text).toHaveCount(1);
    await expect(a).toHaveAttribute('href', href);
    const r = await page.request.get(href);
    expect(r.status(), href).toBe(200);
  }
});
