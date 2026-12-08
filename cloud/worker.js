// kids-sync: lưu ảnh chụp đảo và hồ sơ từng bé của game Đảo Khủng Long.
// GET/PUT /island/:id  — ảnh chụp đảo;  GET/PUT /player/:code — hồ sơ bé (mã khôi phục).
// Mỗi đảo / mỗi hồ sơ là một Durable Object (SQLite) riêng.
//
// Chốt chặn chi phí và lạm dụng:
//  - Chỉ nhận ghi (PUT) từ trang của game (bắt buộc có header Origin hợp lệ).
//  - Tên đảo và mã bé phải đúng dạng; sai thì trả 404, không tạo Durable Object mới.
//  - Giới hạn kích thước: đảo 64 KB, hồ sơ 8 KB.
//  - Mỗi đảo / hồ sơ chỉ được ghi 1 lần mỗi 10 giây (quá thì 429), riêng lần đổi chương của đảo luôn được ghi.
//  - Dữ liệu không đổi so với bản đã lưu thì bỏ qua, không tốn dòng ghi.
const ALLOW = /^https:\/\/(kids\.tway\.dev|[\w-]+\.vercel\.app)$|^http:\/\/localhost(:\d+)?$/;
const ISLAND_ID = /^kidstway-dinoisland-v\d{1,3}(-p-[A-HJ-NP-Z2-9]{6})?$/; // đảo chung hoặc đảo riêng (mã 6 ký tự)
const PLAYER_ID = /^[A-Z0-9]{4}-[A-Z0-9]{4}$/;
const LIMIT = { island: 64_000, player: 8_000 };
const MIN_GAP_MS = 10_000;

export class Island {
  constructor(ctx) { this.ctx = ctx; this.last = 0; this.cache = undefined; }
  async load() {
    if (this.cache === undefined) this.cache = (await this.ctx.storage.get('snap')) || null;
    return this.cache;
  }
  async fetch(req) {
    const kind = req.headers.get('x-kind') === 'player' ? 'player' : 'island';
    if (req.method === 'PUT') {
      const text = await req.text();
      if (text.length > LIMIT[kind]) return new Response('too big', { status: 413 });
      let data;
      try { data = JSON.parse(text); } catch { return new Response('bad json', { status: 400 }); }
      if (!data || typeof data !== 'object' || data.v !== 1 || typeof data.t !== 'number') return new Response('bad data', { status: 400 });
      const old = await this.load();
      let oldCh = null;
      if (old) { try { oldCh = JSON.parse(old).ch ?? null; } catch {} }
      const chapterChange = kind === 'island' && (data.ch ?? null) !== oldCh;
      const now = Date.now();
      if (!chapterChange && now - this.last < MIN_GAP_MS) return new Response('slow down', { status: 429 });
      // So sánh nội dung (bỏ qua mốc thời gian) để không ghi lại dữ liệu giống hệt.
      const strip = o => { const c = { ...o }; delete c.t; delete c.savedAt; return JSON.stringify(c); };
      if (old) { try { if (strip(JSON.parse(old)) === strip(data)) { this.last = now; return new Response('same'); } } catch {} }
      data.savedAt = now;
      const out = JSON.stringify(data);
      await this.ctx.storage.put('snap', out);
      this.cache = out; this.last = now;
      return new Response('ok');
    }
    const snap = await this.load();
    return new Response(snap || 'null', { headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
  }
}

export default {
  async fetch(req, env) {
    const origin = req.headers.get('origin') || '';
    const okOrigin = ALLOW.test(origin);
    const cors = {
      'Access-Control-Allow-Origin': okOrigin ? origin : 'https://kids.tway.dev',
      'Access-Control-Allow-Methods': 'GET,PUT,OPTIONS',
      'Access-Control-Allow-Headers': 'content-type',
      'Vary': 'Origin',
    };
    const reply = (body, status) => new Response(body, { status, headers: cors });
    if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
    const m = new URL(req.url).pathname.match(/^\/(island|player)\/([\w-]{1,64})$/);
    if (!m || !['GET', 'PUT'].includes(req.method)) return reply('not found', 404);
    const kind = m[1];
    const id = kind === 'player' ? decodeURIComponent(m[2]).toUpperCase() : m[2];
    if (!(kind === 'island' ? ISLAND_ID : PLAYER_ID).test(id)) return reply('not found', 404);
    if (req.method === 'PUT') {
      if (!okOrigin) return reply('forbidden', 403);
      const len = Number(req.headers.get('content-length') || 0);
      if (len > LIMIT[kind]) return reply('too big', 413);
    }
    const name = kind === 'island' ? id : 'player:' + id;
    const stub = env.ISLAND.get(env.ISLAND.idFromName(name));
    const h = new Headers(req.headers); h.set('x-kind', kind);
    const fwd = new Request(req, { headers: h });
    const res = await stub.fetch(fwd);
    const headers = new Headers(res.headers);
    for (const [k, v] of Object.entries(cors)) headers.set(k, v);
    return new Response(res.body, { status: res.status, headers });
  },
};
