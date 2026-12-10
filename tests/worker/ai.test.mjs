import { describe, it, expect, vi, afterEach } from 'vitest';
import { env } from 'cloudflare:test';
import worker from '../../cloud/worker.js';
import { BASE, O } from './helpers.mjs';

const mp3 = (n = 1000, b = 7) => new Uint8Array(n).fill(b);
// Fake Workers AI: records calls; per-model handlers return what the real binding would.
function fakeAI(handlers = {}) {
  const calls = [];
  return { calls, run: async (model, input, opts) => { calls.push({ model, input, opts }); const h = handlers[model]; if (!h) throw new Error('no model ' + model); return h(input); } };
}
const aura = (n = 1000) => ({ '@cf/deepgram/aura-2-en': () => new Response(mp3(n)) });
// Calls the real worker with test env + overrides (the AI binding cannot run locally).
// Mặc định gửi từ trang game (Origin hợp lệ) và mỗi lần một IP khác để không chạm giới hạn theo IP.
let ipN = 0;
const call = (url, init = {}, over = {}) => worker.fetch(new Request(BASE + url, { ...init, headers: { origin: O, 'cf-connecting-ip': '10.0.0.' + (ipN++ % 250), ...(init.headers || {}) } }), { ...env, ...over });
let uniq = 0;
const text = () => `Hello dino number ${Date.now() % 1e6} ${uniq++}`;
const cacheKey = t => new Request(`${BASE}/tts?t=${encodeURIComponent(t.toLowerCase())}&v=4`);
const storeGet = async t => env.TTS.get(env.TTS.idFromName('tts-v1')).fetch('https://tts/?k=' + encodeURIComponent(cacheKey(t).url.split('?')[1]));

afterEach(() => vi.restoreAllMocks());

describe('/tts', () => {
  it('returns audio/mpeg from Aura 2, caches it in TtsStore and the edge cache', async () => {
    const t = text(), ai = fakeAI(aura());
    const r = await call('/tts?t=' + encodeURIComponent(t), {}, { AI: ai });
    expect(r.status).toBe(200);
    expect(r.headers.get('content-type')).toBe('audio/mpeg');
    expect(r.headers.get('x-tts-engine')).toBe('aura2');
    expect(r.headers.get('access-control-allow-origin')).toBe('*');
    expect(r.headers.get('access-control-expose-headers')).toBe('x-tts-engine');
    expect(new Uint8Array(await r.arrayBuffer())).toEqual(mp3());
    expect(ai.calls).toEqual([{ model: '@cf/deepgram/aura-2-en', input: { text: t, speaker: 'iris', encoding: 'mp3' }, opts: { returnRawResponse: true } }]);
    const s = await storeGet(t);
    expect(s.status).toBe(200);
    expect(new Uint8Array(await s.arrayBuffer())).toEqual(mp3());
    expect(await caches.default.match(cacheKey(t))).toBeTruthy();
  });

  it('second call (case-insensitive) is served from cache without AI; from TtsStore when edge cache is cold', async () => {
    const t = text();
    await call('/tts?t=' + encodeURIComponent(t), {}, { AI: fakeAI(aura()) });
    const ai2 = fakeAI(aura());
    const r2 = await call('/tts?t=' + encodeURIComponent(t.toUpperCase()), {}, { AI: ai2 });
    expect(r2.status).toBe(200);
    expect(ai2.calls).toHaveLength(0);
    await r2.arrayBuffer();
    // simulate another data centre: edge cache empty, global store has it
    await caches.default.delete(cacheKey(t));
    const r3 = await call('/tts?t=' + encodeURIComponent(t), {}, { AI: ai2 });
    expect(r3.headers.get('x-tts-engine')).toBe('store');
    expect(new Uint8Array(await r3.arrayBuffer())).toEqual(mp3());
    expect(ai2.calls).toHaveLength(0);
  });

  it('collapses whitespace before synthesis', async () => {
    const ai = fakeAI(aura());
    await call('/tts?t=' + encodeURIComponent(`  Big   red\n\tdino ${uniq++} `), {}, { AI: ai });
    expect(ai.calls[0].input.text).toBe(`Big red dino ${uniq - 1}`);
  });

  it.each([
    ['empty', ''], ['spaces only', '   '], ['too long', 'a'.repeat(221)], ['html', '<b>hi</b>'],
    ['non-ASCII', 'xin chào'], ['emoji', 'hi 🦖'], ['url-ish', 'a/b'], ['ampersand', 'a & b'],
  ])('rejects bad text (%s) with 400 and never calls AI', async (_, t) => {
    const ai = fakeAI(aura());
    const r = await call('/tts?t=' + encodeURIComponent(t), {}, { AI: ai });
    expect(r.status).toBe(400);
    expect(await r.text()).toBe('bad text');
    expect(ai.calls).toHaveLength(0);
  });

  it('accepts 220 chars and allowed punctuation', async () => {
    const ai = fakeAI(aura());
    expect((await call('/tts?t=' + encodeURIComponent(`It's "fun": yes; (no) - ok? Wow! ’${uniq++}`), {}, { AI: ai })).status).toBe(200);
    expect((await call('/tts?t=' + 'b'.repeat(219) + (uniq++ % 10), {}, { AI: ai })).status).toBe(200);
  });

  it('?s= picks a known Aura voice (separate cache entry); unknown voices are ignored', async () => {
    const t = text(), ai = fakeAI(aura());
    await call(`/tts?t=${encodeURIComponent(t)}&s=luna`, {}, { AI: ai, DEEPINFRA_KEY: 'k' });
    expect(ai.calls[0].input.speaker).toBe('luna'); // voice preview skips Kokoro even with a key
    await call(`/tts?t=${encodeURIComponent(text())}&s=evil`, {}, { AI: ai });
    expect(ai.calls[1].input.speaker).toBe('iris');
  });

  it('uses Kokoro via DeepInfra when DEEPINFRA_KEY is set (outbound fetch mocked)', async () => {
    const t = text(), ai = fakeAI(aura());
    const f = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(mp3(900, 3)));
    const r = await call('/tts?t=' + encodeURIComponent(t), {}, { AI: ai, DEEPINFRA_KEY: 'secret' });
    expect(r.headers.get('x-tts-engine')).toBe('kokoro');
    expect(new Uint8Array(await r.arrayBuffer())).toEqual(mp3(900, 3));
    expect(ai.calls).toHaveLength(0);
    const [url, init] = f.mock.calls[0];
    expect(url).toBe('https://api.deepinfra.com/v1/openai/audio/speech');
    expect(init.headers.authorization).toBe('Bearer secret');
    expect(JSON.parse(init.body)).toMatchObject({ model: 'hexgrad/Kokoro-82M', input: t, voice: 'bf_emma', response_format: 'mp3' });
  });

  it('falls back DeepInfra error -> Aura 2 empty -> Aura 1', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('quota', { status: 402 }));
    const ai = fakeAI({ ...aura(10), '@cf/deepgram/aura-1': () => new Response(mp3()) });
    const r = await call('/tts?t=' + encodeURIComponent(text()), {}, { AI: ai, DEEPINFRA_KEY: 'k' });
    expect(r.status).toBe(200);
    expect(r.headers.get('x-tts-engine')).toBe('aura1');
    expect(ai.calls.map(c => c.model)).toEqual(['@cf/deepgram/aura-2-en', '@cf/deepgram/aura-1']);
  });

  it('decodes base64 {audio} results', async () => {
    const b64 = btoa(String.fromCharCode(...mp3(600, 65)));
    const r = await call('/tts?t=' + encodeURIComponent(text()), {}, { AI: fakeAI({ '@cf/deepgram/aura-2-en': () => ({ audio: b64 }) }) });
    expect(new Uint8Array(await r.arrayBuffer())).toEqual(mp3(600, 65));
  });

  it('502 without error details when every engine fails; nothing is cached', async () => {
    const t = text();
    const ai = fakeAI({ '@cf/deepgram/aura-2-en': () => new Response('down', { status: 500 }), '@cf/deepgram/aura-1': () => { throw new Error('boom'); } });
    const r = await call('/tts?t=' + encodeURIComponent(t), {}, { AI: ai });
    expect(r.status).toBe(502);
    expect(await r.text()).toBe('tts failed');
    expect((await storeGet(t)).status).toBe(404);
  });

  it('502 "no AI binding" when neither AI nor DeepInfra is configured', async () => {
    const r = await call('/tts?t=' + encodeURIComponent(text()), {}, { AI: undefined });
    expect(r.status).toBe(502);
    expect(await r.text()).toBe('tts failed');
  });

  it('TtsStore rejects missing/oversize keys', async () => {
    const s = env.TTS.get(env.TTS.idFromName('tts-v1'));
    expect((await s.fetch('https://tts/')).status).toBe(400);
    expect((await s.fetch('https://tts/?k=' + 'a'.repeat(401))).status).toBe(400);
    expect((await s.fetch('https://tts/?k=nope')).status).toBe(404);
  });
});

describe('/stt', () => {
  const nova = { results: { channels: [{ alternatives: [{ transcript: 'hello dino', words: [{ word: 'hello', confidence: 0.98765 }, { word: 'dino', confidence: 0.4 }] }] }] } };
  const post = (body, { type = 'audio/webm', origin = O } = {}, over) =>
    call('/stt', { method: 'POST', body, headers: { 'content-type': type, ...(origin ? { origin } : {}) } }, over);

  it('returns transcript and rounded word confidences', async () => {
    const ai = fakeAI({ '@cf/deepgram/nova-3': () => nova });
    const r = await post(mp3(2000), { type: 'audio/webm;codecs=opus' }, { AI: ai });
    expect(r.status).toBe(200);
    expect(r.headers.get('content-type')).toBe('application/json');
    expect(r.headers.get('cache-control')).toBe('no-store');
    expect(r.headers.get('access-control-allow-origin')).toBe(O);
    expect(await r.json()).toEqual({ text: 'hello dino', words: [{ w: 'hello', c: 0.99 }, { w: 'dino', c: 0.4 }] });
    const c = ai.calls[0];
    expect(c.model).toBe('@cf/deepgram/nova-3');
    expect(c.input.audio.contentType).toBe('audio/webm');
    expect(c.input.language).toBe('en');
  });

  it('accepts the nested {result:{results}} shape and empty results', async () => {
    let r = await post(mp3(2000), { type: 'audio/mp4' }, { AI: fakeAI({ '@cf/deepgram/nova-3': () => ({ result: nova }) }) });
    expect((await r.json()).text).toBe('hello dino');
    r = await post(mp3(2000), {}, { AI: fakeAI({ '@cf/deepgram/nova-3': () => ({}) }) });
    expect(await r.json()).toEqual({ text: '', words: [] });
  });

  it.each([
    ['GET', () => call('/stt', { headers: { origin: O } }, { AI: fakeAI() }), 405],
    ['no origin', () => call('/stt', { method: 'POST', body: mp3(2000), headers: { 'content-type': 'audio/webm', origin: '' } }, { AI: fakeAI() }), 403],
    ['foreign origin', () => post(mp3(2000), { origin: 'https://evil.com' }, { AI: fakeAI() }), 403],
    ['no AI binding', () => post(mp3(2000), {}, { AI: undefined }), 503],
    ['text/plain', () => post(mp3(2000), { type: 'text/plain' }, { AI: fakeAI() }), 415],
    ['video/webm', () => post(mp3(2000), { type: 'video/webm' }, { AI: fakeAI() }), 415],
    ['too short (<800 B)', () => post(mp3(799), {}, { AI: fakeAI() }), 400],
    ['too long (>320 KB)', () => post(mp3(320_001), {}, { AI: fakeAI() }), 413],
  ])('rejects %s', async (_, go, status) => {
    expect((await go()).status).toBe(status);
  });

  it('502 when the model throws', async () => {
    const r = await post(mp3(2000), {}, { AI: fakeAI({ '@cf/deepgram/nova-3': () => { throw new Error('busy'); } }) });
    expect(r.status).toBe(502);
    expect(await r.text()).toBe('stt failed');
  });
});

describe('/tts chống lạm dụng', () => {
  it('chỉ trang game được tạo tiếng mới; câu đã có sẵn thì ai cũng nghe được', async () => {
    const t = text(), ai = fakeAI(aura());
    for (const origin of ['https://evil.com', '']) {
      const r = await call('/tts?t=' + encodeURIComponent(t), { headers: { origin } }, { AI: ai });
      expect(r.status).toBe(403);
    }
    expect(ai.calls).toHaveLength(0);
    expect((await call('/tts?t=' + encodeURIComponent(t), {}, { AI: ai })).status).toBe(200);
    const r = await call('/tts?t=' + encodeURIComponent(t), { headers: { origin: 'https://evil.com' } }, { AI: ai });
    expect(r.status).toBe(200);
    expect(ai.calls).toHaveLength(1);
  });

  it('giới hạn theo IP: quá 30 lần/phút thì 429, IP khác vẫn được', async () => {
    const ai = fakeAI(aura()), ip = '10.9.9.9';
    const st = [];
    for (let i = 0; i < 31; i++) st.push((await call('/tts?t=' + encodeURIComponent(text()), { headers: { 'cf-connecting-ip': ip } }, { AI: ai })).status);
    expect(st.slice(0, 30).every(x => x === 200)).toBe(true);
    expect(st[30]).toBe(429);
    expect((await call('/tts?t=' + encodeURIComponent(text()), {}, { AI: ai })).status).toBe(200);
  });

  it('trần chi phí trong ngày: vượt thì 429 và không gọi AI', async () => {
    const s = env.TTS.get(env.TTS.idFromName('tts-v1'));
    // dùng gần hết trần (150 000 ký tự) rồi thử một câu mới
    const { used, cap } = await (await s.fetch('https://tts/budget?kind=tts&n=0')).json();
    expect(cap).toBe(150_000);
    expect((await s.fetch('https://tts/budget?kind=tts&n=' + (cap - used - 10))).status).toBe(200);
    const ai = fakeAI(aura());
    const r = await call('/tts?t=' + encodeURIComponent('This sentence is longer than ten characters'), {}, { AI: ai });
    expect(r.status).toBe(429);
    expect(ai.calls).toHaveLength(0);
    expect((await s.fetch('https://tts/budget?kind=nope&n=1')).status).toBe(400);
  });
});

describe('/log', () => {
  const day = new Date().toISOString().slice(0, 10);
  const log = (body, headers = {}) => call('/log', { method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body), headers }, {});
  const dump = (key, d = day) => call('/log/dump?day=' + d, { headers: key ? { 'x-log-key': key } : {} }, { LOG_KEY: 'secret-key' });

  it('gom lỗi và thời gian tải theo ngày; chỉ ai có LOG_KEY mới đọc được', async () => {
    expect((await log({ type: 'err', msg: 'x is not defined', src: 'index.html', line: 12, ua: 'iPhone', build: 'b1' })).status).toBe(200);
    expect((await log({ type: 'err', msg: 'x is not defined', src: 'index.html', line: 12, ua: 'iPhone', build: 'b1' })).status).toBe(200);
    expect((await log({ type: 'perf', mob: 1, load: 1234, home: 999999 })).status).toBe(200);
    expect((await dump('')).status).toBe(403);
    expect((await dump('secret-kez')).status).toBe(403);
    const r = await dump('secret-key');
    expect(r.status).toBe(200);
    const L = await r.json();
    const e = Object.values(L.errs)[0];
    expect(e.n).toBe(2);
    expect(e.ua.iPhone).toBe(2);
    expect(L.perf['mobile:load']).toEqual([1234]);
    expect(L.perf['mobile:home']).toBeUndefined(); // ngoài khoảng hợp lệ
    expect((await dump('secret-key', 'bad')).status).toBe(400);
  });

  it('từ chối nguồn lạ, dữ liệu sai, quá lớn', async () => {
    expect((await log({ type: 'err' }, { origin: 'https://evil.com' })).status).toBe(403);
    expect((await log('not json')).status).toBe(400);
    expect((await log({ type: 'other' })).status).toBe(400);
    expect((await log('x'.repeat(4001))).status).toBe(413);
  });
});
