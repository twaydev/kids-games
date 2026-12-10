// Shared fixtures: offline network layer (CDN -> node_modules, sync.tway.dev -> local wrangler),
// and a guard that fails a test on uncaught page errors or the game's red #errbox.
import { test as base, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const NM = path.resolve(HERE, '../node_modules');
export const SYNC_PORT = +(process.env.E2E_SYNC_PORT || 8788);
const SYNC_HTTP = `http://127.0.0.1:${SYNC_PORT}`;
const SYNC_WS = `ws://127.0.0.1:${SYNC_PORT}`;
const ORIGIN = `http://localhost:${+(process.env.E2E_WEB_PORT || 4173)}`;

const THREE = fs.readFileSync(path.join(NM, 'three/build/three.js')); // r128 (same version as the CDN three.min.js)
const V2_HTML = process.env.E2E_GAME === 'v2' ? () => fs.readFileSync(path.resolve(HERE, '../../dino2/play/index.html')) : null;
const PEER = fs.readFileSync(path.join(NM, 'peerjs/dist/peerjs.min.js'));

/** Default fake /stt answer: every word of the sentence heard with high confidence, except the last one. */
export function sttFrom(text) {
  const ws = String(text || 'hello world').replace(/[^\w' ]/g, '').split(/\s+/).filter(Boolean);
  return { text: ws.join(' ').toLowerCase(), words: ws.map((w, i) => ({ w: w.toLowerCase(), c: i === ws.length - 1 ? 0.3 : 0.98 })) };
}

/**
 * Make a browser context fully offline-safe.
 * opts.stt: object or function(request) -> object, used as JSON body for POST /stt.
 */
export async function prepContext(context, opts = {}) {
  // Low graphics (the game's own "Đồ họa: Thấp" setting): pixel ratio 1, small shadow map, less grass.
  // SwiftShader renders on the CPU, so this keeps the game loop and every click fast.
  // Sự kiện theo mùa phụ thuộc ngày thật (Giáng sinh từ 15/12, Tết theo âm lịch): mặc định tắt bằng ?event=none
  // để test không đổi hành vi theo ngày chạy. Test sự kiện tự mở trang với ?event=xmas|tet.
  // Ghi lại mọi câu được đọc to (giọng máy, vì /tts trả 404) vào window.__said: bài nghe có hình chỉ đọc, không hiện chữ.
  await context.addInitScript(() => {
    try {
      const u = new URL(location.href);
      if (u.pathname.startsWith('/dino') && !u.searchParams.has('event')) {
        const q = new URLSearchParams([['event', 'none'], ...u.searchParams]);
        history.replaceState(history.state, '', u.pathname + '?' + q + u.hash);
      }
    } catch (e) {}
    window.__said = [];
    try { const sp = speechSynthesis.speak.bind(speechSynthesis); speechSynthesis.speak = ut => { window.__said.push(String(ut && ut.text || '')); return sp(ut); }; } catch (e) {}
  });
  if (opts.lowGfx !== false) await context.addInitScript(() => { try { if (!localStorage.getItem('dinoQm')) localStorage.setItem('dinoQm', 'low'); } catch (e) {} });
  await context.route(/^https:\/\/cdnjs\.cloudflare\.com\/ajax\/libs\/three\.js\/r128\/three\.min\.js/, r =>
    r.fulfill({ body: THREE, contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } }));
  await context.route(/^https:\/\/cdn\.jsdelivr\.net\/npm\/peerjs@1\.5\.5\/dist\/peerjs\.min\.js/, r =>
    r.fulfill({ body: PEER, contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } }));
  // E2E_GAME=v2: mở /dino/ nhưng trả về bản v2 (dino2/play/index.html). File này có <base href="../../dino/">
  // nên mọi đường dẫn tương đối vẫn trỏ về /dino/, và toàn bộ test của v1 chạy lại được trên v2 để đối chiếu luật chơi.
  if (V2_HTML) await context.route(u => /^\/dino\/(index\.html)?$/.test(u.pathname) && /^http:\/\/localhost/.test(u.href), r =>
    r.request().resourceType() === 'document' ? r.fulfill({ body: V2_HTML(), contentType: 'text/html; charset=utf-8' }) : r.fallback());
  // Web fonts: serve an empty stylesheet so pages don't wait on the network.
  await context.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, r =>
    r.request().url().includes('googleapis') ? r.fulfill({ body: '', contentType: 'text/css' }) : r.abort());
  await context.route(/^https:\/\/sync\.tway\.dev\//, async route => {
    const req = route.request();
    const u = new URL(req.url());
    const origin = req.headers()['origin'] || '*';
    const cors = { 'access-control-allow-origin': origin, 'access-control-allow-headers': 'content-type', 'access-control-allow-methods': 'GET,PUT,POST,OPTIONS', 'access-control-expose-headers': 'x-tts-engine' };
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
    // Workers AI is not available offline: TTS -> 404 (game falls back to speechSynthesis), STT -> canned JSON.
    if (u.pathname === '/tts') return route.fulfill({ status: 404, headers: cors, body: 'miss' });
    if (u.pathname === '/stt') {
      let body = typeof opts.stt === 'function' ? opts.stt(req) : opts.stt;
      if (!body) body = { text: '', words: [] };
      return route.fulfill({ status: 200, headers: { ...cors, 'content-type': 'application/json' }, body: JSON.stringify(body) });
    }
    try {
      const res = await route.fetch({ url: SYNC_HTTP + u.pathname + u.search });
      return route.fulfill({ response: res });
    } catch (e) {
      return route.abort();
    }
  });
  // WebSocket relay: Playwright's connectToServer() can only reach the original URL, so bridge the
  // page socket to the local Worker from Node (Node 22's WebSocket accepts an Origin header,
  // which the Worker requires).
  await context.routeWebSocket(/^wss:\/\/sync\.tway\.dev\//, ws => {
    const u = new URL(ws.url());
    const up = new WebSocket(SYNC_WS + u.pathname + u.search, { headers: { origin: opts.origin || ORIGIN } });
    const queue = [];
    let closed = false;
    up.onopen = () => { for (const m of queue.splice(0)) up.send(m); };
    up.onmessage = e => { if (!closed) ws.send(typeof e.data === 'string' ? e.data : Buffer.from(e.data)); };
    up.onclose = e => { if (!closed) { closed = true; ws.close({ code: e.code >= 3000 && e.code < 5000 ? e.code : 1000, reason: e.reason }).catch(() => {}); } };
    up.onerror = () => { if (!closed) { closed = true; ws.close({ code: 4002, reason: 'relay error' }).catch(() => {}); } };
    ws.onMessage(m => { if (up.readyState === 1) up.send(m); else if (up.readyState === 0) queue.push(m); });
    ws.onClose(() => { closed = true; try { up.close(); } catch {} });
  });
  // Article media on R2 (https://dino-media.tway.dev/<key>, also reachable as /media/<key> via the vercel.json
  // rewrite): answered by the local server's /media stub (tiny valid jpg/mp3/mp4, anything else 404).
  await context.route(/^https:\/\/dino-media\.tway\.dev\//, async route => {
    const u = new URL(route.request().url());
    try {
      const res = await route.fetch({ url: ORIGIN + '/media' + u.pathname + u.search });
      return route.fulfill({ response: res, headers: { ...res.headers(), 'access-control-allow-origin': '*' } });
    } catch (e) {
      return route.abort();
    }
  });
  // Anything else off-origin (analytics, other CDNs): block so tests never depend on the internet.
  await context.route(u => !/^(http:\/\/localhost|http:\/\/127\.0\.0\.1|data:|blob:)/.test(u.href) && !/^https:\/\/(cdnjs\.cloudflare\.com|cdn\.jsdelivr\.net|fonts\.|sync\.tway\.dev|dino-media\.tway\.dev)/.test(u.href), r => r.abort());
}

/** Collect uncaught errors on a page; call assertClean at the end. */
export function watchErrors(page) {
  const errors = [];
  page.on('pageerror', e => errors.push('pageerror: ' + (e && e.stack || e)));
  page._e2eErrors = errors;
  return errors;
}

export async function assertClean(page) {
  const errs = page._e2eErrors || [];
  let box = null;
  try { box = await page.locator('#errbox').textContent({ timeout: 500 }); } catch { /* none */ }
  expect.soft(box, 'game #errbox should not be shown').toBeNull();
  expect(errs, 'uncaught page errors').toEqual([]);
}

export const test = base.extend({
  syncOpts: [{}, { option: true }],
  context: async ({ context, syncOpts }, use) => {
    await prepContext(context, syncOpts);
    await use(context);
  },
  page: async ({ page }, use) => {
    watchErrors(page);
    await use(page);
    if (!page.isClosed()) await assertClean(page);
  },
  /** Open extra isolated players (own context = own localStorage), with the same network setup. */
  newPlayer: async ({ browser, syncOpts }, use) => {
    const made = [];
    await use(async (o = {}) => {
      const ctx = await browser.newContext({ viewport: { width: 800, height: 600 }, reducedMotion: 'reduce', ...o });
      await prepContext(ctx, syncOpts);
      const p = await ctx.newPage();
      watchErrors(p);
      made.push({ ctx, p });
      return p;
    });
    for (const { ctx, p } of made) {
      if (!p.isClosed()) await assertClean(p);
      await ctx.close();
    }
  },
});
export { expect };
