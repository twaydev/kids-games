import { describe, it, expect, vi, afterEach } from 'vitest';
import { env } from 'cloudflare:test';
import worker, { parseStack, sentryEvent, perfTransaction, logItem, scrub } from '../../cloud/worker.js';
import { BASE, O } from './helpers.mjs';

const DSN = 'https://abc123@o1.ingest.de.sentry.io/4500';
let ipN = 0;
// Gọi Worker thật với env thử + ctx giả để chờ các việc chạy nền (waitUntil)
async function call(url, init = {}, over = {}) {
  const jobs = [];
  const ctx = { waitUntil: p => jobs.push(p), passThroughOnException() {} };
  const req = new Request(BASE + url, { ...init, headers: { origin: O, 'cf-connecting-ip': '10.1.0.' + (ipN++ % 250), ...(init.headers || {}) } });
  try { return await worker.fetch(req, { ...env, ...over }, ctx); }
  finally { await Promise.allSettled(jobs); }
}
// Bắt các lần gửi sang Sentry, các lần fetch khác đi tiếp như thường
function spySentry(status = 200) {
  const sent = [], real = globalThis.fetch;
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (u, init) => {
    if (String(u).includes('sentry.io')) { sent.push({ url: String(u), body: String(init.body) }); return new Response('{}', { status }); }
    return real(u, init);
  });
  return sent;
}
const envelope = b => b.trim().split('\n').map(l => JSON.parse(l));
let uniq = 0;
const err = (extra = {}) => ({ type: 'err', msg: `Uncaught TypeError: boom ${Date.now()} ${uniq++}`, src: '/dino/', line: 10, col: 5,
  stack: 'TypeError: boom\n    at draw (https://kids.tway.dev/dino/?room=abc:120:7)\n    at loop (https://kids.tway.dev/dino/:300:2)', ua: 'iPad Safari17 PWA', build: 'b42', ...extra });
const post = (o, over) => call('/log', { method: 'POST', body: JSON.stringify(o), headers: { 'content-type': 'text/plain' } }, over);

afterEach(() => vi.restoreAllMocks());

describe('parseStack', () => {
  it('reads Chrome and Firefox/Safari frames, oldest first, without query strings', () => {
    expect(parseStack('Error: x\n    at a (https://h/p.js?v=1:1:2)\n    at https://h/q.js:3:4')).toEqual([
      { function: '?', filename: 'https://h/q.js', abs_path: 'https://h/q.js', lineno: 3, colno: 4, in_app: true },
      { function: 'a', filename: 'https://h/p.js', abs_path: 'https://h/p.js', lineno: 1, colno: 2, in_app: true },
    ]);
    expect(parseStack('b@https://cdn.jsdelivr.net/three.js:5:6\n@https://h/x.js#y:7:8').map(f => [f.function, f.filename, f.in_app]))
      .toEqual([['?', 'https://h/x.js', true], ['b', 'https://cdn.jsdelivr.net/three.js', false]]);
    expect(parseStack('')).toEqual([]);
  });
});

describe('sentryEvent', () => {
  it('splits the error type, keeps build and device, has no personal fields', () => {
    const ev = sentryEvent(err({ msg: 'Uncaught TypeError: x is null' }), { environment: 'preview' });
    expect(ev.exception.values[0]).toMatchObject({ type: 'TypeError', value: 'x is null' });
    expect(ev.exception.values[0].stacktrace.frames.map(f => f.function)).toEqual(['loop', 'draw']);
    expect(ev).toMatchObject({ platform: 'javascript', environment: 'preview', release: 'dino@b42', tags: { side: 'game', ua: 'iPad Safari17 PWA' } });
    expect(ev.event_id).toMatch(/^[0-9a-f]{32}$/);
    expect(ev.user).toBeUndefined();
    expect(sentryEvent({ msg: 'Unhandled: oops', src: '/dino/', line: 3 }).exception.values[0]).toMatchObject({ type: 'Error', value: 'Unhandled: oops', stacktrace: { frames: [{ filename: '/dino/', lineno: 3 }] } });
  });
});

describe('/log → Sentry', () => {
  it('forwards an error as an envelope to the DSN host, at most 3 times per error per day', async () => {
    const sent = spySentry(), o = err();
    for (let i = 0; i < 4; i++) expect((await post(o, { SENTRY_DSN: DSN })).status).toBe(200);
    expect(sent).toHaveLength(3);
    expect(sent[0].url).toBe('https://o1.ingest.de.sentry.io/api/4500/envelope/?sentry_version=7&sentry_key=abc123&sentry_client=kids-sync%2F1.0');
    const [head, item, ev] = envelope(sent[0].body);
    expect(head).toMatchObject({ dsn: DSN, event_id: ev.event_id });
    expect(item).toEqual({ type: 'event' });
    expect(ev).toMatchObject({ environment: 'production', exception: { values: [{ type: 'TypeError' }] } });
    // Báo cáo theo ngày vẫn đếm đủ 4 lần
    const day = new Date().toISOString().slice(0, 10);
    const dump = await (await env.TTS.get(env.TTS.idFromName('tts-v1')).fetch('https://tts/logdump?day=' + day)).json();
    const e = Object.values(dump.errs).find(x => x.msg === o.msg);
    expect(e.n).toBe(4);
  });

  it('sends nothing to Sentry without SENTRY_DSN', async () => {
    const sent = spySentry();
    expect((await post(err())).status).toBe(200);
    expect((await post({ type: 'perf', load: 900, mob: 1 })).status).toBe(200);
    expect(sent).toHaveLength(0);
  });

  it('ignores a malformed DSN and still answers ok when Sentry fails', async () => {
    const sent = spySentry(500);
    expect((await post(err(), { SENTRY_DSN: 'not-a-dsn' })).status).toBe(200);
    expect(sent).toHaveLength(0);
    expect((await post(err(), { SENTRY_DSN: DSN })).status).toBe(200);
    expect(sent).toHaveLength(1);
  });
});

describe('Worker crash → Sentry', () => {
  it('reports an unexpected exception with its path, then still throws', async () => {
    const sent = spySentry();
    await expect(call('/island/kidstway-dinoisland-v1', {}, { STORE: undefined, SENTRY_DSN: DSN })).rejects.toThrow();
    // Chỉ xét sự kiện của Worker: gói gửi chậm (waitUntil) của test trước có thể rơi vào đây và làm test chập chờn
    const mine = sent.filter(x => envelope(x.body)[2]?.logger === 'worker');
    expect(mine).toHaveLength(1);
    const ev = envelope(mine[0].body)[2];
    expect(ev).toMatchObject({ logger: 'worker', tags: { side: 'worker', path: '/island/kidstway-dinoisland-v1' }, exception: { values: [{ type: 'TypeError' }] } });
  });
});

describe('scrub', () => {
  it('hides private island codes and player codes', () => {
    expect(scrub('room kidstway-dinoisland-v2-p-ABCDEF and /player/AB12-CD34 ok')).toBe('room kidstway-dinoisland-v2-p-****** and /player/****-**** ok');
    expect(sentryEvent({ msg: 'Error: bad AB12-CD34' }).exception.values[0].value).toBe('bad ****-****');
    expect(logItem('info', 'x -p-ABCDEF', { room: 'r-p-ABCDEF' }).attributes.room.value).toBe('r-p-******');
  });
});

describe('perfTransaction', () => {
  it('builds a pageload transaction with web vitals and game timings', () => {
    const tr = perfTransaction({ type: 'perf', mob: true, ttfb: 120, fcp: 800, lcp: 1500, cls: 0.05, inp: 90, dcl: 900, load: 2000, home: 2500, frame: 2600, ua: 'iPad Safari17', build: 'b42' }, { environment: 'preview' });
    expect(tr).toMatchObject({ type: 'transaction', transaction: '/dino/', environment: 'preview', release: 'dino@b42', contexts: { trace: { op: 'pageload' } }, tags: { side: 'game', device: 'mobile' } });
    expect(tr.measurements).toEqual({ ttfb: { value: 120, unit: 'millisecond' }, fcp: { value: 800, unit: 'millisecond' }, lcp: { value: 1500, unit: 'millisecond' }, inp: { value: 90, unit: 'millisecond' },
      'dino.dcl': { value: 900, unit: 'millisecond' }, 'dino.load': { value: 2000, unit: 'millisecond' }, 'dino.home': { value: 2500, unit: 'millisecond' }, 'dino.first_frame': { value: 2600, unit: 'millisecond' }, cls: { value: 0.05, unit: 'none' } });
    expect(tr.timestamp - tr.start_timestamp).toBeCloseTo(2.5, 2);
    expect(tr.contexts.trace.trace_id).toMatch(/^[0-9a-f]{32}$/);
    expect(perfTransaction({ ttfb: -1, lcp: 999999 }).measurements).toEqual({});
  });
});

describe('logItem', () => {
  it('follows the Sentry log format and keeps only simple attribute values', () => {
    const l = logItem('warn', 'tts: fallback', { n: 3, x: 1.5, ok: true, s: 'a', bad: { o: 1 }, 'bad key!': 'z' }, { environment: 'production', release: 'dino@b1' });
    expect(l).toMatchObject({ level: 'warn', body: 'tts: fallback' });
    expect(l.attributes).toEqual({ 'sentry.environment': { value: 'production', type: 'string' }, 'sentry.release': { value: 'dino@b1', type: 'string' },
      n: { value: 3, type: 'integer' }, x: { value: 1.5, type: 'double' }, ok: { value: true, type: 'boolean' }, s: { value: 'a', type: 'string' } });
    expect(logItem('loud', 'x').level).toBe('info');
  });
});

describe('/log perf and log → Sentry', () => {
  it('sends a page load as a transaction', async () => {
    const sent = spySentry();
    expect((await post({ type: 'perf', mob: 0, ttfb: 100, lcp: 1200, home: 2000, ua: 'Windows Chrome120', build: 'b9' }, { SENTRY_DSN: DSN })).status).toBe(200);
    expect(sent).toHaveLength(1);
    const [, item, tr] = envelope(sent[0].body);
    expect(item).toEqual({ type: 'transaction' });
    expect(tr).toMatchObject({ type: 'transaction', measurements: { lcp: { value: 1200 } }, tags: { device: 'desktop' } });
  });

  it('sends a game log line with its attributes', async () => {
    const sent = spySentry();
    expect((await post({ type: 'log', lv: 'warn', msg: 'online: mất kết nối tới đảo', a: { why: 'network', secs: 40 }, ua: 'iPad Safari17', build: 'b9' }, { SENTRY_DSN: DSN })).status).toBe(200);
    expect(sent).toHaveLength(1);
    const [head, item, payload] = envelope(sent[0].body);
    expect(head.event_id).toBeUndefined();
    expect(item).toEqual({ type: 'log', item_count: 1, content_type: 'application/vnd.sentry.items.log+json' });
    expect(payload.items[0]).toMatchObject({ level: 'warn', body: 'online: mất kết nối tới đảo', attributes: { why: { value: 'network' }, secs: { value: 40, type: 'integer' }, side: { value: 'game' }, 'sentry.release': { value: 'dino@b9' } } });
  });

  it('keeps side, ua and all 12 attributes of a detailed online-join log', async () => {
    const sent = spySentry();
    const a = { ms: 41000, tries: 4, trail: '0.2:host-open180 0.3:host-taken3 0.9:join-open310 7.9:noack', online: true, hidden: false, net: '4g',
      why: 'timeout', code: 1006, reason: 'x', as: 'join', secs: 0, wait: 12000 };
    expect((await post({ type: 'log', lv: 'error', msg: 'online: không vào được đảo (timeout)', a, ua: 'iPhone OS 18.1 Safari18', build: 'b9' }, { SENTRY_DSN: DSN })).status).toBe(200);
    const at = envelope(sent[0].body)[2].items[0].attributes;
    expect(at).toMatchObject({ side: { value: 'game' }, ua: { value: 'iPhone OS 18.1 Safari18' }, wait: { value: 12000, type: 'integer' }, trail: { value: a.trail }, online: { value: true, type: 'boolean' } });
    expect(Object.keys(a).every(k => k in at)).toBe(true);
  });

  it('accepts game logs without SENTRY_DSN but sends nothing', async () => {
    const sent = spySentry();
    expect((await post({ type: 'log', lv: 'info', msg: 'x' })).status).toBe(200);
    expect(sent).toHaveLength(0);
  });
});

describe('Worker logs → Sentry', () => {
  it('sends the TTS error log of a request in one envelope', async () => {
    const sent = spySentry();
    const ai = { run: async () => { throw new Error('model down'); } };
    const r = await call('/tts?t=' + encodeURIComponent('Sentry log test ' + Date.now()), {}, { AI: ai, SENTRY_DSN: DSN });
    expect(r.status).toBe(502);
    const logs = sent.flatMap(x => { const e = envelope(x.body); return e[1].type === 'log' ? e[2].items : []; });
    expect(logs).toHaveLength(1);
    expect(logs[0]).toMatchObject({ level: 'error', attributes: { side: { value: 'worker' } } });
    expect(logs[0].body).toMatch(/^tts error: aura2: model down/);
  });

  it('logs nothing to Sentry without SENTRY_DSN', async () => {
    const sent = spySentry();
    const ai = { run: async () => { throw new Error('model down'); } };
    expect((await call('/tts?t=' + encodeURIComponent('Sentry log test2 ' + Date.now()), {}, { AI: ai })).status).toBe(502);
    expect(sent).toHaveLength(0);
  });
});
