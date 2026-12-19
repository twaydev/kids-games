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


// tocdo.mjs (tạm, nhánh tai-nhanh): đo thời gian mở chương như máy thật (có service worker, mạng như 4G),
// lần đầu (chưa có gì trong máy) và khi đổi chương giữa chừng. In 'SPEED <tình huống> {...}'.
const NET = { offline: false, latency: Number(process.env.RTT || 120), downloadThroughput: 9e6 / 8, uploadThroughput: 3e6 / 8 };
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
for (const [vp, q, tag] of [[{ width: 390, height: 844 }, 'low', 'dien-thoai-thap'], [{ width: 1100, height: 620 }, 'high', 'may-tinh-cao']]) {
  const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 1, isMobile: vp.width < 500, hasTouch: vp.width < 500, serviceWorkers: 'allow' });
  await ctx.route(/^https?:\/\/(?!localhost)/, r => r.abort());
  const page = await ctx.newPage(); const cdp = await ctx.newCDPSession(page);
  const errs = []; page.on('pageerror', e => errs.push('PE ' + String(e.message).slice(0, 200))); page.on('console', m => { if (m.type() === 'error') errs.push('CE ' + m.text().slice(0, 200)); });
  await cdp.send('Network.enable'); await cdp.send('Network.emulateNetworkConditions', NET);
  let net = 0; page.on('response', r => { if (!r.fromServiceWorker()) net++; });
  const read = () => page.evaluate(() => { const n = performance.getEntriesByType('navigation')[0], m = {}; for (const e of performance.getEntriesByType('mark')) if (e.name.startsWith('dino-')) m[e.name.slice(5)] = Math.round(e.startTime);
    return { html: Math.round(n.responseEnd), dcl: Math.round(n.domContentLoadedEventEnd), ...m }; });
  const open = async (url, auto, name) => {
    await page.evaluate(a => { if (a) sessionStorage.setItem('dinoAuto', JSON.stringify(a)); localStorage.setItem('dinoQm', window.__q); }, auto).catch(() => {});
    net = 0; const t0 = Date.now();
    await page.goto(base + url);
    if (auto) await page.waitForSelector('#start', { state: 'hidden', timeout: 120_000 }); else await page.waitForSelector('#start', { state: 'visible', timeout: 120_000 });
    if (auto) await page.waitForFunction(() => performance.getEntriesByName('dino-frame').length > 0, null, { timeout: 60_000 }).catch(() => {});
    const wall = Date.now() - t0; const r = await read();
    console.log('SPEED ' + tag + ' ' + name, JSON.stringify({ wall, net, ...r }));
  };
  await page.goto(base + 'manifest.webmanifest'); await page.evaluate(q => { window.__q = q; localStorage.setItem('dinoQm', q); }, q);
  await page.addInitScript(q => { window.__q = q; }, q);
  await open('?event=none', null, '1-man-hinh-chinh-lan-dau');
  await page.waitForTimeout(4000); // service worker cài xong, lưu sẵn file
  await open('?event=none', { m: 'local', n: 1 }, '2-vao-chuong-1');
  await open('?event=none&ch=3', { m: 'local', n: 1 }, '3-doi-sang-chuong-3');
  await open('?event=none&ch=7', { m: 'local', n: 1 }, '4-doi-sang-chuong-7');
  { // hồ sơ CPU lúc đổi sang chương 5: hàm nào tốn thời gian nhất (thời gian tự thân, ms)
    await page.evaluate(() => sessionStorage.setItem('dinoAuto', JSON.stringify({ m: 'local', n: 1 })));
    await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 500 }); await cdp.send('Profiler.start');
    await page.goto(base + '?event=none&ch=5'); await page.waitForSelector('#start', { state: 'hidden', timeout: 120_000 });
    await page.waitForFunction(() => performance.getEntriesByName('dino-frame').length > 0, null, { timeout: 60_000 }).catch(() => {});
    const { profile } = await cdp.send('Profiler.stop');
    const dt = (profile.endTime - profile.startTime) / 1000 / Math.max(1, profile.samples.length), self = {}, byId = {}, par = {};
    for (const n of profile.nodes) { byId[n.id] = n; for (const c of n.children || []) par[c] = n.id; }
    const key = n => { const f = n.callFrame; return (f.functionName || '(anon)') + ' ' + f.url.replace(/^.*\/dino\//, '') + ':' + (f.lineNumber + 1); };
    const cnt = {}; for (const s of profile.samples) cnt[s] = (cnt[s] || 0) + 1;
    const incl = {};
    for (const id in cnt) { const n = byId[id], k = key(n); self[k] = (self[k] || 0) + cnt[id] * dt; const seen = new Set(); let x = +id; while (x != null) { const kk = key(byId[x]); if (!seen.has(kk)) { seen.add(kk); incl[kk] = (incl[kk] || 0) + cnt[id] * dt; } x = par[x]; } }
    const top = o => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, 40).map(([k, v]) => Math.round(v) + 'ms ' + k);
    console.log('PROF ' + tag + ' total ' + Math.round(dt * profile.samples.length) + 'ms');
    top(self).forEach(l => console.log('PROF-SELF ' + tag + ' ' + l)); top(incl).forEach(l => console.log('PROF-INCL ' + tag + ' ' + l));
  }
  await open('?event=none&ch=3', { m: 'local', n: 1 }, '5-quay-lai-chuong-3');
  // đổi chương bằng nút trong game (gotoCh): tải lại trang (dinoSoft=0) so với đổi tại chỗ (soft.js)
  const sw = async (n, name, hard) => {
    await page.evaluate(h => localStorage.setItem('dinoSoft', h ? '0' : '1'), hard);
    const n0 = await page.evaluate(() => performance.getEntriesByName('dino-frame').length);
    const t0 = Date.now(); const p0 = await page.evaluate(() => performance.now());
    await page.evaluate(n => window.__v2play.goto(n, { m: 'local', n: 1 }), n);
    if (hard) await page.waitForURL(u => u.href.includes('ch=' + n), { timeout: 60_000 });
    try {
      await page.waitForFunction(k => performance.getEntriesByName('dino-frame').length > k && document.getElementById('start') && document.getElementById('start').offsetParent === null, hard ? 0 : n0, { timeout: hard ? 60_000 : 30_000, polling: 20 });
    } catch (e) {
      const st = await page.evaluate(() => ({ url: location.search, err: sessionStorage.getItem('dinoSoftErr'), load: !!document.getElementById('load'), busy: !(document.getElementById('busy') || {}).hidden,
        start: !!(document.getElementById('start') || {}).offsetParent, frames: performance.getEntriesByName('dino-frame').length, soft: performance.getEntriesByName('dino-soft').length,
        ge: performance.getEntriesByName('dino-ge').length, errbox: (document.getElementById('errbox') || {}).textContent || '' })).catch(x => String(x));
      console.log('SPEED ' + tag + ' ' + name + ' HONG', JSON.stringify(st), JSON.stringify(errs.slice(-6)));
      const b64 = (await page.screenshot({ type: 'jpeg', quality: 60 })).toString('base64'); console.log('IMG ' + name + ' 0 ' + b64);
      return;
    }
    const wall = Date.now() - t0;
    // khung hình đầu đã vẽ xong thật (mốc dino-frame ở đầu vòng lặp, trước lần vẽ): chờ thêm 2 khung hình
    const vis = await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => r(Math.round(performance.now()))))));
    const wall2 = Date.now() - t0;
    const ft = await page.evaluate(() => new Promise(r => { const t = []; let l = performance.now(); const f = n => { t.push(n - l); l = n; if (t.length < 12) requestAnimationFrame(f); else r(Math.round(t.slice(2).reduce((a, b) => a + b, 0) / 10)); }; requestAnimationFrame(f); }));
    const r = await page.evaluate(p0 => { const L = n => { const a = performance.getEntriesByName('dino-' + n); return a.length ? Math.round(a[a.length - 1].startTime - (a[a.length - 1].startTime > p0 ? p0 : 0)) : null; };
      const R = window.__dinoR, m = R && R.info; return { soft: L('soft'), gs: L('gs'), ge: L('ge'), compiled: L('compiled'), frame: L('frame'), url: location.search,
        prog: m ? m.programs.length : 0, geo: m ? m.memory.geometries : 0, tex: m ? m.memory.textures : 0, calls: m ? m.render.calls : 0, tris: m ? m.render.triangles : 0,
        mesh: (() => { let n = 0, g = new Set(); window.__v2play.scene.traverse(o => { if (o.isMesh && o.visible) { n++; g.add(o.geometry); } }); return n + '/' + g.size; })() }; }, hard ? -1 : p0);
    console.log('SPEED ' + tag + ' ' + name, JSON.stringify({ wall, wall2, ft, vis: hard ? vis : vis - Math.round(p0), ...r }));
  };
  for (const [n, name] of [[5, 'nut-5'], [3, 'nut-3'], [7, 'nut-7']]) await sw(n, '6-tai-lai-' + name, true);
  for (const [n, name] of [[5, 'nut-5'], [3, 'nut-3'], [7, 'nut-7'], [5, 'nut-5-lan-2'], [1, 'nut-1'], [12, 'nut-12'], [3, 'nut-3-lan-2']]) await sw(n, '7-tai-cho-' + name, false);
  { await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 500 }); await cdp.send('Profiler.start');
    await sw(9, '8-tai-cho-nut-9', false);
    const { profile } = await cdp.send('Profiler.stop');
    const dt = (profile.endTime - profile.startTime) / 1000 / Math.max(1, profile.samples.length), self = {}, byId = {};
    for (const n of profile.nodes) byId[n.id] = n;
    const key = n => { const f = n.callFrame; return (f.functionName || '(anon)') + ' ' + f.url.replace(/^.*\/dino\//, '') + ':' + (f.lineNumber + 1); };
    for (const id of profile.samples) { const k = key(byId[id]); self[k] = (self[k] || 0) + dt; }
    Object.entries(self).sort((a, b) => b[1] - a[1]).slice(0, 25).forEach(([k, v]) => console.log('PROF2-SELF ' + tag + ' ' + Math.round(v) + 'ms ' + k));
  } console.log('SPEED ' + tag + ' loi', JSON.stringify(errs.filter(x => !/net::|Failed to load|ERR_/.test(x)).slice(0, 8)));
  await ctx.close();
}
await browser.close(); server.close();
