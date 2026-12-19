// Telemetry (browser side): the inline script at the top of dino/index.html reports JS errors, load
// timings / Web Vitals and important game events to https://sync.tway.dev/log, but only on the real
// hostnames (kids.tway.dev, *.vercel.app). Chromium resolves kids.tway.dev to 127.0.0.1 here and the
// pages are served by the local e2e server; every /log beacon is caught, checked and passed on to the
// local Worker (as if sent from https://kids.tway.dev) so the Worker's /log contract is checked too.
// The Worker side (storage, Sentry) is covered by tests/worker/sentry.test.mjs.
import { test, expect, SYNC_PORT } from './fixtures.mjs';
import cfg from '../playwright.config.mjs';

const PORT = +(process.env.E2E_WEB_PORT || 4173);
const HOST = `http://kids.tway.dev:${PORT}`;
const LOCAL = `http://localhost:${PORT}`;
const SYNC_HTTP = `http://127.0.0.1:${SYNC_PORT}`;

// Same browser flags as the config (fake mic, SwiftShader...), plus the hostname mapping.
const baseLaunch = cfg.use.launchOptions || {};
test.use({ launchOptions: { ...baseLaunch, args: [...(baseLaunch.args || []), '--host-resolver-rules=MAP kids.tway.dev 127.0.0.1'] } });

/**
 * Serve kids.tway.dev from the local server (the fixtures block every non-localhost URL; later routes win)
 * and collect every POST https://sync.tway.dev/log. Each payload is forwarded to the local Worker with
 * the production Origin, and the Worker's answer is kept in `status`/`reply`.
 *
 * navigator.sendBeacon is also wrapped (the Blob's text and type go to `beacons`): a beacon sent while
 * the page unloads (the perf report on pagehide) is not seen by Playwright's routing, so it is read
 * from the wrapper and NOT sent for real (it would otherwise leave for the real sync.tway.dev).
 * opts.noBeacon: sendBeacon refuses (returns false), as on browsers without it -> fetch keepalive.
 */
async function telemetry(context, page, opts = {}) {
  const sent = []; // what reached the network: { body, obj, ct, kind, method, status, reply }
  const beacons = []; // what was handed to sendBeacon: { url, type, body, unloading }
  allowThrown(page);
  await context.exposeBinding('__beaconSpy', (_src, b) => { beacons.push(b); });
  await context.addInitScript(noBeacon => {
    const B = window.Blob, parts = new WeakMap();
    window.Blob = new Proxy(B, { construct(t, a) { const b = Reflect.construct(t, a); parts.set(b, { p: a[0], type: a[1] && a[1].type }); return b; } });
    let unloading = false;
    addEventListener('pagehide', () => { unloading = true; }); // registered before the game's own listener
    const real = navigator.sendBeacon && navigator.sendBeacon.bind(navigator);
    navigator.sendBeacon = (url, data) => {
      const d = parts.get(data);
      const b = { url: String(url), type: d ? d.type : typeof data, body: d ? [].concat(d.p).join('') : String(data), unloading };
      try { window.__beaconSpy(b); } catch (e) {}
      // While unloading the binding call may not arrive: also keep it in localStorage (sync, same origin).
      if (unloading) try { localStorage.setItem('__unloadBeacons', JSON.stringify([...JSON.parse(localStorage.getItem('__unloadBeacons') || '[]'), b])); } catch (e) {}
      if (noBeacon) return false;
      return unloading ? true : real(url, data);
    };
  }, !!opts.noBeacon);
  await context.route(`${HOST}/**`, async route => {
    const u = new URL(route.request().url());
    // A same-origin script that throws (so the report has a real file name and line): /dino/__boom.js?m=msg&n=times&pad=extra x's
    if (u.pathname === '/dino/__boom.js') {
      const m = u.searchParams.get('m') + 'x'.repeat(+(u.searchParams.get('pad') || 0)), n = +(u.searchParams.get('n') || 1);
      return route.fulfill({ contentType: 'text/javascript', body: `for (let i = 0; i < ${n}; i++) setTimeout(() => { throw new Error(${JSON.stringify(m)}) }, 10 * i);\n` });
    }
    const res = await route.fetch({ url: LOCAL + u.pathname + u.search });
    await route.fulfill({ response: res });
  });
  await context.route('https://sync.tway.dev/log', async route => {
    const req = route.request();
    const body = req.postData() || '';
    const rec = { body, obj: null, ct: req.headers()['content-type'] || '', kind: req.resourceType(), method: req.method() };
    try { rec.obj = JSON.parse(body); } catch {}
    sent.push(rec);
    try {
      const res = await route.fetch({ url: SYNC_HTTP + '/log', method: 'POST', postData: body, headers: { 'content-type': rec.ct || 'text/plain', origin: 'https://kids.tway.dev' } });
      rec.status = res.status();
      rec.reply = await res.text();
      if (rec.reply.length > 200) rec.reply = (rec.reply.match(/\w*(Error|Exception)\b[^<]{0,300}/) || [rec.reply.slice(0, 300)])[0];
    } catch (e) {
      rec.status = -1;
      rec.reply = String(e);
    }
    await route.fulfill({ status: 200, body: 'ok', headers: { 'access-control-allow-origin': '*' } });
  });
  const of = t => sent.filter(s => s.obj && s.obj.type === t).map(s => s.obj);
  return { sent, beacons, errs: () => of('err'), logs: () => of('log'), perfs: () => of('perf') };
}

/** Errors thrown on purpose here must not trip the fixture's "no uncaught page errors" guard (anything else still does). */
const THROWN = /boom-|rej-test|Script error/;
function allowThrown(page) {
  const errs = page._e2eErrors;
  if (errs) Object.defineProperty(errs, 'push', { enumerable: false, value: (...a) => Array.prototype.push.apply(errs, a.filter(e => !THROWN.test(e))) });
}

/** Load /dino/__boom.js (see telemetry()) once per message, in one round trip. */
const boom = (page, msgs, n = 1, pad = 0) => page.evaluate(([msgs, n, pad]) => Promise.all(msgs.map(m => new Promise(r => {
  const s = document.createElement('script');
  s.src = '/dino/__boom.js?m=' + encodeURIComponent(m) + '&n=' + n + (pad ? '&pad=' + pad : '');
  s.onload = s.onerror = r;
  document.head.appendChild(s);
}))), [[].concat(msgs), n, pad]);

async function openHome(page, base = HOST) {
  await page.goto(base + '/dino/');
  await expect(page.locator('#load')).toHaveCount(0, { timeout: 30_000 });
  await expect(page.locator('#start')).toBeVisible();
}

/** Names and codes of the two players (localStorage.dinoPl): must never leave the device. */
const childData = page => page.evaluate(() => {
  const pl = JSON.parse(localStorage.getItem('dinoPl') || '[]');
  return pl.flatMap(p => [p.name, p.code]).filter(Boolean);
});

/** Worker contract + privacy, checked at the end of every test that sent something. */
function checkContract(sent, child = []) {
  for (const s of sent) {
    expect(s.method).toBe('POST');
    expect(s.obj, 'payload is JSON: ' + s.body.slice(0, 200)).not.toBeNull();
    expect(['err', 'perf', 'log', 'metrics']).toContain(s.obj.type);
    expect(s.body.length, 'payload under the Worker 4000-byte limit').toBeLessThan(4000);
    expect(s.ct).toMatch(/^text\/plain/); // a CORS-simple request: no preflight
    expect(typeof s.obj.ua).toBe('string');
    expect(s.obj.ua.length).toBeGreaterThan(0);
    expect(typeof s.obj.build).toBe('string');
    expect(s.status, 'local Worker accepts /log: ' + s.reply).toBe(200);
    for (const c of child) expect(s.body, 'child name/code must not be sent').not.toContain(c);
  }
}

test.afterEach(async ({ page }) => {
  // The game shows its red #errbox for the errors thrown on purpose: remove it unless another error happened.
  if (!page.isClosed() && !(page._e2eErrors || []).length) await page.evaluate(() => document.getElementById('errbox')?.remove()).catch(() => {});
});

test('errors: one report each, deduped, "Script error." ignored, rejections prefixed, max 8 per page', async ({ page, context }) => {
  const T = await telemetry(context, page);
  await openHome(page);
  const build = await page.evaluate(() => window.__BUILD);
  expect(build).toBeTruthy();

  // The same error (same message, file and line) thrown twice -> one report.
  await boom(page, 'boom-test', 2);
  await expect.poll(() => T.errs().length).toBe(1);
  const e = T.errs()[0];
  expect(e.msg).toContain('boom-test');
  expect(e.src).toBe('/dino/__boom.js?m=boom-test&n=2'); // origin stripped
  expect(e.line).toBeGreaterThan(0);
  expect(typeof e.col).toBe('number');
  expect(e.stack).toContain('boom-test');
  expect(e.ua).toMatch(/Chrome\d+/);
  expect(e.build).toBe(build);

  // Cross-origin "Script error." carries no information: ignored.
  await page.evaluate(() => dispatchEvent(new ErrorEvent('error', { message: 'Script error.' })));
  // Unhandled promise rejection.
  await page.evaluate(() => { Promise.reject(new Error('rej-test')); });
  await expect.poll(() => T.errs().length).toBe(2);
  expect(T.errs()[1].msg).toBe('Unhandled: rej-test');
  expect(T.errs().some(x => /Script error/.test(x.msg))).toBe(false);

  // 10 more distinct errors: only 8 reports in total for the page.
  await boom(page, [...Array(10).keys()].map(i => `boom-${i}`));
  await expect.poll(() => T.errs().length).toBe(8);
  await page.waitForTimeout(1000);
  expect(T.errs().length).toBe(8);
  // Scripts may run in any order: any 6 of boom-0..9 make it, the other 4 are dropped.
  const rest = T.errs().slice(2).map(x => x.msg);
  expect(new Set(rest).size).toBe(6);
  for (const m of rest) expect(m).toMatch(/^Uncaught Error: boom-\d$/);
  // Sent with navigator.sendBeacon, as a text/plain Blob holding exactly the JSON that went out.
  expect(T.sent.every(s => s.kind === 'ping')).toBe(true);
  for (const b of T.beacons) expect([b.url, b.type]).toEqual(['https://sync.tway.dev/log', 'text/plain']);
  const errBodies = l => l.map(x => x.body).filter(b => JSON.parse(b).type === 'err').sort();
  expect(errBodies(T.beacons)).toEqual(errBodies(T.sent));
  checkContract(T.sent, await childData(page));
});

// Lỗi cũ (đã sửa): __logErr không cắt msg/stack nên gói tin > 4000 byte bị Worker từ chối (413), lỗi không tới Sentry.
test('errors: a very long error message is still reported (payload cut under 4000 bytes)', async ({ page, context }) => {
  const T = await telemetry(context, page);
  await openHome(page);
  await boom(page, 'boom-long ', 1, 3000); // e.g. an error whose message quotes a big value
  await expect.poll(() => T.errs().length).toBe(1);
  expect(T.sent[0].body.length).toBeLessThan(4000);
  await expect.poll(() => T.sent[0].status).toBe(200);
});

test('__log: max 3 times per message, max 20 per page', async ({ page, context }) => {
  const T = await telemetry(context, page);
  await openHome(page);
  await page.evaluate(() => { for (let i = 0; i < 5; i++) window.__log('info', 'same message', { i }); });
  await expect.poll(() => T.logs().length).toBe(3);
  // Beacon đến mạng không theo thứ tự (CI hay đảo): xếp theo a.i trước khi so
  expect([...T.logs()].sort((x, y) => x.a.i - y.a.i)).toEqual([0, 1, 2].map(i => expect.objectContaining({ type: 'log', lv: 'info', msg: 'same message', a: { i } })));
  await page.evaluate(() => { for (let i = 0; i < 25; i++) window.__log('warn', 'distinct ' + i); });
  await expect.poll(() => T.logs().length).toBe(20);
  await page.waitForTimeout(1000);
  expect(T.logs().length).toBe(20);
  // Beacons can reach the network in any order: compare as sets. The first 17 calls are the ones sent.
  expect(T.logs().slice(3).map(l => l.msg).sort()).toEqual([...Array(17).keys()].map(i => 'distinct ' + i).sort());
  expect(T.logs()[3].a).toEqual({}); // no extra data -> empty object
  checkContract(T.sent, await childData(page));
});

test('without sendBeacon (or when it refuses) the report goes out with fetch keepalive', async ({ page, context }) => {
  const T = await telemetry(context, page, { noBeacon: true });
  await openHome(page);
  await page.evaluate(() => window.__log('info', 'fetch path'));
  await expect.poll(() => T.logs().length).toBe(1);
  expect(T.sent[0].kind).toBe('fetch');
  expect(T.beacons.length).toBe(1); // tried first, refused
  expect(T.logs()[0].msg).toBe('fetch path');
  checkContract(T.sent, await childData(page));
  await page.evaluate(() => { window.__perfSent = 1; }); // no unload report on close: fetch at unload is not routable
});

test('tts fallback (server voice missing) logs one warn and speaks with the device voice', async ({ page, context }) => {
  const T = await telemetry(context, page);
  await openHome(page);
  // The fixtures answer /tts with 404: the <audio> fails and say() falls back to speechSynthesis.
  await page.evaluate(() => say('Hello there'));
  await expect.poll(() => T.logs().length, { timeout: 15_000 }).toBe(1);
  const l = T.logs()[0];
  expect(l.lv).toBe('warn');
  expect(l.msg).toMatch(/^tts: dùng giọng của máy \((error|NotSupportedError|timeout)\)$/);
  expect(l.a).toEqual(expect.objectContaining({ online: true }));
  expect(l.msg).toContain(l.a.why);
  await expect.poll(() => page.evaluate(() => window.__said)).toContain('Hello there');
  // After a failure the server voice is skipped for 60 s: no new log for the next sentence.
  await page.evaluate(() => say('Second sentence'));
  await expect.poll(() => page.evaluate(() => window.__said)).toContain('Second sentence');
  await page.waitForTimeout(500);
  expect(T.logs().length).toBe(1);
  checkContract(T.sent, await childData(page));
});

test('perf: one report when leaving the home screen, with load timings and Web Vitals', async ({ page, context }) => {
  // Trang chủ gửi báo cáo perf sau 30 giây nếu chưa rời trang. Máy CI bận (vd chạy cùng online.spec) mất >30 giây mới tới
  // bước rời trang, nên báo cáo đi sớm qua đường 30 giây. Test này kiểm đường rời trang: kéo dài hẹn giờ 30 giây đó.
  await page.addInitScript(() => { const st = window.setTimeout; window.setTimeout = (f, ms, ...a) => st(f, ms === 30000 ? 3_600_000 : ms, ...a); });
  const T = await telemetry(context, page);
  await openHome(page);
  await expect.poll(() => page.evaluate(() => window.__perf.home || 0)).toBeGreaterThan(0);
  const child = await childData(page);
  // On the home screen (game not started) the report waits for pagehide (or 30 s).
  await page.waitForTimeout(500);
  expect(T.beacons).toEqual([]);
  await page.goto(HOST + '/robots.txt'); // leave the game (real pagehide), stay on the same origin
  // Beacons sent during unload bypass Playwright's routing: read the report from the sendBeacon wrapper.
  const unl = await page.evaluate(() => JSON.parse(localStorage.getItem('__unloadBeacons') || '[]'));
  // Rời trang gửi đúng 1 báo cáo perf, kèm 1 gói số đo (session.length) cho Sentry
  const kinds = unl.map(x => JSON.parse(x.body).type).sort();
  expect(kinds).toEqual(['metrics', 'perf']);
  const mb = unl.find(x => JSON.parse(x.body).type === 'metrics'), m = JSON.parse(mb.body);
  expect(m.items.map(i => i.n)).toContain('session.length');
  for (const i of m.items) expect(['counter', 'gauge', 'distribution']).toContain(i.t);
  const b = unl.find(x => JSON.parse(x.body).type === 'perf');
  expect(b).toEqual(expect.objectContaining({ url: 'https://sync.tway.dev/log', type: 'text/plain', unloading: true }));
  const p = JSON.parse(b.body);
  expect(p.type).toBe('perf');
  expect(p.home).toBeGreaterThan(0);
  for (const k of ['ttfb', 'dcl', 'load']) {
    expect(typeof p[k], k).toBe('number');
    expect(p[k], k).toBeGreaterThan(0);
  }
  expect(p.dcl).toBeGreaterThanOrEqual(p.ttfb);
  expect(p.load).toBeGreaterThanOrEqual(p.dcl);
  expect(p.mob).toBe(false);
  expect(p.fcp).toBeGreaterThan(0); // Chromium supports paint timing
  if (p.lcp != null) expect(p.lcp).toBeGreaterThan(0);
  if (p.cls != null) expect(p.cls).toBeGreaterThanOrEqual(0);
  // Same contract checks as for the routed requests, plus what the local Worker says about this payload.
  const res = await page.request.post(SYNC_HTTP + '/log', { data: b.body, headers: { 'content-type': 'text/plain', origin: 'https://kids.tway.dev' } });
  T.sent.push({ body: b.body, obj: p, ct: 'text/plain', kind: 'ping', method: 'POST', status: res.status(), reply: await res.text() });
  const r2 = await page.request.post(SYNC_HTTP + '/log', { data: mb.body, headers: { 'content-type': 'text/plain', origin: 'https://kids.tway.dev' } });
  T.sent.push({ body: mb.body, obj: m, ct: 'text/plain', kind: 'ping', method: 'POST', status: r2.status(), reply: await r2.text() });
  checkContract(T.sent, child);
});

test('nothing is sent from localhost', async ({ page, context }) => {
  allowThrown(page);
  const logReqs = [];
  context.on('request', r => { if (r.url().startsWith('https://sync.tway.dev/log')) logReqs.push(r.url()); });
  await openHome(page, LOCAL);
  expect(await page.evaluate(() => [typeof window.__log, typeof window.__logErr, typeof window.__perfMark])).toEqual(['undefined', 'undefined', 'undefined']);
  // The game must work without the telemetry functions (it calls them as window.__log && __log(...)).
  await page.evaluate(() => say('Hello there'));
  await page.evaluate(() => setTimeout(() => { throw new Error('boom-local'); }));
  await page.waitForTimeout(3000);
  await page.goto('about:blank');
  await page.waitForTimeout(500);
  expect(logReqs).toEqual([]);
});
