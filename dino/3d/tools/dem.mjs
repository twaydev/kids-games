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


// dem.mjs (nhánh tạm dem-chuong): mở từng chương 1..20, đếm cây đá của rừng mới theo loài, đếm vật trong scene, chụp ảnh nhỏ.
const OUT = process.argv[2] || '/tmp/dem';
fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
const ctx = await browser.newContext({ viewport: { width: 640, height: 400 }, deviceScaleFactor: 1, serviceWorkers: 'block' });
await ctx.route(/^https?:\/\/(?!localhost)/, r => r.abort());
{ const page = await ctx.newPage(); await page.goto(base + '?event=none'); await page.waitForSelector('#start', { state: 'visible', timeout: 90_000 }); await page.waitForTimeout(2000); await page.close(); }
const count = () => { const H = window.__v2play, J = window.V2 && window.V2.jungle; let meshes = 0, bm = 0; H.scene.traverse(o => { if (o.isBatchedMesh) bm++; else if (o.isMesh || o.isInstancedMesh) meshes++; }); return { jg: J && J.isOn ? J.isOn() : null, stats: J ? J.stats() : null, meshes, bm }; };
for (let ch = 1; ch <= 20; ch++) {
  const res = {};
  for (const look of ['', '&look=old']) {
    const page = await ctx.newPage();
    const errs = []; page.on('pageerror', e => errs.push(String(e.message).slice(0, 120)));
    try {
      await page.goto(base + 'manifest.webmanifest');
      await page.evaluate(() => { sessionStorage.setItem('dinoAuto', JSON.stringify({ m: 'local', n: 1 })); localStorage.setItem('dinoQm', 'low'); localStorage.setItem('dinoChase', '0'); });
      await page.goto(base + '?event=none&ch=' + ch + look);
      await page.waitForSelector('#start', { state: 'hidden', timeout: 90_000 });
      await page.waitForFunction(() => window.__v2play && window.__v2play.V2CH, null, { timeout: 30_000 });
      await page.waitForTimeout(1500);
      res[look ? 'old' : 'new'] = await page.evaluate(count);
      if (!look) { for (let i = 0; i < 4; i++) await page.click('#zout'); await page.waitForTimeout(1200); await page.screenshot({ path: path.join(OUT, `ch${String(ch).padStart(2, '0')}.png`) }); }
    } catch (e) { res[look ? 'old' : 'new'] = { fail: String(e.message).slice(0, 120) }; }
    if (errs.length) res[(look ? 'old' : 'new') + 'Err'] = errs.slice(0, 2);
    await page.close();
  }
  console.log('DEM ch' + ch, JSON.stringify(res));
}
await browser.close(); server.close();
