// kids-sync: lưu ảnh chụp đảo và hồ sơ từng bé của game Đảo Khủng Long.
// GET/PUT /island/:id  — ảnh chụp đảo;  GET/PUT /player/:code — hồ sơ bé (mã khôi phục).
// Mỗi đảo là một Durable Object (SQLite). Chúa đảo PUT ảnh chụp ~15 giây/lần và khi rời trang;
// chúa đảo mới hoặc người mở đảo đầu tiên GET về để khôi phục.
const ALLOW = /^https:\/\/(kids\.tway\.dev|[\w-]+\.vercel\.app)$|^http:\/\/localhost(:\d+)?$/;
const MAX_BYTES = 200_000;

export class Island {
  constructor(ctx) { this.ctx = ctx; }
  async fetch(req) {
    if (req.method === 'PUT') {
      const text = await req.text();
      if (text.length > MAX_BYTES) return new Response('too big', { status: 413 });
      let data;
      try { data = JSON.parse(text); } catch { return new Response('bad json', { status: 400 }); }
      if (!data || data.v !== 1 || typeof data.t !== 'number') return new Response('bad snapshot', { status: 400 });
      data.savedAt = Date.now();
      await this.ctx.storage.put('snap', JSON.stringify(data));
      return new Response('ok');
    }
    const snap = await this.ctx.storage.get('snap');
    return new Response(snap || 'null', { headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
  }
}

export default {
  async fetch(req, env) {
    const origin = req.headers.get('origin') || '';
    const cors = {
      'Access-Control-Allow-Origin': ALLOW.test(origin) ? origin : 'https://kids.tway.dev',
      'Access-Control-Allow-Methods': 'GET,PUT,OPTIONS',
      'Access-Control-Allow-Headers': 'content-type',
      'Vary': 'Origin',
    };
    if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
    const m = new URL(req.url).pathname.match(/^\/(island|player)\/([\w-]{1,64})$/);
    if (!m || !['GET', 'PUT'].includes(req.method)) return new Response('not found', { status: 404, headers: cors });
    if (req.method === 'PUT' && origin && !ALLOW.test(origin)) return new Response('forbidden', { status: 403, headers: cors });
    // Đảo: tên đảo; hồ sơ bé: "player:<mã>". Mỗi cái là một Durable Object riêng.
    const name = m[1] === 'island' ? m[2] : 'player:' + m[2].toUpperCase();
    const stub = env.ISLAND.get(env.ISLAND.idFromName(name));
    const res = await stub.fetch(req);
    const headers = new Headers(res.headers);
    for (const [k, v] of Object.entries(cors)) headers.set(k, v);
    return new Response(res.body, { status: res.status, headers });
  },
};
