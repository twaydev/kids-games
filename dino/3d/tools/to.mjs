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


// to.mjs (tạm, chỉ trên nhánh to-rung-moi): chụp Tổ (?home=1) mức Cao/Thấp, máy tính và điện thoại, có so với ?look=old.
const OUT = process.argv[2] || '/tmp/to';
fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
const shot = async (vp, q, look, tag) => {
  const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 1, isMobile: vp.width < 500, hasTouch: vp.width < 500, serviceWorkers: 'block' });
  await ctx.route(/^https?:\/\/(?!localhost)/, r => r.abort());
  const page = await ctx.newPage(); const errs = []; page.on('pageerror', e => errs.push(String(e.message).slice(0, 140)));
  try {
    // như capture.mjs: mở màn hình chính trước (lần đầu tạo bé mặc định); như test Tổ: vào chương 1 một lần, rồi mới mở Tổ
    await page.goto(base + '?event=none'); await page.waitForSelector('#start', { state: 'visible', timeout: 90_000 }); await page.waitForTimeout(2500);
    await page.goto(base + 'manifest.webmanifest');
    await page.evaluate(q => { sessionStorage.setItem('dinoAuto', JSON.stringify({ m: 'local', n: 1 })); localStorage.setItem('dinoQm', q); }, q);
    await page.goto(base + '?event=none');
    await page.waitForSelector('#start', { state: 'hidden', timeout: 90_000 });
    await page.goto(base + 'manifest.webmanifest');
    await page.evaluate(() => sessionStorage.setItem('dinoAuto', JSON.stringify({ m: 'local', n: 1, home: 1 })));
    await page.goto(base + '?home=1&event=none' + look);
    await page.waitForSelector('#start', { state: 'hidden', timeout: 90_000 });
    await page.waitForFunction(() => window.__v2play && window.__v2play.V2CH, null, { timeout: 30_000 });
    await page.waitForTimeout(3000);
    const m = () => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => { const H = window.__v2play, i = H.R.info.render, J = window.V2 && window.V2.jungle; r({ calls: i.calls, tris: i.triangles, jg: J ? J.isOn() : null, n: J ? J.stats().instances : 0 }); }))));
    const a = await m(); await page.screenshot({ path: path.join(OUT, tag + '-1.png') });
    await page.keyboard.down('KeyW'); await page.waitForTimeout(2500); await page.keyboard.down('KeyD'); await page.waitForTimeout(900); await page.keyboard.up('KeyD'); await page.waitForTimeout(1500); await page.keyboard.up('KeyW');
    await page.waitForTimeout(800); const b = await m(); await page.screenshot({ path: path.join(OUT, tag + '-2.png') });
    for (let i = 0; i < 6; i++) await page.keyboard.press('Minus'); await page.waitForTimeout(1500); const c = await m(); await page.screenshot({ path: path.join(OUT, tag + '-3-toan-canh.png') });
    console.log('TO ' + tag, JSON.stringify({ a, b, c, errs }));
  } catch (e) { console.log('TO ' + tag, JSON.stringify({ fail: String(e.message).slice(0, 200), errs })); await page.screenshot({ path: path.join(OUT, tag + '-loi.png') }).catch(() => {}); }
  await ctx.close();
};
await shot({ width: 1100, height: 620 }, 'high', '', 'may-tinh-cao');
await shot({ width: 1100, height: 620 }, 'high', '&look=old', 'may-tinh-cao-cu');
await shot({ width: 1100, height: 620 }, 'low', '', 'may-tinh-thap');
await shot({ width: 390, height: 844 }, 'high', '', 'dien-thoai-cao');
await shot({ width: 390, height: 844 }, 'low', '', 'dien-thoai-thap');
// Đo thời gian mở chương (mỗi lần đổi chương là tải lại trang): lần đầu (không có bộ nhớ đệm) và lần sau, mạng như 4G.
const timing = async (q, vp, tag) => {
  const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 1, isMobile: vp.width < 500, hasTouch: vp.width < 500, serviceWorkers: 'block' });
  await ctx.route(/^https?:\/\/(?!localhost)/, r => r.abort());
  const page = await ctx.newPage(); const cdp = await ctx.newCDPSession(page);
  await cdp.send('Network.enable'); await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 80, downloadThroughput: 9e6 / 8, uploadThroughput: 3e6 / 8 });
  await page.addInitScript(() => { window.__T = {}; new MutationObserver(() => { if (!window.__T.load && !document.getElementById('load') && document.body) window.__T.load = performance.now(); }).observe(document, { childList: true, subtree: true });
    try { new PerformanceObserver(l => { for (const e of l.getEntries()) { window.__T.lt = (window.__T.lt || 0) + e.duration; window.__T.ltMax = Math.max(window.__T.ltMax || 0, e.duration); } }).observe({ type: 'longtask', buffered: true }); } catch (e) {} });
  await page.goto(base + '?event=none'); await page.waitForSelector('#start', { state: 'visible', timeout: 90_000 }); await page.waitForTimeout(2500);
  await page.goto(base + 'manifest.webmanifest');
  await page.evaluate(q => { localStorage.setItem('dinoQm', q); }, q);
  for (const [ch, run] of [[1, 'dau'], [3, 'dau'], [3, 'lai'], [7, 'dau'], [12, 'dau']]) {
    if (run === 'dau') await cdp.send('Network.clearBrowserCache');
    await page.goto(base + 'manifest.webmanifest');
    await page.evaluate(() => sessionStorage.setItem('dinoAuto', JSON.stringify({ m: 'local', n: 1 })));
    const t0 = Date.now();
    if (ch === 7) { await page.goto(base + '?event=none&ch=' + ch, { waitUntil: 'commit' }); for (const ms of [900, 2500, 5000]) { await page.waitForTimeout(ms === 900 ? 900 : ms - (ms === 2500 ? 900 : 2500)); await page.screenshot({ path: path.join(OUT, 'dung-dao-' + tag + '-' + ms + '.png') }).catch(() => {}); } }
    else await page.goto(base + '?event=none&ch=' + ch);
    try { await page.waitForSelector('#start', { state: 'hidden', timeout: 120_000 }); } catch (e) { console.log('TIME ' + tag + ' ch' + ch + ' fail'); await page.screenshot({ path: path.join(OUT, 'time-loi-' + tag + ch + '.png') }); continue; }
    const wall = Date.now() - t0;
    const r = await page.evaluate(() => { const nav = performance.getEntriesByType('navigation')[0], res = performance.getEntriesByType('resource');
      const big = res.map(e => [e.name.replace(location.origin, ''), Math.round(e.transferSize / 1024), Math.round(e.responseEnd - e.startTime)]).sort((a, b) => b[1] - a[1]).slice(0, 8);
      return { dcl: Math.round(nav.domContentLoadedEventEnd), loadGone: Math.round(window.__T.load || -1), longTasks: Math.round(window.__T.lt || 0), longest: Math.round(window.__T.ltMax || 0),
        kb: Math.round(res.reduce((a, e) => a + e.transferSize, 0) / 1024), files: res.length, big }; });
    console.log('TIME ' + tag + ' ch' + ch + ' ' + run, JSON.stringify({ wallMs: wall, ...r }));
  }
  await ctx.close();
};
await timing('high', { width: 1100, height: 620 }, 'may-tinh-cao');
await timing('low', { width: 390, height: 844 }, 'dien-thoai-thap');
await browser.close(); server.close();
