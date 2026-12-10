// capture.mjs - chụp các khung hình bắt buộc phải tự xem lại sau mỗi thay đổi về hình
// (docs/3d-rules.md, bước "chạy và xem kết quả thật" của 3dviz-pro-max).
//   node dino2/tools/capture.mjs [thư-mục-ra]        (mặc định: dino2/captures/, đã gitignore)
// Cần Chromium cho Playwright: dùng PW_CHROMIUM=/đường/dẫn nếu Playwright không tự tìm thấy.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../..');
const OUT = path.resolve(process.argv[2] || path.join(HERE, '../captures'));
fs.mkdirSync(OUT, { recursive: true });

let chromium;
try { ({ chromium } = createRequire(path.join(ROOT, 'tests/package.json'))('@playwright/test')); }
catch { ({ chromium } = createRequire(import.meta.url)('playwright')); }

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.json': 'application/json' };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  let f = path.join(ROOT, p);
  if (!f.startsWith(ROOT)) { res.writeHead(403).end(); return; }
  if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
  if (!fs.existsSync(f)) { res.writeHead(404).end(); return; }
  res.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
}).listen(0);
const base = `http://localhost:${server.address().port}/dino2/`;

const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM || undefined, args: ['--enable-unsafe-swiftshader'] });
const report = [];
for (const q of ['high', 'low']) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(`${base}?q=${q}`);
  await page.waitForFunction(() => window.__v2?.ready && window.__v2.stats().frames > 3, null, { timeout: 90_000 });
  await page.waitForTimeout(3000);
  const shot = async name => page.screenshot({ path: path.join(OUT, `${q}-${name}.png`) });
  await shot('1-toan-dao');
  report.push({ quality: q, ...(await page.evaluate(() => window.__v2.stats())) });
  await page.evaluate(() => window.__v2.pause(true));
  for (const i of [0, 1, 2]) {
    await page.evaluate(i => window.__v2.look(i, i === 2 ? 3.4 : 2.3), i);
    await page.waitForTimeout(1800);
    await shot(`2-can-canh-${i}`);
  }
  await page.evaluate(() => { window.__v2.home(); window.__v2.pause(false); });
  await page.waitForTimeout(1200);
  await page.evaluate(() => window.__v2.openQuiz(0));
  await page.waitForTimeout(1600);
  await shot('3-cau-hoi');
  const right = await page.evaluate(() => { const g = window.__v2.game().quiz; return g.choices.indexOf(g.answer); });
  await page.evaluate(i => window.__v2.answer(i), right);
  await page.waitForTimeout(420);
  await shot('4-dung-nhay');
  await page.waitForTimeout(1800);
  await page.evaluate(() => window.__v2.openQuiz(1));
  await page.waitForTimeout(1600);
  const wrong = await page.evaluate(() => { const g = window.__v2.game().quiz; return g.choices.findIndex(c => c !== g.answer); });
  await page.evaluate(i => window.__v2.answer(i), wrong);
  await page.waitForTimeout(700);
  await shot('5-sai-buon');
  if (errors.length) report.push({ quality: q, errors });
  await page.close();
}
await browser.close();
server.close();
fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report));
console.log('Ảnh ở', OUT);
