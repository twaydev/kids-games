// capture.mjs - chụp các khung hình bắt buộc phải tự xem lại sau mỗi thay đổi về hình
// (docs/3d-rules.md, bước "chạy và xem kết quả thật" của 3dviz-pro-max). Chụp trên game thật (/dino/).
//   node dino/3d/tools/capture.mjs [thư-mục-ra] [chương,chương,...]
//   mặc định: thư mục dino/3d/captures/ (đã gitignore), chương 1,3,5,9
// Mỗi chương, cả mức Cao và Thấp: góc mặc định, toàn cảnh (thu nhỏ hết), cận cảnh, có 3 bé, mở câu hỏi và trả lời
// (ô phản hồi đúng/sai). Thêm màn hình chính (khủng long ở menu). report.json ghi draw call, tam giác, lỗi console.
// Cần Chromium cho Playwright: dùng PW_CHROMIUM=/đường/dẫn nếu Playwright không tự tìm thấy.
// Không có Worker nên phần online/lưu đảo báo lỗi mạng: những lỗi đó bị bỏ qua trong report.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../../..');
const OUT = path.resolve(process.argv[2] || path.join(HERE, '../captures'));
// '3o' = chương 3 với ?look=old (để so sánh bản cũ)
const CHS = (process.argv[3] || '1,3,5,9').split(',').map(c => ({ ch: parseInt(c, 10), old: /o$/.test(c) }));
// CAP_LITE=1: nhiều chương, chỉ chụp 3 ảnh mức Cao (mặc định, đang chạy, toàn cảnh); mức Thấp chỉ đo số liệu
const LITE = process.env.CAP_LITE === '1';
fs.mkdirSync(OUT, { recursive: true });

let chromium;
try { ({ chromium } = createRequire(path.join(ROOT, 'tests/package.json'))('@playwright/test')); }
catch { ({ chromium } = createRequire(import.meta.url)('playwright')); }

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml' };
const server = http.createServer((req, res) => {
  const p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  let f = path.join(ROOT, p);
  if (!f.startsWith(ROOT)) { res.writeHead(403).end(); return; }
  if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
  if (!fs.existsSync(f) && fs.existsSync(f + '.html')) f += '.html';
  if (!fs.existsSync(f)) { res.writeHead(404).end(); return; }
  res.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
}).listen(0);
const base = `http://localhost:${server.address().port}/dino/`;

const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM || undefined, args: ['--enable-unsafe-swiftshader'] });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, serviceWorkers: 'block' });
// Thư viện CDN (peerjs) và Worker không có ở đây: chặn để trang không chờ
await ctx.route(/^https?:\/\/(?!localhost)/, r => r.abort());
const report = [];
const noise = /sync\.tway\.dev|peerjs|Failed to load resource|net::ERR/i;
const render = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => {
  const i = window.__v2play.R.info.render; r({ calls: i.calls, tris: i.triangles });
}))));

{ // Màn hình chính
  const page = await ctx.newPage();
  await page.goto(base + '?event=none');
  await page.waitForSelector('#start', { state: 'visible', timeout: 90_000 });
  await page.waitForTimeout(2500);
  await page.screenshot({ path: path.join(OUT, '0-man-hinh-chinh.png') });
  await page.close();
}

for (const q of ['high', 'low']) for (const { ch, old } of CHS) {
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error' && !noise.test(m.text())) errors.push(m.text()); });
  await page.goto(base + 'manifest.webmanifest');
  await page.evaluate(q => { sessionStorage.setItem('dinoAuto', JSON.stringify({ m: 'local', n: 1 })); localStorage.setItem('dinoQm', q); }, q);
  await page.goto(base + `?event=none&vien=1${ch > 1 ? '&ch=' + ch : ''}${old ? '&look=old' : ''}`);
  await page.waitForSelector('#start', { state: 'hidden', timeout: 90_000 });
  await page.waitForFunction(() => window.__v2play && window.__v2play.V2CH, null, { timeout: 30_000 });
  await page.waitForTimeout(2500);
  const pre = `ch${ch}${old ? 'cu' : ''}-${q}`;
  const shot = name => LITE && (q === 'low' || !/^(1|1b|2)-/.test(name)) ? null : page.screenshot({ path: path.join(OUT, `${pre}-${name}.png`) });
  const row = { ch, old, quality: q };
  await shot('1-mac-dinh'); row.default = await render(page);
  row.jungle = await page.evaluate(() => { try { return window.V2 && window.V2.jungle && window.V2.jungle.isOn() ? window.V2.jungle.stats() : null } catch (e) { return String(e) } });
  // Đi tới rồi rẽ phải một lúc: xem máy quay có bám theo sau lưng không
  await page.keyboard.down('KeyW'); await page.waitForTimeout(1600);
  await page.keyboard.down('KeyD'); await page.waitForTimeout(1200); await page.keyboard.up('KeyD');
  await page.waitForTimeout(900); await shot('1b-dang-chay'); row.run = await render(page);
  await page.keyboard.up('KeyW'); await page.waitForTimeout(600);
  for (let i = 0; i < 7; i++) await page.keyboard.press('Minus');
  await page.waitForTimeout(900);
  await shot('2-toan-canh'); row.far = await render(page);
  for (let i = 0; i < 10; i++) await page.keyboard.press('Equal');
  await page.waitForTimeout(900);
  await shot('3-can-canh');
  for (let i = 0; i < 3; i++) await page.keyboard.press('Minus');
  await page.evaluate(() => window.__v2play.hatch(3));
  await page.waitForTimeout(900);
  await shot('4-ba-be'); row.babies = await render(page);
  if (LITE) { if (errors.length) row.errors = errors; report.push(row); console.log(JSON.stringify(row)); await page.close(); continue; }
  // Đứng cạnh con mồi gần nhất rồi bấm F: câu hỏi mở qua act() như khi chơi thật
  await page.evaluate(() => {
    const H = window.__v2play, g = H.P[0].d.g.position;
    const r = H.prey.filter(r => r.alive).sort((a, b) => Math.hypot(a.g.position.x - g.x, a.g.position.z - g.z) - Math.hypot(b.g.position.x - g.x, b.g.position.z - g.z))[0];
    if (r) { g.x = r.g.position.x + 1.2; g.z = r.g.position.z; }
  });
  const pn = page.locator('body > .qp').first();
  for (let i = 0; i < 20 && !(await pn.isVisible()); i++) { await page.keyboard.press('KeyF'); await page.waitForTimeout(250); }
  if (await pn.isVisible()) {
    await page.waitForTimeout(600);
    await shot('5-cau-hoi');
    if (await pn.locator('.opts button').count()) {
      await page.keyboard.press('Digit1');
      await page.waitForTimeout(700);
      row.answer = (await pn.locator('.fb').getAttribute('class')) || '';
      await shot('6-tra-loi');
    }
  } else row.answer = 'không mở được câu hỏi';
  if (errors.length) row.errors = errors;
  report.push(row);
  console.log(JSON.stringify(row));
  await page.close();
}
await browser.close();
server.close();
fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 2));
console.log('Ảnh ở', OUT);
