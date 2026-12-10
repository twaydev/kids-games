import { describe, it, expect, vi, afterEach } from 'vitest';
import { env } from 'cloudflare:test';
import worker, { parseStack, sentryEvent } from '../../cloud/worker.js';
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

  it('sends nothing to Sentry without SENTRY_DSN, or for load-time reports', async () => {
    const sent = spySentry();
    expect((await post(err())).status).toBe(200);
    expect((await post({ type: 'perf', load: 900, mob: 1 }, { SENTRY_DSN: DSN })).status).toBe(200);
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
    expect(sent).toHaveLength(1);
    const ev = envelope(sent[0].body)[2];
    expect(ev).toMatchObject({ logger: 'worker', tags: { side: 'worker', path: '/island/kidstway-dinoisland-v1' }, exception: { values: [{ type: 'TypeError' }] } });
  });
});
