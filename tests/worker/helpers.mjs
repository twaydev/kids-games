import { SELF } from 'cloudflare:test';

export const BASE = 'https://sync.tway.dev';
export const O = 'https://kids.tway.dev';
// Mốc dữ liệu (khớp DATA_EPOCH trong cloud/worker.js): dữ liệu gửi lên phải mang mốc này
export const EP = '2026-12-11';

// Fresh valid island id per call so Durable Object state never leaks between tests.
let n = 100;
export const island = () => `kidstway-dinoisland-v${n++}`;

export function req(method, path, { body, origin = O, headers = {} } = {}) {
  const h = { ...headers };
  if (origin) h.origin = origin;
  if (body !== undefined && typeof body !== 'string') { body = JSON.stringify(body); h['content-type'] ??= 'application/json'; }
  return SELF.fetch(BASE + path, { method, headers: h, body });
}

// Opens a relay socket; returns { ws, next(ms), none(ms), close() } with a message queue.
export async function connect(room, id, origin = O) {
  const res = await SELF.fetch(`${BASE}/ws/${room}?id=${id}`, { headers: { upgrade: 'websocket', origin } });
  const ws = res.webSocket;
  if (!ws) return { res };
  const q = [], waiters = [];
  let closed = null;
  ws.addEventListener('message', e => { const m = JSON.parse(e.data); waiters.length ? waiters.shift()(m) : q.push(m); });
  ws.addEventListener('close', e => { closed = { code: e.code, reason: e.reason }; });
  ws.accept();
  const next = (ms = 2000) => q.length ? Promise.resolve(q.shift())
    : new Promise((ok, no) => {
      const w = m => { clearTimeout(t); ok(m); };
      const t = setTimeout(() => { waiters.splice(waiters.indexOf(w), 1); no(new Error('no message')); }, ms);
      waiters.push(w);
    });
  // Resolves true if nothing arrives within ms.
  const none = async (ms = 200) => { try { await next(ms); return false; } catch { return true; } };
  const send = o => ws.send(typeof o === 'string' ? o : JSON.stringify(o));
  return { res, ws, next, none, send, closed: () => closed, close: () => ws.close(1000, 'done') };
}
