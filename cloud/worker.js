// kids-sync: lưu ảnh chụp đảo và hồ sơ từng bé của game Đảo Khủng Long.
// GET/PUT /island/:id  — ảnh chụp đảo;  GET/PUT /player/:code — hồ sơ bé (mã khôi phục).
// GET/PUT /home/me/:code, POST /home/me/:code/(collect|feed|deco) — tổ riêng của bé;  GET /home/:hid — xem tổ (công khai).
// Mỗi đảo / mỗi hồ sơ là một Durable Object (SQLite) riêng.
//
// Chốt chặn chi phí và lạm dụng:
//  - Chỉ nhận ghi (PUT) từ trang của game (bắt buộc có header Origin hợp lệ).
//  - Tên đảo và mã bé phải đúng dạng; sai thì trả 404, không tạo Durable Object mới.
//  - Giới hạn kích thước: đảo 64 KB, hồ sơ 8 KB.
//  - Mỗi đảo / hồ sơ chỉ được ghi 1 lần mỗi 10 giây (quá thì 429), riêng lần đổi chương của đảo luôn được ghi.
//  - Dữ liệu không đổi so với bản đã lưu thì bỏ qua, không tốn dòng ghi.
// Chỉ trang của game: tên miền chính và các bản xem trước của đúng dự án kids-games trên Vercel (đuôi -twaydev)
const ALLOW = /^https:\/\/(kids\.tway\.dev|kids-games(-[a-z0-9-]+)?-twaydev\.vercel\.app)$|^http:\/\/localhost(:\d+)?$/;
// Trần chi phí AI mỗi ngày (giờ UTC) cho cả hệ thống: vượt trần thì ngừng tạo mới, game tự dùng giọng của máy
const CAP = { tts: 150_000, stt: 300 * 60 }; // tts: ký tự; stt: giây ghi âm (ước tính theo dung lượng)
const STT_MAX = 320_000; // ~15 giây ghi âm
// Đảo chung của từng chương: chương 1 giữ tên cũ, chương n là ...-cN
// MAXCH_PUB: số chương tối đa Worker nhận (game có ít chương hơn thì /rooms?n= chỉ đếm đủ số chương của game).
// Game thêm chương vượt số này thì tăng MAXCH_PUB.
const PUB = 'kidstway-dinoisland-v2', pubRoom = n => PUB + (n > 1 ? '-c' + n : ''), MAXCH_PUB = 50;
// Tên đảo: đảo chung của từng chương (chương 1 giữ tên cũ, chương n là -cN, n = 2..MAXCH_PUB) hoặc đảo riêng (mã 7 ký tự)
const ISLAND_ID = /^kidstway-dinoisland-v\d{1,3}(-c([2-9]|[1-9]\d))?(-p-[A-HJ-NP-Z2-9]{7})?$/;
const islandOk = id => { if (!ISLAND_ID.test(id)) return false; const m = id.match(/-c(\d+)/); return !m || +m[1] <= MAXCH_PUB; };
const PLAYER_ID = /^[A-Z0-9]{4}-[A-Z0-9]{4}$/;
import GUARD_WORDS from './guard-words.js';
const LIMIT = { island: 64_000, player: 8_000 };
const MIN_GAP_MS = 10_000;


// Kho tiếng đọc dùng chung toàn cầu: bộ nhớ đệm Cloudflare chỉ nằm ở từng trung tâm dữ liệu,
// nên file mp3 đã tạo được cất vào đây để mọi nơi (và bước tạo sẵn từ GitHub) dùng lại.
// Mốc dữ liệu game (khớp với E trong dino/epoch.js). Đổi giá trị là reset toàn bộ: đảo, hồ sơ bé, bảng xếp hạng
// cũ coi như không có (xoá dần khi có người đọc tới), và dữ liệu không mang mốc này bị từ chối (máy chưa cập nhật game).
const DATA_EPOCH = '2026-12-11';
export class TtsStore {
  constructor(ctx) { this.ctx = ctx; }
  async fetch(req) {
    const u = new URL(req.url);
    if (u.pathname === '/board-put' && req.method === 'POST') {
      // Bảng xếp hạng: mỗi bé một bản ghi theo mã băm (không lưu mã, không lưu tên thật)
      let o; try { o = await req.json(); } catch { return new Response('bad', { status: 400 }); }
      if (!/^[0-9a-f]{24}$/.test(o.h || '')) return new Response('bad', { status: 400 });
      await this.ctx.storage.put('b:' + o.h, { a: String(o.a).slice(0, 24), k: String(o.k || '').slice(0, 10), c: Math.max(0, Math.min(99, parseInt(o.c, 10) || 0)), lv: String(o.lv || '').slice(0, 10),
        wk: String(o.wk || ''), ws: Math.max(0, Math.min(+o.ws || 0, 21000)), sk: Math.max(0, Math.min(+o.sk || 0, 3650)), ms: Math.max(0, Math.min(+o.ms || 0, 5000)), t: Date.now(), ep: String(o.ep || '') });
      this.board = null;
      return new Response('ok');
    }
    if (u.pathname === '/board') {
      // Top 50 theo sao tuần, chuỗi ngày học, số từ đã thuộc; tính lại tối đa mỗi phút
      const wk = weekKey(), now = Date.now();
      if (!this.board || this.board.wk !== wk || now - this.board.t > 60000) {
        const ent = [...(await this.ctx.storage.list({ prefix: 'b:' })).entries()];
        const old = ent.filter(([, v]) => v.ep !== DATA_EPOCH).map(([k]) => k);
        for (let i = 0; i < old.length; i += 128) await this.ctx.storage.delete(old.slice(i, i + 128)); // bản ghi trước lần reset
        const all = ent.filter(([, v]) => v.ep === DATA_EPOCH && now - v.t < 90 * 86400000).map(([k, v]) => ({ h: k.slice(2), ...v, ws: v.wk === wk ? v.ws : 0 }));
        const top = (f) => all.filter(x => x[f] > 0).sort((a, b) => b[f] - a[f] || a.t - b.t);
        this.board = { wk, t: now, lists: { stars: top('ws'), streak: top('sk'), words: top('ms') } };
      }
      const me = u.searchParams.get('me') || '', out = { week: wk, updated: this.board.t, total: 0 };
      for (const [name, L] of Object.entries(this.board.lists)) {
        out[name] = L.slice(0, 50).map(x => ({ a: x.a, k: x.k, c: x.c || 0, lv: x.lv, v: name === 'stars' ? x.ws : name === 'streak' ? x.sk : x.ms }));
        const i = me ? L.findIndex(x => x.h === me) : -1;
        if (i >= 0) (out.me || (out.me = {}))[name] = i + 1;
        out.total = Math.max(out.total, L.length);
      }
      return new Response(JSON.stringify(out), { headers: { 'content-type': 'application/json' } });
    }
    if (u.pathname === '/log') {
      // Gom lỗi và thời gian tải theo ngày (UTC). Không lưu thông tin của bé.
      const day = new Date().toISOString().slice(0, 10), key = 'log:' + day;
      const L = (await this.ctx.storage.get(key)) || { errs: {}, perf: {} };
      let o; try { o = await req.json(); } catch { return new Response('bad', { status: 400 }); }
      const cut = (x, n) => String(x == null ? '' : x).slice(0, n);
      let fwd = false;
      if (o.type === 'err') {
        const sig = cut(o.msg, 160) + '|' + cut(o.src, 120) + ':' + (+o.line || 0);
        const e = L.errs[sig] || (Object.keys(L.errs).length < 200 ? (L.errs[sig] = { msg: cut(o.msg, 300), src: cut(o.src, 200), line: +o.line || 0, col: +o.col || 0, stack: cut(o.stack, 600), n: 0, ua: {}, b: {} }) : null);
        if (e) { e.n++; const ua = cut(o.ua, 40); e.ua[ua] = (e.ua[ua] || 0) + 1; const b = cut(o.build, 20); e.b[b] = (e.b[b] || 0) + 1; e.last = Date.now(); }
        // Gửi tiếp sang Sentry (?s=1 khi Worker có SENTRY_DSN): mỗi lỗi tối đa SENTRY_PER_ERR lần/ngày,
        // cả hệ thống tối đa SENTRY_DAY lần/ngày để không vượt 5.000 lỗi/tháng của gói miễn phí.
        if (e && u.searchParams.get('s') === '1' && e.n <= SENTRY_PER_ERR && (L.sentry || 0) < SENTRY_DAY) { L.sentry = (L.sentry || 0) + 1; fwd = true; }
      } else if (o.type === 'perf') {
        const dev = o.mob ? 'mobile' : 'desktop';
        for (const k of ['ttfb', 'dcl', 'load', 'home', 'frame']) {
          const v = +o[k]; if (!(v > 0 && v < 120000)) continue;
          const a = (L.perf[dev + ':' + k] = L.perf[dev + ':' + k] || []); if (a.length < 600) a.push(Math.round(v));
        }
        L.perf.n = (L.perf.n || 0) + 1;
        if (u.searchParams.get('s') === '1' && (L.sperf || 0) < SENTRY_PERF_DAY) { L.sperf = (L.sperf || 0) + 1; fwd = true; }
      } else if (o.type === 'metrics') {
        L.mets = (L.mets || 0) + 1;
        if (u.searchParams.get('s') === '1' && (L.smet || 0) < SENTRY_METRIC_DAY) { L.smet = (L.smet || 0) + 1; fwd = true; }
      } else if (o.type === 'log') {
        // Log của game: chỉ đếm, nội dung gửi thẳng sang Sentry (nếu có) trong trần mỗi ngày
        L.logs = (L.logs || 0) + 1;
        if (u.searchParams.get('s') === '1' && (L.slog || 0) < SENTRY_LOG_DAY) { L.slog = (L.slog || 0) + 1; fwd = true; }
      } else return new Response('bad', { status: 400 });
      await this.ctx.storage.put(key, L);
      return new Response(fwd ? 'fwd' : 'ok');
    }
    if (u.pathname === '/logdump') {
      const day = u.searchParams.get('day') || '';
      if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return new Response('bad day', { status: 400 });
      return new Response(JSON.stringify((await this.ctx.storage.get('log:' + day)) || null), { headers: { 'content-type': 'application/json' } });
    }
    if (u.pathname === '/budget') {
      // Cộng dồn lượng dùng AI trong ngày; trả 429 nếu vượt trần
      const kind = u.searchParams.get('kind'), n = Math.max(0, +u.searchParams.get('n') || 0), cap = CAP[kind];
      if (!cap) return new Response('bad kind', { status: 400 });
      const day = new Date().toISOString().slice(0, 10), key = 'b:' + kind + ':' + day;
      const used = (await this.ctx.storage.get(key)) || 0;
      if (used + n > cap) return new Response(JSON.stringify({ used, cap }), { status: 429 });
      await this.ctx.storage.put(key, used + n);
      return new Response(JSON.stringify({ used: used + n, cap }));
    }
    const k = u.searchParams.get('k') || '';
    if (!k || k.length > 400) return new Response('bad key', { status: 400 });
    if (req.method === 'PUT') { await this.ctx.storage.put('a:' + k, new Uint8Array(await req.arrayBuffer())); return new Response('ok') }
    const v = await this.ctx.storage.get('a:' + k);
    return v ? new Response(v, { headers: { 'content-type': 'audio/mpeg' } }) : new Response('miss', { status: 404 });
  }
}

export class IslandStore {
  constructor(ctx) { this.ctx = ctx; this.last = 0; this.cache = undefined; }
  async load() {
    if (this.cache === undefined) {
      let v = (await this.ctx.storage.get('snap')) || null;
      // dữ liệu trước lần reset (khác mốc): xoá luôn
      if (v) { let ep = null; try { ep = JSON.parse(v).ep; } catch {} if (ep !== DATA_EPOCH) { await this.ctx.storage.delete('snap'); v = null; } }
      this.cache = v;
    }
    return this.cache;
  }
  async fetch(req) {
    const kind = req.headers.get('x-kind') === 'player' ? 'player' : 'island';
    // Dọn túi đồ (lệnh nội bộ từ /board/items-reset). Chạy lại cùng dấu thì không làm gì, để không xoá đồ bé kiếm sau đó.
    const reset = req.headers.get('x-items-reset');
    if (req.method === 'POST' && reset) {
      const old = await this.load(); if (!old) return new Response('none');
      let d; try { d = JSON.parse(old); } catch { return new Response('bad'); }
      if (!d || typeof d !== 'object') return new Response('none');
      if (kind === 'player') { if (d.ir === reset) return new Response('same'); d.items = []; d.ir = reset; }
      else { if (d.iir === reset) return new Response('same'); d.iir = reset; (d.players || []).forEach(x => { if (x && typeof x === 'object') { x.items = []; x.ir = reset; } }); }
      const out = JSON.stringify(d); await this.ctx.storage.put('snap', out); this.cache = out;
      return new Response('reset');
    }
    if (req.method === 'PUT') {
      const text = await req.text();
      if (text.length > LIMIT[kind]) return new Response('too big', { status: 413 });
      let data;
      try { data = JSON.parse(text); } catch { return new Response('bad json', { status: 400 }); }
      if (!data || typeof data !== 'object' || data.v !== 1 || typeof data.t !== 'number') return new Response('bad data', { status: 400 });
      if (data.ep !== DATA_EPOCH) return new Response('old data', { status: 409 }); // máy còn bản game trước lần reset
      const old = await this.load();
      // Sau lần dọn túi đồ: máy còn giữ đồ cũ (chưa biết dấu dọn) gửi lên thì bỏ phần đồ đó
      if (old) { try { const o = JSON.parse(old);
        if (kind === 'player' && o.ir && data.ir !== o.ir) { data.items = []; data.ir = o.ir; }
        if (kind === 'island' && o.iir) { data.iir = o.iir;
          // chỉ các bé đã được dọn (có trong ảnh chụp lúc dọn) mà máy chưa biết dấu dọn; bé mới vào đảo giữ đồ như thường
          const done = new Set((o.players || []).filter(x => x && x.ir === o.iir).map(x => x.code || x.name));
          (Array.isArray(data.players) ? data.players : []).forEach(x => { if (x && typeof x === 'object' && x.ir !== o.iir && done.has(x.code || x.name)) { x.items = []; x.ir = o.iir; } }); }
      } catch {} }
      // Hồ sơ bé: gộp với bản đã lưu, máy gửi bản cũ không xoá phần mới hơn
      if (kind === 'player' && old) { try { data = playerMerge(JSON.parse(old), data); } catch {} }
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

// ---------- Gộp hồ sơ bé (PUT /player) ----------
// Một mã có thể chơi trên nhiều máy. Máy gửi lên bản cũ (mở lại sau nhiều ngày, gửi bù lúc có mạng) không được xoá phần
// bé đã làm ở máy khác:
// - phần chỉ tăng (huy hiệu, đồ trong túi, số câu theo từng ngày, chuỗi ngày, nhiệm vụ trong ngày) gộp lấy phần lớn hơn;
// - phần lên xuống được (sao vì có thể tiêu, tên, dáng, đồ ăn, đồ đang cất) lấy theo bản mới hơn (t lớn hơn).
const arr = x => (Array.isArray(x) ? x : []);
const num = x => (Number.isFinite(+x) ? +x : 0);
function mergeStat(a, b) {
  if (!a || typeof a !== 'object') return b; if (!b || typeof b !== 'object') return a;
  const base = num(b.n) >= num(a.n) ? b : a, d = {};
  for (const src of [a.d, b.d]) for (const [k, v] of Object.entries(src && typeof src === 'object' ? src : {})) {
    if (!/^\d{4}-\d\d-\d\d$/.test(k) || !Array.isArray(v)) continue;
    const o = d[k] || []; d[k] = v.map((x, i) => Math.max(num(x), num(o[i]))); if (o.length > v.length) d[k].push(...o.slice(v.length).map(num));
  }
  const days = Object.keys(d).sort().slice(-14), dd = {}; days.forEach(k => (dd[k] = d[k]));
  return { ...base, n: Math.max(num(a.n), num(b.n)), ok: Math.max(num(a.ok), num(b.ok)), ms: Math.max(num(a.ms), num(b.ms)), d: dd };
}
function mergeStreak(a, b) {
  if (!a || !a.last) return b; if (!b || !b.last) return a;
  const w = a.last > b.last || (a.last === b.last && num(a.n) > num(b.n)) ? a : b;
  return { ...w, best: Math.max(num(a.best), num(b.best), num(w.n)) };
}
function mergeDaily(a, b) {
  if (!a || !a.d) return b; if (!b || !b.d) return a;
  if (a.d !== b.d) return a.d > b.d ? a : b;
  const sum = q => arr(q.q).reduce((s, x) => s + num(x && x.c), 0);
  return sum(a) > sum(b) ? a : b;
}
export function playerMerge(old, d) {
  if (!old || typeof old !== 'object' || old.v !== 1) return d;
  const dNew = num(d.t) >= num(old.t), nw = dNew ? d : old;
  const out = { ...old, ...d };
  for (const k of ['name', 'lv', 'kind', 'col', 'stars', 'food', 'hid']) if (k in nw) out[k] = nw[k]; else delete out[k];
  out.t = Math.max(num(old.t), num(d.t));
  out.bd = [...new Set([...arr(old.bd), ...arr(d.bd)].filter(x => Number.isInteger(x)))].sort((x, y) => x - y);
  // đồ trong túi chỉ tăng; sau lần dọn túi (ir khác) thì không gộp đồ cũ (đã xử lý ở bước trước)
  if ((old.ir || '') === (d.ir || '')) out.items = [...new Set([...arr(d.items), ...arr(old.items)].filter(x => typeof x === 'string'))].slice(0, 80);
  out.st = mergeStat(old.st, d.st); out.sk = mergeStreak(old.sk, d.sk); out.dq = mergeDaily(old.dq, d.dq);
  for (const k of ['st', 'sk', 'dq']) if (out[k] == null) delete out[k];
  return out;
}

// ---------- Tổ riêng của từng bé (HomeStore) ----------
// Mỗi bé một tổ, là một Durable Object tên 'home:<hid>'. hid = 24 ký tự đầu của sha('home|' + mã bé), nên
// ai cũng xem được tổ qua hid (GET /home/:hid) mà không bao giờ thấy mã khôi phục; chỉ người có mã mới sửa được (/home/me/:code).
// Của cải (quả, đá quý) tự sinh theo giờ và được tính ngay khi đọc/ghi (không chạy nền). Kho ngoài (yard) là phần sau này
// người khác có thể đột kích; két (bank) là phần đã thu, an toàn. Máy bé không bao giờ ghi được yard/bank.
export const HOME = {
  rate: { fruit: [2, 4, 6, 8], gem: [0, 1, 2, 3] },            // mỗi giờ, theo cấp vườn (orchard) / mỏ (mine)
  yard: { fruit: [30, 45, 60, 80], gem: [0, 15, 25, 40] },      // sức chứa kho ngoài, theo cấp vườn / mỏ
  bank: { fruit: [40, 80, 160, 320], gem: [20, 40, 80, 160] },  // sức chứa két, theo cấp két (safe)
  bld: ['orchard', 'mine', 'safe', 'gate', 'kitchen', 'tower', 'store', 'museum'],   // các công trình, mỗi cái cấp 0..3
  // Ba nhà xây ở vòng ngoài, mỗi nhà có một ô riêng chỉ mở khi Tổ đủ cấp (xây cấp 1 cần cấp Tổ này; đã xây rồi thì nâng bình thường).
  // Nhà bếp (nấu món cho bé ăn) và Kho đồ (cất vật dụng) có tác dụng ở các bản sau; Tháp canh kéo dài khiên: +2 giờ mỗi cấp.
  // Bảo tàng huy hiệu (ô thứ tư, cấp Tổ 5): trưng huy hiệu các chương đã xong, 10/20/hết theo cấp; máy chủ giữ tối đa maxBadges số chương
  slotLv: { kitchen: 2, tower: 3, store: 4, museum: 5 }, maxBadges: 60, towerMs: 2 * 3600000,
  maxBabies: 80, maxShelf: 60,                                   // maxBabies là trần tuyệt đối (cấp Tổ 5); mỗi cấp chứa ít hơn, xem nest
  // Cấp Tổ 1..5 do máy chủ tính từ điểm Tổ = tổng cấp các công trình: điểm cần, chuồng chứa (bé), bán kính đất (m, phần client dùng ở PR đất rộng)
  nest: { pts: [0, 3, 7, 12, 18], babies: [30, 40, 50, 60, 80], r: [26, 32, 40, 48, 58] },
  gift: { fruit: 30, gem: 10 },                                  // quà mở tổ: có sẵn trong két để bé thử cho ăn, trang trí ngay
  feed: { fruit: 5, step: .1, max: 1, born: .8 },                // cho khủng long con ăn: tốn 5 quả, lớn thêm .1, tối đa 1 (lớn hẳn)
  // món ăn: berry ai cũng cho được; stew cần Nhà bếp cấp 1, cake cần cấp 2 (lớn nhanh hơn, tốn nhiều hơn). Ăn xong bé "vui" joyMs (chạy nhảy, làm việc hơn)
  dish: { berry: { fruit: 5, step: .1, k: 0 }, stew: { fruit: 12, step: .25, k: 1 }, cake: { fruit: 8, gem: 3, step: .4, k: 2 } }, joyMs: 6 * 3600000,
  // bé lớn hẳn (s = 1) đi làm ở vườn: mỗi bé 1 quả mỗi giờ (bé đang vui +50%), tối đa 10 bé làm việc
  work: { fruit: 1, joy: .5, max: 10 },
  // đồ trang trí: giá (trả từ két). roof là sơn mái nhà khủng long con, chọn một màu trong roof
  deco: { fence: { fruit: 20 }, lamp: { gem: 6 }, flag: { gem: 8 }, roof: { fruit: 15 } },
  roof: ['green', 'red', 'blue', 'purple', 'orange'],
  // đột kích: lấy tối đa 30% kho ngoài, khiên 8 giờ, mỗi bé đi cướp 3 lần/ngày, một tổ bị cướp tối đa 2 lần/ngày,
  // không cướp lại cùng tổ trong 24 giờ; đúng 2/3 câu lính gác mới vào được kho; vé có hạn 3 phút
  raid: { take: .3, babyPerDay: 1, shieldMs: 8 * 3600000, perDay: 3, hitPerDay: 2, againMs: 24 * 3600000, qn: 3, need: 2, ticketMs: 180000, log: 20, keepDays: 14, idxMax: 1000 },
  lv: ['starters', 'movers', 'flyers'],
  maxCalcMs: 7 * 86400000,                                       // mỗi lần tính tối đa 7 ngày (không tràn số)
};
const HOME_ID = /^[0-9a-f]{24}$/;
// Phòng Relay của tổ (thăm tổ online): chủ tổ nối bằng mã kết nối 'own', khách nối bằng mã ngẫu nhiên
const HOME_ROOM = /^kidstway-home-[0-9a-f]{24}$/;
// Thăm tổ bạn: tặng 3 quả từ két mình sang két bạn; mỗi bé tặng tối đa 3 lần/ngày, mỗi tổ bạn 1 lần/ngày
const HOME_GIFT = { fruit: 3, perDay: 3 };
const HOME_LIMIT = 16_000; // byte, một lần PUT tổ
// Chủ tổ có đang ở trong tổ không (kết nối 'own' còn sống ở phòng Relay của tổ): 1/0
const homeIn = async (env, hid) => { try { return (await (await env.LINK.get(env.LINK.idFromName('kidstway-home-' + hid)).fetch(new Request('https://r/', { headers: { 'x-has': 'own' } }))).text()) === '1' ? 1 : 0; } catch (e) { return 0; } };
// Gọi một tổ (hoặc danh sách tổ 'index') qua Durable Object
const homeCall = (env, hid, op, body, qs = '') => env.HOME.get(env.HOME.idFromName('home:' + hid)).fetch(new Request('https://h/' + qs, { method: body ? 'POST' : 'GET', headers: { 'x-op': op, 'x-id': hid }, body: body ? JSON.stringify(body) : undefined }));
export const homeId = async code => (await sha('home|' + String(code || '').toUpperCase())).slice(0, 24);
const clampInt = (v, lo, hi) => Math.max(lo, Math.min(hi, parseInt(v, 10) || 0));
const cleanKind = k => String(k || '').toLowerCase().replace(/[^a-z]/g, '').slice(0, 10);
// Tổ mới (chưa ghi lần nào)
export function homeNew(now = Date.now()) {
  return { v: 1, ep: DATA_EPOCH, name: '', kind: '', col: 0, babies: [], shelf: [], badges: [], bld: Object.fromEntries(HOME.bld.map(k => [k, 0])), yard: { fruit: 0, gem: 0 }, bank: { ...HOME.gift }, deco: homeDeco(), t: now };
}
export const homeDeco = d => ({ fence: d && d.fence ? 1 : 0, lamp: d && d.lamp ? 1 : 0, flag: d && d.flag ? 1 : 0, roof: d && HOME.roof.includes(d.roof) ? d.roof : 'green' });
// Cho khủng long con thứ i ăn (phải đúng loài/màu bé thấy trên máy, để không cho nhầm con khi danh sách vừa đổi). Hàm thuần.
export function homeFeed(h, i, kind, col, dish = 'berry', now = Date.now()) {
  const b = h.babies[i], c = HOME.feed, m = Object.hasOwn(HOME.dish, dish) ? HOME.dish[dish] : null;
  if (!m) return { err: 'bad' };
  if (!b || b.kind !== cleanKind(kind) || b.col !== clampInt(col, 0, 99)) return { err: 'gone' };
  if (b.s >= c.max) return { err: 'grown' };
  if (clampInt(h.bld && h.bld.kitchen, 0, 3) < m.k) return { err: 'kitchen' };
  const bank = { ...h.bank };
  for (const k of ['fruit', 'gem']) if ((bank[k] || 0) < (m[k] || 0)) return { err: 'poor' };
  for (const k of ['fruit', 'gem']) bank[k] = (bank[k] || 0) - (m[k] || 0);
  const babies = h.babies.slice(); babies[i] = { ...b, s: Math.round(Math.min(c.max, b.s + m.step) * 100) / 100, hp: now + HOME.joyMs };
  return { h: { ...h, babies, bank } };
}
// Quả mỗi giờ do bé lớn hẳn làm ra (tối đa work.max bé), tính cho khoảng bắt đầu từ mốc t
export const homeWork = (h, t = Date.now()) => (h.babies || []).filter(b => b.s >= HOME.feed.max).slice(0, HOME.work.max)
  .reduce((a, b) => a + HOME.work.fruit * (b.hp > t ? 1 + HOME.work.joy : 1), 0);
// Mua đồ trang trí (một lần là có mãi; sơn mái thì mỗi lần sơn màu khác trả tiền). Hàm thuần.
export function homeBuy(h, id, color) {
  const price = Object.hasOwn(HOME.deco, id) ? HOME.deco[id] : null, deco = homeDeco(h.deco);
  if (!price) return { err: 'bad' };
  if (id === 'roof' ? !HOME.roof.includes(color) || deco.roof === color : deco[id]) return { err: 'owned' };
  const bank = { ...h.bank };
  for (const k in price) if ((bank[k] || 0) < price[k]) return { err: 'poor' };
  for (const k in price) bank[k] -= price[k];
  return { h: { ...h, bank, deco: { ...deco, [id]: id === 'roof' ? color : 1 } } };
}
export const homeCap = b => ({
  yard: { fruit: HOME.yard.fruit[b.orchard], gem: HOME.yard.gem[b.mine] },
  bank: { fruit: HOME.bank.fruit[b.safe], gem: HOME.bank.gem[b.safe] },
});
export function homeNest(b) {
  const N = HOME.nest, pts = HOME.bld.reduce((a, k) => a + clampInt(b && b[k], 0, 3), 0);
  let i = 0; while (i + 1 < N.pts.length && pts >= N.pts[i + 1]) i++;
  return { lv: i + 1, pts, next: i + 1 < N.pts.length ? N.pts[i + 1] : 0, max: N.babies[i], r: N.r[i] };
}
export const homeRate = b => ({ fruit: HOME.rate.fruit[b.orchard], gem: HOME.rate.gem[b.mine] });
// Cộng của cải sinh ra từ mốc t tới now vào kho ngoài (không vượt sức chứa), dời mốc t. Hàm thuần: trả bản mới.
export function homeTick(h, now = Date.now()) {
  const dt = Math.max(0, Math.min(HOME.maxCalcMs, now - (h.t ?? now))) / 3600000, r = homeRate(h.bld), c = homeCap(h.bld).yard, y = {};
  r.fruit += homeWork(h, h.t ?? now);
  for (const k of ['fruit', 'gem']) y[k] = Math.max(h.yard[k] || 0, Math.min(c[k], (h.yard[k] || 0) + r[k] * dt)); // đang vượt sức chứa thì giữ, không trừ
  return { ...h, yard: y, t: Math.max(h.t || 0, now) };
}
// Thu kho ngoài vào két (không vượt sức chứa két, phần dư ở lại kho ngoài). Hàm thuần.
export function homeCollect(h) {
  const c = homeCap(h.bld).bank, yard = { ...h.yard }, bank = { ...h.bank }, got = {};
  for (const k of ['fruit', 'gem']) { const n = Math.max(0, Math.min(Math.floor(yard[k]), c[k] - Math.floor(bank[k]))); got[k] = n; yard[k] -= n; bank[k] += n; }
  return { h: { ...h, yard, bank }, got };
}
// Làm sạch phần chủ tổ được sửa; công trình mỗi lần chỉ lên tối đa 1 cấp, không cho giảm. yard/bank/t lấy từ bản đã lưu.
export function homeClean(d, old) {
  const bld = {};
  const tier = homeNest(old.bld).lv;   // ô xây mở theo cấp Tổ đã lưu (không tính cấp vừa nâng trong cùng lần gửi)
  for (const k of HOME.bld) { const o = old.bld[k] || 0, n = clampInt(d.bld && d.bld[k], 0, 3); bld[k] = n > o && (o > 0 || tier >= (HOME.slotLv[k] || 0)) ? o + 1 : o; }
  // Độ lớn do máy chủ giữ (lớn lên nhờ cho ăn): con đã có (cùng chỗ, cùng loài/màu) giữ số cũ; con mới về từ chương tối đa 0.8
  const cleanBaby = (b, o) => { const n = { kind: cleanKind(b.kind), col: clampInt(b.col, 0, 99) };
    return { ...n, ...(o && o.kind === n.kind && o.col === n.col && o.hp ? { hp: o.hp } : {}), s: o && o.kind === n.kind && o.col === n.col ? o.s : Math.round(Math.max(.2, Math.min(HOME.feed.born, +b.s || .35)) * 100) / 100 }; };
  const sent = (Array.isArray(d.babies) ? d.babies : []).filter(b => b && typeof b === 'object');
  let babies;
  // Số phiên bản bé (bv): máy chủ tăng khi bé đổi chỗ (bị bắt / bắt được). Máy gửi bản cũ (chưa thấy thay đổi) thì không được làm sống lại bé đã mất:
  // giữ danh sách của máy chủ, chỉ nhận thêm các bé mới về nằm sau phần máy đã biết (known). Máy quá cũ (không có known) thì bỏ danh sách.
  if ((d.bv | 0) !== (old.bv | 0)) babies = (old.babies || []).concat(d.known == null ? [] : sent.slice(clampInt(d.known, 0, 999)).map(b => cleanBaby(b, null))).slice(0, homeNest(bld).max);
  else babies = sent.slice(0, homeNest(bld).max).map((b, i) => cleanBaby(b, (old.babies || [])[i]));
  const shelf = (Array.isArray(d.shelf) ? d.shelf : []).filter(x => typeof x === 'string' && /^[a-z0-9]{1,16}$/.test(x)).slice(0, HOME.maxShelf);
  const badges = Array.isArray(d.badges) ? [...new Set(d.badges.map(x => clampInt(x, 0, 99)).filter(x => x > 0))].sort((a, b) => a - b).slice(0, HOME.maxBadges) : old.badges || [];
  return { ...old, bv: old.bv || 0, badges, lv: HOME.lv.includes(d.lv) ? d.lv : old.lv || 'starters', name: String(d.name || '').replace(/[<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 24), kind: cleanKind(d.kind), col: clampInt(d.col, 0, 99), babies, shelf, bld };
}
const fl = o => ({ fruit: Math.floor(o.fruit || 0), gem: Math.floor(o.gem || 0) });
// Bản cho chủ tổ (đủ mọi thứ) và bản công khai (không có két, không có gì lộ mã bé)
export const homeMe = (h, id) => ({ v: 1, ep: DATA_EPOCH, id, bv: h.bv || 0, badges: h.badges || [], raid: homeRaidMe(h), lv: h.lv || 'starters', name: h.name, kind: h.kind, col: h.col, babies: h.babies, shelf: h.shelf, bld: h.bld, nest: homeNest(h.bld), deco: homeDeco(h.deco), yard: fl(h.yard), bank: fl(h.bank), cap: homeCap(h.bld), rate: (r => ({ ...r, fruit: r.fruit + homeWork(h, h.t ?? Date.now()) }))(homeRate(h.bld)), t: h.t,
  work: (h.babies || []).filter(b => b.s >= HOME.feed.max).slice(0, HOME.work.max).length });
export const homePub = (h, id, now = Date.now()) => ({ v: 1, id, badges: h.badges || [], name: h.name, kind: h.kind, col: h.col, lv: h.lv || 'starters', babies: h.babies, shelf: h.shelf, bld: h.bld, nest: homeNest(h.bld), deco: homeDeco(h.deco), yard: fl(h.yard), t: h.t,
  shield: Math.max(0, ((h.def && h.def.shield) || 0) - now), full: raidDayN(h.def, now) >= HOME.raid.hitPerDay });
const raidDayN = (o, now) => (o && o.day === vnDay(now) ? o.n : 0);
// Phần đột kích chủ tổ thấy: còn mấy lượt hôm nay, nhật ký ai đã ghé tổ mình (kèm có Đòi lại được không), khiên
export const homeRaidMe = (h, now = Date.now()) => ({
  left: Math.max(0, HOME.raid.perDay - raidDayN(h.raid, now)), shield: Math.max(0, ((h.def && h.def.shield) || 0) - now),
  log: ((h.def && h.def.log) || []).map(e => ({ ...e, back: e.got && !e.baby && !e.back && now - e.t < HOME.raid.againMs ? 1 : 0, used: e.back ? 1 : 0 })),
});
// Chọn 3 câu lính gác: từ vựng (gợi ý -> chọn từ) ở cấp lv, 4 phương án. Trả câu (không đáp án) và đáp án riêng.
export function raidQs(lv, rnd = Math.random) {
  const V = GUARD_WORDS[lv] || GUARD_WORDS.starters, pick = [], idx = [...V.keys()];
  for (let i = idx.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [idx[i], idx[j]] = [idx[j], idx[i]]; }
  for (const i of idx.slice(0, HOME.raid.qn)) {
    const [w, d] = V[i], o = idx.filter(j => j !== i && V[j][0] !== w).slice(0, 40);
    const wrong = []; while (wrong.length < 3 && o.length) { const k = Math.floor(rnd() * o.length); wrong.push(V[o.splice(k, 1)[0]][0]); }
    const opts = [w, ...wrong]; for (let k = opts.length - 1; k > 0; k--) { const j = Math.floor(rnd() * (k + 1)); [opts[k], opts[j]] = [opts[j], opts[k]]; }
    pick.push({ q: d, opts, ans: w });
  }
  return { qs: pick.map(({ q, opts }) => ({ q, opts })), ans: pick.map(x => x.ans) };
}
// Kẻ cướp: kiểm lượt và tạo vé (đáp án giữ ở máy chủ). Hàm thuần: trả { h, ticket } hoặc { err }.
export function raidStart(h, { target, rev, qs, ans, id }, now = Date.now()) {
  const R = HOME.raid, raid = { ...(h.raid || {}) }, hit = { ...(raid.hit || {}) };
  for (const k in hit) if (now - hit[k] > R.againMs) delete hit[k];
  let logI = -1;
  if (rev) { logI = ((h.def && h.def.log) || []).findIndex(e => e.hid === target && e.got && !e.baby && !e.back && now - e.t < R.againMs); if (logI < 0) return { err: 'norev' }; }
  else {
    if (raidDayN(raid, now) >= R.perDay) return { err: 'tired' };
    if (hit[target]) return { err: 'again' };
  }
  const ticket = { id, target, rev: rev ? 1 : 0, logI, ans, got: ans.map(() => -1), exp: now + R.ticketMs };
  return { h: { ...h, raid: { ...raid, hit, t: ticket } }, ticket: { id, qs } };
}
// Kẻ cướp trả lời câu n (mỗi câu một lần): trả đáp án đúng để máy bé hiện đúng/sai
export function raidAnswer(h, { id, n, k }, now = Date.now()) {
  const t = h.raid && h.raid.t;
  if (!t || t.id !== id || now > t.exp) return { err: 'ticket' };
  if (!(n >= 0 && n < t.ans.length) || t.got[n] !== -1) return { err: 'done' };
  const got = t.got.slice(); got[n] = typeof k === 'string' && k === t.ans[n] ? 1 : 0;
  return { h: { ...h, raid: { ...h.raid, t: { ...t, got } } }, ans: t.ans[n], ok: !!got[n] };
}
// Kết thúc: đếm câu đúng, tính lượt, xoá vé. Trả { h, win, ok, target, rev }.
export function raidEnd(h, { id }, now = Date.now()) {
  const t = h.raid && h.raid.t, R = HOME.raid;
  if (!t || t.id !== id || now > t.exp + 60000) return { err: 'ticket' };
  const ok = t.got.filter(x => x === 1).length, win = ok >= R.need, raid = { ...h.raid, t: null, hit: { ...(h.raid.hit || {}), [t.target]: now } };
  let def = h.def;
  if (t.rev) { const log = def.log.slice(); if (log[t.logI]) log[t.logI] = { ...log[t.logI], back: 1 }; def = { ...def, log }; }
  else { const d = vnDay(now); raid.day = d; raid.n = raidDayN(h.raid, now) + 1; }
  return { h: { ...h, raid, def }, win, ok, target: t.target, rev: t.rev };
}
// Tổ bị đột kích: thắng thì lấy 30% kho ngoài (làm tròn xuống), bật khiên 8 giờ nếu mất gì; thua thì chủ tổ được +1 đá quý.
// Thắng còn bắt được MỘT khủng long con (ngẫu nhiên, mãi mãi, không Đòi lại) nếu: không phải lượt Đòi lại của của cải, tổ bị cướp còn từ 2 bé trở lên
// (không bao giờ cướp bé cuối cùng), hôm nay chưa mất bé nào, và kẻ cướp còn chỗ trong chuồng (room).
export function raidHit(h, { win, hid, name, kind, col, rev, room }, now = Date.now(), rnd = Math.random) {
  const R = HOME.raid, def = { ...(h.def || {}) }, day = vnDay(now);
  if (!rev && ((def.shield || 0) > now || raidDayN(def, now) >= R.hitPerDay)) win = false;
  const got = { fruit: 0, gem: 0 }, yard = { ...h.yard }, bank = { ...h.bank };
  if (win) for (const k of ['fruit', 'gem']) { got[k] = Math.floor(Math.floor(yard[k] || 0) * R.take); yard[k] -= got[k]; }
  else bank.gem = Math.min(homeCap(h.bld).bank.gem, (bank.gem || 0) + 1);
  def.n = raidDayN(def, now) + 1; def.day = day;
  let babies = h.babies, baby = null, bv = h.bv || 0;
  if (win && !rev && room && (h.babies || []).length >= 2 && def.babyDay !== day) {
    const i = Math.min(h.babies.length - 1, Math.floor(rnd() * h.babies.length));
    baby = h.babies[i]; babies = h.babies.filter((_, j) => j !== i); def.babyDay = day; bv++;
  }
  if (got.fruit || got.gem || baby) def.shield = now + R.shieldMs + (clampInt(h.bld && h.bld.tower, 0, 3)) * HOME.towerMs;
  def.log = [{ t: now, hid, name: String(name || '').slice(0, 24), kind: cleanKind(kind), col: clampInt(col, 0, 99), got: win ? got : null, ...(baby ? { baby: { kind: baby.kind, col: baby.col } } : {}) }, ...(def.log || [])].slice(0, R.log);
  return { h: { ...h, yard, bank, def, babies, bv }, got, win, baby };
}
// Kẻ cướp nhận của: vào két tới sức chứa, phần dư để ở kho ngoài
export function raidGain(h, got, baby) {
  const c = homeCap(h.bld).bank, bank = { ...h.bank }, yard = { ...h.yard };
  for (const k of ['fruit', 'gem']) { const n = clampInt(got && got[k], 0, 1e6), room = Math.max(0, c[k] - (bank[k] || 0)), a = Math.min(n, room); bank[k] = (bank[k] || 0) + a; yard[k] = (yard[k] || 0) + n - a; }
  let babies = h.babies, bv = h.bv || 0;
  if (baby && baby.kind && (h.babies || []).length < homeNest(h.bld).max) { babies = [...h.babies, { kind: cleanKind(baby.kind), col: clampInt(baby.col, 0, 99), s: Math.round(Math.max(.2, Math.min(HOME.feed.max, +baby.s || .35)) * 100) / 100, ...(baby.hp ? { hp: +baby.hp || 0 } : {}) }]; bv++; }
  return { ...h, bank, yard, babies, bv };
}
// Chuyển bé không tới nơi (kẻ cướp lỡ không nhận được): trả bé về tổ bị cướp, tính lại lượt trong ngày
export function raidBack(h, { baby }) {
  const def = { ...(h.def || {}) }; delete def.babyDay;
  return { h: { ...h, def, babies: [...h.babies, { kind: cleanKind(baby.kind), col: clampInt(baby.col, 0, 99), s: Math.round(Math.max(.2, Math.min(HOME.feed.max, +baby.s || .35)) * 100) / 100, ...(baby.hp ? { hp: +baby.hp || 0 } : {}) }], bv: (h.bv || 0) + 1 } };
}
// Người tặng: kiểm két và lượt tặng, trừ quả. Trả { h } hoặc { err }.
export function giftPay(h, { target }, now = Date.now()) {
  const G = HOME_GIFT, g = { ...(h.gift || {}) }, day = vnDay(now);
  if (g.day !== day) { g.day = day; g.n = 0; g.to = []; }
  if ((h.bank.fruit || 0) < G.fruit) return { err: 'poor' };
  if (g.n >= G.perDay) return { err: 'gifts' };
  if ((g.to || []).includes(target)) return { err: 'gave' };
  return { h: { ...h, bank: { ...h.bank, fruit: h.bank.fruit - G.fruit }, gift: { day, n: g.n + 1, to: [...(g.to || []), target] } } };
}
// Tặng không tới nơi (tổ bạn đã mất): trả lại quả và lượt
export function giftBack(h, { target }) {
  const g = h.gift || {}, to = (g.to || []).filter(x => x !== target);
  return { h: { ...raidGain(h, { fruit: HOME_GIFT.fruit }), gift: { ...g, n: Math.max(0, (g.n || 0) - 1), to } } };
}
// Tổ nhận quà: cộng vào két (đầy thì ra kho ngoài), ghi nhật ký
export function giftGot(h, { hid, name, kind, col }, now = Date.now()) {
  const def = { ...(h.def || {}) }, gift = { fruit: HOME_GIFT.fruit };
  def.log = [{ t: now, hid, name: String(name || '').slice(0, 24), kind: cleanKind(kind), col: clampInt(col, 0, 99), gift }, ...(def.log || [])].slice(0, HOME.raid.log);
  return { h: { ...raidGain(h, gift), def }, gift };
}

export class HomeStore {
  constructor(ctx) { this.ctx = ctx; this.last = 0; this.cache = undefined; }
  async load() {
    if (this.cache === undefined) {
      let v = (await this.ctx.storage.get('home')) || null;
      if (v && v.ep !== DATA_EPOCH) { await this.ctx.storage.delete('home'); v = null; } // trước lần reset dữ liệu: xoá
      this.cache = v;
    }
    return this.cache;
  }
  async save(h) { await this.ctx.storage.put('home', h); this.cache = h; }
  // Worker gọi vào với x-op (me | put | collect | feed | deco | pub) và x-id (hid). Đối tượng không biết mã bé.
  async fetch(req) {
    const op = req.headers.get('x-op') || 'pub', id = req.headers.get('x-id') || '', now = Date.now();
    const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
    const saved = await this.load();
    if (op === 'pub') return json(saved ? homePub(homeTick(saved, now), id, now) : null);
    if (op === 'reg' || op === 'list') return this.index(op, req, now);
    if (op.startsWith('r')) return this.raid(op, req, saved, id, now, json);
    const cur = homeTick(saved || homeNew(now), now);
    if (op === 'me') return json(homeMe(cur, id));
    if (op === 'collect') {
      if (!saved) return json({ ...homeMe(cur, id), got: { fruit: 0, gem: 0 } });
      const { h, got } = homeCollect(cur);
      if (got.fruit || got.gem) await this.save(h);
      return json({ ...homeMe(h, id), got });
    }
    if (op === 'feed' || op === 'deco') {
      // cho ăn / mua trang trí: tiêu của trong két, máy chủ tự trừ; mỗi lần cách nhau ít nhất 2 giây
      if (!saved) return json({ ...homeMe(cur, id), err: 'gone' });
      if (now - (this.lastBuy || 0) < 2000) return new Response('slow down', { status: 429 });
      let d; try { d = JSON.parse(await req.text()); } catch { return new Response('bad json', { status: 400 }); }
      if (!d || typeof d !== 'object') return new Response('bad data', { status: 400 });
      const r = op === 'feed' ? homeFeed(cur, clampInt(d.i, 0, HOME.maxBabies), d.kind, d.col, String(d.dish || 'berry'), now) : homeBuy(cur, String(d.id || ''), String(d.c || ''));
      if (r.err) return json({ ...homeMe(cur, id), err: r.err });
      this.lastBuy = now; await this.save(r.h);
      return json(homeMe(r.h, id));
    }
    if (op === 'put') {
      const text = await req.text();
      if (text.length > HOME_LIMIT) return new Response('too big', { status: 413 });
      let d; try { d = JSON.parse(text); } catch { return new Response('bad json', { status: 400 }); }
      if (!d || typeof d !== 'object' || d.v !== 1) return new Response('bad data', { status: 400 });
      if (d.ep !== DATA_EPOCH) return new Response('old data', { status: 409 }); // máy còn bản game trước lần reset
      if (now - this.last < MIN_GAP_MS) return new Response('slow down', { status: 429 });
      const h = homeClean(d, cur), key = o => JSON.stringify([o.name, o.kind, o.col, o.babies, o.shelf, o.bld, o.badges]);
      this.last = now;
      if (saved && key(h) === key(saved)) return json(homeMe(cur, id)); // không đổi: không tốn dòng ghi
      await this.save(h);
      return json(homeMe(h, id));
    }
    return new Response('bad op', { status: 400 });
  }
  // Đột kích (Worker điều phối giữa tổ kẻ cướp và tổ bị cướp): rstart / rans / rend ở tổ kẻ cướp, rhit ở tổ bị cướp, rgain ở tổ kẻ cướp
  async raid(op, req, saved, id, now, json) {
    if (!saved) return json({ err: 'nohome' });
    let d; try { d = await req.json(); } catch { return new Response('bad json', { status: 400 }); }
    const cur = homeTick(saved, now);
    const f = { rstart: raidStart, rans: raidAnswer, rend: raidEnd, rhit: raidHit, rbback: raidBack, rgpay: giftPay, rgback: giftBack, rggot: giftGot };
    if (op === 'rgain') { const h = raidGain(cur, d.got, d.baby); await this.save(h); return json(homeMe(h, id)); }
    if (!f[op]) return new Response('bad op', { status: 400 });
    const r = f[op](cur, d, now);
    if (r.err) return json({ err: r.err });
    await this.save(r.h);
    const { h, ...rest } = r;
    return json(op === 'rhit' || op === 'rggot' || op === 'rbback' ? rest : { ...rest, me: op === 'rstart' || op === 'rans' ? undefined : homeMe(h, id) });
  }
  // Danh sách tổ để ghép cặp (một đối tượng chung 'home:index'): hid -> [tên, loài, màu, lần cuối vào tổ]
  async index(op, req, now) {
    const R = HOME.raid, idx = (await this.ctx.storage.get('idx')) || {};
    if (op === 'reg') {
      const d = await req.json().catch(() => null); if (!d || !HOME_ID.test(d.hid)) return new Response('bad', { status: 400 });
      idx[d.hid] = [String(d.name || '').slice(0, 24), cleanKind(d.kind), clampInt(d.col, 0, 99), now];
      const ks = Object.keys(idx);
      for (const k of ks) if (now - idx[k][3] > R.keepDays * 86400000) delete idx[k];
      const left = Object.keys(idx); if (left.length > R.idxMax) left.sort((a, b) => idx[a][3] - idx[b][3]).slice(0, left.length - R.idxMax).forEach(k => delete idx[k]);
      await this.ctx.storage.put('idx', idx);
      return new Response('ok');
    }
    const not = new URL(req.url).searchParams.get('not') || '', ks = Object.keys(idx).filter(k => k !== not && now - idx[k][3] <= R.keepDays * 86400000);
    ks.sort((a, b) => idx[b][3] - idx[a][3]);   // tổ vừa có chủ ghé lên trước (bé đang chơi); khiên + giới hạn 2 lần/ngày tự xoay vòng
    return new Response(JSON.stringify(ks.slice(0, 12)), { headers: { 'content-type': 'application/json' } });
  }
}

// ---------- Relay: kết nối chơi online qua WebSocket (thay cho WebRTC/PeerJS) ----------
// Mỗi đảo là một Durable Object. Trình duyệt nối wss://sync.tway.dev/ws/<tên đảo>?id=<mã kết nối>.
// Durable Object chỉ làm "tổng đài": nhận tin {op, to, ...} và chuyển cho đúng người theo mã kết nối.
// Dùng WebSocket Hibernation: khi cả đảo im lặng thì Durable Object ngủ, không tính thời gian chạy.
const PEER_ID = /^[\w-]{1,80}$/;
const ROOM_CAP = 24;          // tối đa số kết nối một đảo (10 người chơi + dư cho lúc kết nối lại)
const STALE_MS = 20_000;      // kết nối im quá 20 giây coi như đã chết, nhường mã cho người khác
const MSG_MAX = 32_000;       // tin lớn nhất (byte)
export class IslandRelay {
  constructor(ctx, env = {}) {
    this.ctx = ctx;
    this.staleMs = +env.RELAY_STALE_MS || STALE_MS; // test có thể rút ngắn
    // Ping giữ kết nối được trả lời tự động, không đánh thức Durable Object.
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('{"op":"ping"}', '{"op":"pong"}'));
  }
  seen(ws) {
    const a = ws.deserializeAttachment() || {};
    const auto = this.ctx.getWebSocketAutoResponseTimestamp(ws);
    return Math.max(a.t || 0, auto ? auto.getTime() : 0);
  }
  async fetch(req) {
    // Đếm số bạn đang ở đảo (lệnh nội bộ từ /rooms): chỉ tính kết nối còn sống
    const has = req.headers.get('x-has');
    if (has) { const now = Date.now(); return new Response(this.live(has).some(w => now - this.seen(w) < this.staleMs) ? '1' : '0'); }
    if (req.headers.get('x-count')) { const now = Date.now(); return new Response(String(this.live().filter(w => now - this.seen(w) < this.staleMs).length)); }
    const id = new URL(req.url).searchParams.get('id') || '';
    if (!PEER_ID.test(id)) return new Response('bad id', { status: 400 });
    const now = Date.now();
    let taken = false, age = 0;
    for (const w of this.live(id)) {
      const a = now - this.seen(w);
      if (a < this.staleMs) { taken = true; age = Math.max(age, a); }
      else this.retire(w);
    }
    const full = !taken && this.live().length >= ROOM_CAP;
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    if (taken || full) {
      server.accept();
      // age: chủ mã đã im bao lâu (ms), để máy khách ghi log chẩn đoán
      server.send(JSON.stringify(taken ? { op: 'taken', age } : { op: 'roomfull' }));
      server.close(4001, taken ? 'taken' : 'full');
      return new Response(null, { status: 101, webSocket: client });
    }
    this.ctx.acceptWebSocket(server, [id]);
    server.serializeAttachment({ id, t: now });
    server.send(JSON.stringify({ op: 'open', id }));
    return new Response(null, { status: 101, webSocket: client });
  }
  webSocketMessage(ws, msg) {
    if (typeof msg !== 'string' || msg.length > MSG_MAX) return;
    let o; try { o = JSON.parse(msg); } catch { return; }
    const a = ws.deserializeAttachment() || {};
    const now = Date.now();
    if (now - (a.t || 0) > 5000) { a.t = now; ws.serializeAttachment(a); }
    if (!o || typeof o.to !== 'string') return;
    // Lời xin vào (conn) chỉ chuyển cho kết nối còn sống: máy giữ mã đã im quá lâu (tab bị iPhone cho ngủ, mất mạng)
    // thì cho nghỉ luôn và trả nopeer, để người xin vào tự lên làm chủ thay vì chờ mãi một máy không trả lời.
    let tgt;
    for (const w of this.live(o.to)) {
      if (o.op === 'conn' && now - this.seen(w) >= this.staleMs) { this.retire(w); continue; }
      if (!tgt || this.seen(w) > this.seen(tgt)) tgt = w;
    }
    if (!tgt) { if (o.op === 'conn') ws.send(JSON.stringify({ op: 'nopeer', cid: o.cid, id: o.to })); return; }
    o.from = a.id; delete o.to;
    try { tgt.send(JSON.stringify(o)); } catch {}
  }
  // Socket đã đóng/lỗi vẫn có thể còn trong danh sách một lúc: luôn lọc theo cờ 'gone'.
  live(tag) { return this.ctx.getWebSockets(tag).filter(w => !(w.deserializeAttachment() || {}).gone); }
  webSocketClose(ws, code) { this.gone(ws); try { ws.close(code === 1005 ? 1000 : code, 'bye'); } catch {} }
  webSocketError(ws) { this.gone(ws); try { ws.close(1011, 'error'); } catch {} }
  // Đóng một kết nối đã chết. Máy đang ngủ không trả lời bắt tay đóng nên socket có thể còn trong getWebSockets()
  // một lúc lâu: đánh dấu 'gone' trước, để nó không còn giữ mã đảo hay nhận lời xin vào của người khác.
  retire(ws) { this.gone(ws); try { ws.close(4000, 'stale'); } catch {} }
  gone(ws) {
    const a = ws.deserializeAttachment() || {};
    if (!a.id || a.gone) return;
    a.gone = 1; try { ws.serializeAttachment(a); } catch {}
    const out = JSON.stringify({ op: 'gone', id: a.id });
    for (const w of this.live()) if (w !== ws) try { w.send(out); } catch {}
  }
}

// Kết quả AI có thể là base64 ({audio}), ReadableStream, ArrayBuffer hoặc Uint8Array
async function toBytes(o) {
  if (!o) return null;
  if (o instanceof Uint8Array) return o;
  if (o instanceof ArrayBuffer) return new Uint8Array(o);
  if (o instanceof ReadableStream) return new Uint8Array(await new Response(o).arrayBuffer());
  const b64 = o.audio || (o.result && o.result.audio);
  if (typeof b64 === 'string') return Uint8Array.from(atob(b64), c => c.charCodeAt(0));
  return null;
}

// ---- Sentry (gói Developer miễn phí) --------------------------------------------------------------
// Không dùng SDK: Worker tự dựng "envelope" và gửi thẳng tới Sentry khi đã đặt secret SENTRY_DSN.
// Chỉ gửi thông điệp lỗi, stack, loại máy/trình duyệt và bản build. Không có tên, mã của bé hay IP
// của máy bé (Sentry chỉ thấy IP của Cloudflare).
const SENTRY_PER_ERR = 3, SENTRY_DAY = 150; // 150/ngày x 31 = 4.650 < 5.000 lỗi/tháng
// Hiệu năng (span, 5 triệu/tháng) và log (5 GB/tháng) còn rộng: trần theo ngày chỉ để chặn lúc bị spam
const SENTRY_PERF_DAY = 5000, SENTRY_LOG_DAY = 5000;
// Metric (Application Metrics, 5 GB/tháng ≈ hàng chục triệu số đo): mỗi gói của game tối đa 40 số đo
const SENTRY_METRIC_DAY = 10000, METRIC_TYPES = ['counter', 'gauge', 'distribution'];
const METRIC_UNITS = ['', 'none', 'millisecond', 'second', 'minute', 'byte', 'percent', 'ratio'];
const WORKER_SAMPLE = 0.1; // 10% request /tts, /stt, /island, /player, /home được ghi thành transaction
// Che mã đảo riêng (-p-XXXXXXX) và mã bé (XXXX-XXXX) trước khi gửi bất cứ thứ gì sang Sentry
export const scrub = x => String(x == null ? '' : x).replace(/-p-[A-HJ-NP-Z2-9]{7}\b/g, '-p-*******').replace(/\b[A-Z0-9]{4}-[A-Z0-9]{4}\b/g, '****-****');
const hex = n => { const b = new Uint8Array(n); crypto.getRandomValues(b); return [...b].map(x => x.toString(16).padStart(2, '0')).join(''); };
const envName = origin => /\.vercel\.app$/.test(origin) ? 'preview' : /^http:\/\/localhost/.test(origin) ? 'local' : 'production';

// Tách stack (Chrome: "at f (url:1:2)", Firefox/Safari: "f@url:1:2") thành frame cho Sentry, cũ nhất trước
export function parseStack(stack) {
  const frames = [];
  for (const raw of String(stack || '').split('\n')) {
    const s = raw.trim();
    const m = s.match(/^at (?:(.+?) \()?(.+?):(\d+):(\d+)\)?$/) || s.match(/^(.*?)@(.+?):(\d+):(\d+)$/);
    if (!m) continue;
    const file = m[2].replace(/[?#].*$/, '');
    frames.push({ function: m[1] || '?', filename: file, abs_path: file, lineno: +m[3], colno: +m[4], in_app: !/cdn|unpkg|jsdelivr|cdnjs|peerjs/.test(file) });
  }
  return frames.slice(0, 50).reverse();
}

export function sentryEvent(o, { side = 'game', environment = 'production', path } = {}) {
  const cut = (x, n) => String(x == null ? '' : x).slice(0, n);
  const msg = scrub(cut(o.msg, 500)), m = msg.match(/^(?:Uncaught )?(?:Unhandled: )?((?:[A-Z][\w$]*)?(?:Error|Exception)): ([\s\S]*)$/);
  const frames = parseStack(scrub(o.stack));
  if (!frames.length && o.src) frames.push({ function: '?', filename: cut(o.src, 200), lineno: +o.line || 0, colno: +o.col || 0, in_app: true });
  const ev = {
    event_id: crypto.randomUUID().replace(/-/g, ''),
    timestamp: Date.now() / 1000,
    platform: 'javascript',
    level: 'error',
    logger: side,
    environment,
    exception: { values: [{ type: m ? m[1] : 'Error', value: m ? m[2] : msg, ...(frames.length ? { stacktrace: { frames } } : {}), mechanism: { type: side === 'worker' ? 'worker' : 'onerror', handled: false } }] },
    tags: { side, ua: cut(o.ua, 40) || '?' },
  };
  if (o.build) ev.release = 'dino@' + cut(o.build, 20);
  if (path) ev.tags.path = scrub(cut(path, 60));
  return ev;
}

// Một lần tải trang của game -> "pageload transaction" kèm số đo, để trang Web Vitals của Sentry chấm điểm
export function perfTransaction(o, { environment = 'production' } = {}) {
  const cut = (x, n) => String(x == null ? '' : x).slice(0, n);
  const ms = k => { const v = +o[k]; return v > 0 && v < 120000 ? Math.round(v) : null; };
  const M = {};
  for (const [k, name] of [['ttfb', 'ttfb'], ['fcp', 'fcp'], ['lcp', 'lcp'], ['inp', 'inp'], ['dcl', 'dino.dcl'], ['load', 'dino.load'], ['home', 'dino.home'], ['frame', 'dino.first_frame']]) {
    const v = ms(k); if (v != null) M[name] = { value: v, unit: 'millisecond' };
  }
  const cls = +o.cls; if (cls >= 0 && cls < 100 && o.cls != null) M.cls = { value: cls, unit: 'none' };
  const end = Date.now() / 1000, dur = (ms('home') || ms('load') || ms('dcl') || 1000) / 1000;
  const ev = {
    type: 'transaction', event_id: hex(16), platform: 'javascript', environment,
    transaction: '/dino/', transaction_info: { source: 'url' },
    start_timestamp: end - dur, timestamp: end,
    contexts: { trace: { trace_id: hex(16), span_id: hex(8), op: 'pageload', status: 'ok' } },
    measurements: M, spans: [],
    tags: { side: 'game', device: o.mob ? 'mobile' : 'desktop', ua: cut(o.ua, 40) || '?' },
  };
  if (o.build) ev.release = 'dino@' + cut(o.build, 20);
  return ev;
}

// Một request của Worker -> transaction (đã lấy mẫu). Tên theo đường dẫn chung, không có mã đảo/mã bé.
export function requestTransaction({ method, path, status, start, end, tags = {} }) {
  const route = '/' + (String(path).split('/')[1] || '');
  const st = status < 400 ? 'ok' : status === 429 ? 'resource_exhausted' : status === 403 ? 'permission_denied' : status === 404 ? 'not_found' : status < 500 ? 'invalid_argument' : 'internal_error';
  return {
    type: 'transaction', event_id: hex(16), platform: 'javascript', environment: 'production',
    transaction: method + ' ' + route, transaction_info: { source: 'route' },
    start_timestamp: start / 1000, timestamp: Math.max(end, start + 1) / 1000,
    contexts: { trace: { trace_id: hex(16), span_id: hex(8), op: 'http.server', status: st, data: { 'http.response.status_code': status } } },
    spans: [], tags: { side: 'worker', ...tags },
  };
}

// Thuộc tính kèm log/metric (giá trị chỉ là chuỗi, số, true/false)
function attributes(attrs, { environment = 'production', release } = {}) {
  const A = { 'sentry.environment': { value: environment, type: 'string' } };
  if (release) A['sentry.release'] = { value: release, type: 'string' };
  for (const [k, v] of Object.entries(attrs && typeof attrs === 'object' ? attrs : {}).slice(0, 16)) { // game logs: side, ua + up to 14 attributes
    if (!/^[\w.]{1,40}$/.test(k)) continue;
    if (typeof v === 'boolean') A[k] = { value: v, type: 'boolean' };
    else if (typeof v === 'number' && Number.isFinite(v)) A[k] = Number.isInteger(v) ? { value: v, type: 'integer' } : { value: v, type: 'double' };
    else if (typeof v === 'string') A[k] = { value: scrub(v.slice(0, 200)), type: 'string' };
  }
  return A;
}

// Một số đo theo định dạng Application Metrics của Sentry; sai dạng thì trả null
export function metricItem(type, name, value, unit = '', attrs = {}, opts = {}) {
  if (!METRIC_TYPES.includes(type) || !/^[a-z][a-z0-9_.]{0,59}$/.test(String(name)) || typeof value !== 'number' || !Number.isFinite(value)) return null;
  const m = { timestamp: Date.now() / 1000, trace_id: hex(16), type, name, value, attributes: attributes(attrs, opts) };
  if (unit && METRIC_UNITS.includes(unit)) m.unit = unit;
  return m;
}
export const metricsToSentry = (env, items) => items.length ? sendEnvelope(env, [[{ type: 'trace_metric', item_count: items.length, content_type: 'application/vnd.sentry.items.trace-metric+json' }, { items }]]) : Promise.resolve(false);

// Một dòng log theo định dạng log của Sentry
export function logItem(level, body, attrs = {}, { environment = 'production', release } = {}) {
  const A = attributes(attrs, { environment, release });
  const lv = ['trace', 'debug', 'info', 'warn', 'error', 'fatal'].includes(level) ? level : 'info';
  return { timestamp: Date.now() / 1000, trace_id: hex(16), level: lv, body: scrub(String(body || '').slice(0, 500)), attributes: A };
}

// Gửi một lỗi hoặc một transaction
export const toSentry = (env, ev) => sendEnvelope(env, [[{ type: ev.type === 'transaction' ? 'transaction' : 'event' }, ev]], ev.event_id);
// Gửi một gói log
export const logsToSentry = (env, logs) => logs.length ? sendEnvelope(env, [[{ type: 'log', item_count: logs.length, content_type: 'application/vnd.sentry.items.log+json' }, { items: logs }]]) : Promise.resolve(false);

// DSN dạng https://<khoá>@<máy>/<số dự án>. items: [[header, payload], ...]. Trả true nếu Sentry nhận.
export async function sendEnvelope(env, items, eventId) {
  const dsn = String(env.SENTRY_DSN || ''), m = dsn.match(/^https:\/\/(\w+)(?::\w+)?@([\w.-]+)\/(?:[\w.-]+\/)*(\d+)$/);
  if (!m || !items.length) return false;
  const head = { sent_at: new Date().toISOString(), dsn }; if (eventId) head.event_id = eventId;
  const body = [JSON.stringify(head), ...items.flatMap(([h, p]) => [JSON.stringify(h), JSON.stringify(p)])].join('\n') + '\n';
  try {
    const r = await fetch(`https://${m[2]}/api/${m[3]}/envelope/?sentry_version=7&sentry_key=${m[1]}&sentry_client=kids-sync%2F1.0`, { method: 'POST', body, headers: { 'content-type': 'application/x-sentry-envelope' } });
    return r.ok;
  } catch { return false; }
}

export default {
  // Lỗi bất ngờ của Worker: báo sang Sentry (nếu có SENTRY_DSN) rồi trả 500 như trước
  async fetch(req, env, ctx) {
    // tel: log trong request này, gửi một lần ở cuối (cùng transaction nếu request được lấy mẫu)
    const tel = { logs: [], metrics: [], tags: {} }, start = Date.now(), path = new URL(req.url).pathname;
    const route = '/' + (path.split('/')[1] || '');
    const flush = status => {
      if (!env.SENTRY_DSN || !ctx?.waitUntil) return;
      const items = [];
      const logs = tel.logs.filter(() => workerBudget()); // trần log trong mỗi isolate
      if (logs.length) items.push([{ type: 'log', item_count: logs.length, content_type: 'application/vnd.sentry.items.log+json' }, { items: logs }]);
      // Thời gian xử lý mọi request /tts, /stt, /island, /player, /home, /raid (không lấy mẫu) + các số đo trong request
      if (/^\/(tts|stt|island|player|home|raid)$/.test(route) && req.method !== 'OPTIONS') tel.metrics.push(metricItem('distribution', 'http.server.duration', Date.now() - start, 'millisecond', { route, method: req.method, status: status, side: 'worker' }));
      const mets = tel.metrics.filter(m => m && metricBudget());
      if (mets.length) items.push([{ type: 'trace_metric', item_count: mets.length, content_type: 'application/vnd.sentry.items.trace-metric+json' }, { items: mets }]);
      if (/^\/(tts|stt|island|player|home|raid)(\/|$)/.test(path) && req.method !== 'OPTIONS' && Math.random() < WORKER_SAMPLE) {
        const tr = requestTransaction({ method: req.method, path, status, start, end: Date.now(), tags: tel.tags });
        items.push([{ type: 'transaction' }, tr]);
      }
      if (items.length) ctx.waitUntil(sendEnvelope(env, items));
    };
    try { const res = await app.fetch(req, env, ctx, tel); flush(res.status); return res; }
    catch (e) {
      flush(500);
      const msg = (e && e.name || 'Error') + ': ' + (e && e.message || e);
      const n = (workerErrs.get(msg) || 0) + 1;
      if (workerErrs.has(msg) || workerErrs.size < 50) workerErrs.set(msg, n);
      if (n <= SENTRY_PER_ERR && workerErrs.has(msg)) ctx?.waitUntil?.(toSentry(env, sentryEvent({ msg, stack: e && e.stack, ua: 'worker' }, { side: 'worker', path: new URL(req.url).pathname })));
      throw e;
    }
  },
};
// Đếm lỗi Worker trong từng isolate để một lỗi lặp lại không tiêu hết hạn mức Sentry
const workerErrs = new Map();
// Mỗi isolate gửi tối đa 120 dòng log mỗi phút
let wMin = 0, wN = 0;
const workerBudget = () => { const m = Math.floor(Date.now() / 60000); if (m !== wMin) { wMin = m; wN = 0; } return ++wN <= 120; };
// ... và tối đa 600 số đo mỗi phút
let mMin = 0, mN = 0;
const metricBudget = () => { const m = Math.floor(Date.now() / 60000); if (m !== mMin) { mMin = m; mN = 0; } return ++mN <= 600; };


// ===== Bảng xếp hạng =====
// Tuần bắt đầu thứ Hai, theo giờ Việt Nam
// Ngày theo giờ Việt Nam (UTC+7): bảng xếp hạng và giới hạn "mỗi ngày" của đột kích đổi lúc 0 giờ ở VN
export const vnDay = (t = Date.now()) => new Date(t + 7 * 3600000).toISOString().slice(0, 10);
const weekKey = () => { const d = new Date(Date.now() + 7 * 3600000); const dow = (d.getUTCDay() + 6) % 7; return new Date(d.getTime() - dow * 86400000).toISOString().slice(0, 10); };
const NICK = ['Nấm','Bơ','Mít','Xoài','Kem','Sóc','Thỏ','Gấu','Mây','Na','Bông','Cam','Đậu','Sữa','Cún','Mèo','Táo','Nho','Su','Bin'];
const NADJ = ['Cute','Xinh','Vui','Ngầu','Nhí','Mini','Pro'];
const NEMO = ['🥳','🦖','🌟','🍀','🌈','🐣','🍓','🎈','🐼','🦕'];
const sha = async (s) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map(b => b.toString(16).padStart(2, '0')).join('');
// Hiện tên bé đã đặt (theo quyết định của chủ sản phẩm); chưa có tên thì dùng biệt danh cố định theo mã băm
function alias(name, h) {
  const n = String(name || '').replace(/[<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 24);
  if (n) return n;
  const x = parseInt(h.slice(0, 8), 16);
  return NICK[x % NICK.length] + ' ' + NADJ[(x >>> 5) % NADJ.length] + ' ' + NEMO[(x >>> 9) % NEMO.length];  // >>> giữ số dương
}
async function boardEntry(body) {
  const d = JSON.parse(body), st = d.st || {}, wk = weekKey();
  const h = (await sha('board|' + String(d.code || '').toUpperCase())).slice(0, 24);
  // Sao tuần = số câu trả lời đúng từ thứ Hai × 10 (tối đa 300 câu/ngày để chặn số ảo)
  let ok = 0; for (const [day, v] of Object.entries(st.d || {})) if (day >= wk && day <= vnDay()) ok += Math.min(300, Math.max(0, +(v && v[1]) || 0));
  const sk = d.sk && d.sk.last && (Date.now() - Date.parse(d.sk.last + 'T00:00:00+07:00')) < 2 * 86400000 ? (+d.sk.n || 0) : 0;
  return { h, ep: d.ep, a: alias(d.name, h), k: d.kind, c: Math.max(0, Math.min(99, parseInt(d.col, 10) || 0)), lv: d.lv, wk, ws: ok * 10, sk, ms: +st.ms || 0 };
}

// Xử lý chính (giữ nguyên như trước khi có Sentry)
const app = {
  async fetch(req, env, ctx, tel) {
    // Ghi log: vẫn in ra console của Cloudflare như trước, đồng thời gửi sang Sentry ở cuối request
    const log = (level, msg, attrs = {}) => { console.log(msg, JSON.stringify(attrs)); if (tel) tel.logs.push(logItem(level, msg, { side: 'worker', ...attrs })); };
    const metric = (type, name, value, unit, attrs = {}) => { if (tel && env.SENTRY_DSN) tel.metrics.push(metricItem(type, name, value, unit, { side: 'worker', ...attrs })); };
    const origin = req.headers.get('origin') || '';
    const okOrigin = ALLOW.test(origin);
    const cors = {
      'Access-Control-Allow-Origin': okOrigin ? origin : 'https://kids.tway.dev',
      'Access-Control-Allow-Methods': 'GET,PUT,POST,OPTIONS',
      'Access-Control-Allow-Headers': 'content-type',
      'Access-Control-Max-Age': '86400', // nhớ kết quả preflight 1 ngày: không phải hỏi OPTIONS trước mỗi lần chấm điểm
      'Vary': 'Origin',
    };
    const reply = (body, status) => new Response(body, { status, headers: cors });
    if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
    const ip = req.headers.get('cf-connecting-ip') || 'x';
    // Giới hạn số lần gọi theo IP (Cloudflare Rate Limiting). Thiếu binding thì bỏ qua.
    const limited = async (rl, k) => { let hit = false; try { hit = rl ? !(await rl.limit({ key: k })).success : false } catch { } if (hit) metric('counter', 'http.rate_limited', 1, '', { kind: k.split(':')[0] }); return hit };
    const store = () => env.TTS ? env.TTS.get(env.TTS.idFromName('tts-v1'), { locationHint: 'apac' }) : null;
    // Trừ vào trần chi phí trong ngày; lỗi kho thì cho qua để không làm hỏng game
    const budget = async (kind, n) => {
      const st = store(); if (!st) return true;
      try {
        const r = await st.fetch('https://tts/budget?kind=' + kind + '&n=' + Math.ceil(n));
        try { const b = await r.json(); if (b.cap) metric('gauge', 'ai.budget_used', Math.round(1000 * b.used / b.cap) / 10, 'percent', { kind }); } catch { }
        return r.ok;
      } catch { return true }
    };
    // Giọng đọc tiếng Anh (Workers AI MeloTTS), lưu đệm ở biên: iPhone phát <audio> ổn định hơn speechSynthesis
    // Chấm phát âm: nhận đoạn ghi âm (tối đa ~30 giây), Deepgram Nova-3 nghe và trả về từng từ kèm độ chắc chắn.
    // Không lưu ghi âm. Chỉ nhận từ trang của game.
    if (new URL(req.url).pathname === '/stt') {
      if (req.method !== 'POST') return reply('method', 405);
      if (!okOrigin) return reply('forbidden', 403);
      if (!env.AI) return reply('no ai', 503);
      const ct = (req.headers.get('content-type') || '').split(';')[0].trim();
      if (!/^audio\/(mp4|webm|ogg|mpeg|wav|x-m4a|aac)$/.test(ct)) return reply('bad type', 415);
      const buf = await req.arrayBuffer();
      // Bài quá ngắn (cả gói làm nóng của trình duyệt) bị chặn trước, không tính vào giới hạn theo IP
      if (buf.byteLength < 800) return reply('too short', 400);
      if (await limited(env.RL_STT, 'stt:' + ip)) return reply('slow down', 429);
      if (buf.byteLength > STT_MAX) return reply('too long', 413);
      // Ước tính thời lượng từ dung lượng (~24 kB/giây là mức cao của ghi âm trên điện thoại).
      // Hỏi trần chi phí song song với lúc nghe, không chờ xong mới nghe (tiết kiệm một vòng tới kho)
      const s0 = Date.now();
      metric('distribution', 'stt.audio_size', buf.byteLength, 'byte');
      const okBudget = budget('stt', Math.max(3, buf.byteLength / 24000));
      const aiRun = env.AI.run('@cf/deepgram/nova-3', { audio: { body: new Response(buf).body, contentType: ct }, language: 'en', punctuate: false, smart_format: false, numerals: false });
      aiRun.catch(() => { });
      if (!(await okBudget)) { log('warn', 'stt: chạm trần chi phí trong ngày'); return reply('daily limit', 429); }
      let out;
      try { out = await aiRun; } catch (e) { log('error', 'stt error: ' + (e && e.message || e)); return reply('stt failed', 502); }
      const r = out && (out.results || (out.result && out.result.results)) || {};
      const alt = (((r.channels || [])[0] || {}).alternatives || [])[0] || {};
      const words = (alt.words || []).map(w => ({ w: String(w.word || ''), c: Math.round((+w.confidence || 0) * 100) / 100 }));
      metric('distribution', 'stt.duration', Date.now() - s0, 'millisecond', { words: words.length > 0 });
      const h = new Headers(cors); h.set('content-type', 'application/json'); h.set('cache-control', 'no-store');
      return new Response(JSON.stringify({ text: alt.transcript || '', words }), { headers: h });
    }
    if (new URL(req.url).pathname === '/tts') {
      const u = new URL(req.url), t = (u.searchParams.get('t') || '').replace(/\s+/g, ' ').trim();
      if (!t || t.length > 220 || !/^[A-Za-z0-9 .,!?'"’:;()\-]+$/.test(t)) return reply('bad text', 400);
      // Giọng đọc: Kokoro (DeepInfra, nếu đã đặt khoá DEEPINFRA_KEY) -> Deepgram Aura 2 -> Aura 1 (MeloTTS đã bị Cloudflare ngừng 20/11/2026). Câu nào tạo rồi thì lưu đệm vĩnh viễn.
      // ?s=<giọng Aura 2> để nghe thử từng giọng (trang /dino/tts-test.html)
      const AV = ['thalia','luna','asteria','athena','helena','aurora','iris','hera','apollo','arcas','hermes','orion'];
      const sp = AV.includes(u.searchParams.get('s')) ? u.searchParams.get('s') : '';
      const key = new Request('https://sync.tway.dev/tts?t=' + encodeURIComponent(t.toLowerCase()) + '&v=4' + (sp ? '&s=' + sp : ''));
      const cache = caches.default;
      let res = await cache.match(key), src = res ? 'edge' : '';
      const tstore = store(), tk = key.url.split('?')[1];
      if (!res && tstore) {
        try { const r = await tstore.fetch('https://tts/?k=' + encodeURIComponent(tk)); if (r.ok) { res = new Response(r.body, { headers: { 'content-type': 'audio/mpeg', 'x-tts-engine': 'store', 'cache-control': 'public, max-age=31536000, immutable' } }); src = 'store'; await cache.put(key, res.clone()); } } catch (e) { }
      }
      if (!res) {
        // Câu chưa có sẵn: chỉ tạo mới cho trang của game, có giới hạn theo IP và trần trong ngày
        if (!okOrigin) return reply('forbidden', 403);
        if (await limited(env.RL_TTS, 'tts:' + ip)) return reply('slow down', 429);
        if (!(await budget('tts', t.length))) { log('warn', 'tts: chạm trần chi phí trong ngày'); return reply('daily limit', 429); }
        const errs = [];
        const tries = [];
        if (env.DEEPINFRA_KEY && !sp) tries.push(['kokoro', async () => {
          const r = await fetch('https://api.deepinfra.com/v1/openai/audio/speech', { method: 'POST',
            headers: { 'authorization': 'Bearer ' + env.DEEPINFRA_KEY, 'content-type': 'application/json' },
            body: JSON.stringify({ model: 'hexgrad/Kokoro-82M', input: t, voice: env.TTS_VOICE || 'bf_emma', response_format: 'mp3', speed: 0.9 }) });
          if (!r.ok) throw new Error('deepinfra ' + r.status + ' ' + (await r.text()).slice(0, 120));
          return new Uint8Array(await r.arrayBuffer());
        }]);
        if (env.AI) {
          tries.push(['aura2', async () => {
            const r = await env.AI.run('@cf/deepgram/aura-2-en', { text: t, speaker: sp || env.AURA_VOICE || 'iris', encoding: 'mp3' }, { returnRawResponse: true });
            if (r instanceof Response) { if (!r.ok) throw new Error('aura2 ' + r.status + ' ' + (await r.text()).slice(0, 120)); return new Uint8Array(await r.arrayBuffer()) }
            return toBytes(r);
          }]);
          tries.push(['aura1', async () => {
            const r = await env.AI.run('@cf/deepgram/aura-1', { text: t, speaker: 'asteria', encoding: 'mp3' }, { returnRawResponse: true });
            if (r instanceof Response) { if (!r.ok) throw new Error('aura1 ' + r.status + ' ' + (await r.text()).slice(0, 120)); return new Uint8Array(await r.arrayBuffer()) }
            return toBytes(r);
          }]);
        }
        let bin = null, eng = '';
        const t0 = Date.now();
        for (const [name, fn] of tries) {
          try { const b = await fn(); if (b && b.length > 500) { bin = b; eng = name; break } errs.push(name + ': empty') } catch (e) { errs.push(name + ': ' + (e && e.message || e)) }
        }
        if (!bin) { log('error', 'tts error: ' + errs.join(' | '), { chars: t.length }); return reply('tts failed', 502); }
        src = 'new';
        metric('distribution', 'tts.generate', Date.now() - t0, 'millisecond', { engine: eng });
        metric('counter', 'tts.chars', t.length, '', { engine: eng });
        log(errs.length ? 'warn' : 'info', 'tts: tạo giọng mới bằng ' + eng, { engine: eng, chars: t.length, ms: Date.now() - t0, ...(errs.length ? { fallback: errs.join(' | ') } : {}) });
        if (tel) tel.tags.engine = eng;
        if (tstore) { try { await tstore.fetch('https://tts/?k=' + encodeURIComponent(tk), { method: 'PUT', body: bin }) } catch (e) { } }
        res = new Response(bin, { headers: { 'content-type': 'audio/mpeg', 'x-tts-engine': eng, 'cache-control': 'public, max-age=31536000, immutable' } });
        await cache.put(key, res.clone());
      }
      metric('counter', 'tts.requests', 1, '', { source: src });
      const h = new Headers(res.headers); for (const [k, v] of Object.entries(cors)) h.set(k, v); h.set('Access-Control-Allow-Origin', '*'); h.set('Access-Control-Expose-Headers', 'x-tts-engine');
      return new Response(res.body, { status: 200, headers: h });
    }
    // Báo lỗi và thời gian tải từ game (sendBeacon, text/plain). Chỉ nhận từ trang game, có giới hạn theo IP.
    if (new URL(req.url).pathname === '/log' && req.method === 'POST') {
      if (!okOrigin) return reply('forbidden', 403);
      if (await limited(env.RL_DATA, 'log:' + ip)) return reply('slow down', 429);
      const body = await req.text(); if (body.length > 4000) return reply('too big', 413);
      const st = store(); if (!st) return reply('no store', 503);
      const r = await st.fetch('https://tts/log' + (env.SENTRY_DSN ? '?s=1' : ''), { method: 'POST', body });
      if (r.ok && (await r.text()) === 'fwd') {
        let o = null; try { o = JSON.parse(body); } catch {}
        const environment = envName(origin);
        if (o && o.type === 'err') ctx?.waitUntil?.(toSentry(env, sentryEvent(o, { side: 'game', environment })));
        else if (o && o.type === 'perf') ctx?.waitUntil?.(toSentry(env, perfTransaction(o, { environment })));
        else if (o && o.type === 'metrics' && Array.isArray(o.items)) {
          const opts = { environment, release: o.build ? 'dino@' + String(o.build).slice(0, 20) : undefined };
          const base = { side: 'game', device: o.mob ? 'mobile' : 'desktop', ua: String(o.ua || '').slice(0, 40) };
          const items = o.items.slice(0, 40).map(m => m && metricItem(m.t, m.n, m.v, m.u, { ...(m.a && typeof m.a === 'object' ? m.a : {}), ...base }, opts)).filter(Boolean);
          ctx?.waitUntil?.(metricsToSentry(env, items));
        }
        else if (o && o.type === 'log') {
          const a = o.a && typeof o.a === 'object' ? o.a : {};
          ctx?.waitUntil?.(logsToSentry(env, [logItem(o.lv, o.msg, { side: 'game', ua: String(o.ua || '').slice(0, 40), ...a }, { environment, release: o.build ? 'dino@' + String(o.build).slice(0, 20) : undefined })]));
        }
      }
      return reply(r.ok ? 'ok' : 'bad', r.ok ? 200 : 400);
    }
    // Lấy báo cáo trong ngày: chỉ GitHub (có LOG_KEY) mới đọc được
    if (new URL(req.url).pathname === '/log/dump') {
      const k = req.headers.get('x-log-key') || '';
      if (!env.LOG_KEY || k.length !== env.LOG_KEY.length) return reply('forbidden', 403);
      let diff = 0; for (let i = 0; i < k.length; i++) diff |= k.charCodeAt(i) ^ env.LOG_KEY.charCodeAt(i);
      if (diff) return reply('forbidden', 403);
      const st = store(); if (!st) return reply('no store', 503);
      const r = await st.fetch('https://tts/logdump?day=' + encodeURIComponent(new URL(req.url).searchParams.get('day') || ''));
      return new Response(r.body, { status: r.status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
    }
    const ws = new URL(req.url).pathname.match(/^\/ws\/([\w-]{1,64})$/);
    if (ws) {
      if (req.headers.get('upgrade') !== 'websocket') return reply('expected websocket', 426);
      if (!okOrigin) return reply('forbidden', 403);
      if (!islandOk(ws[1]) && !HOME_ROOM.test(ws[1])) return reply('not found', 404);
      if (await limited(env.RL_DATA, 'ws:' + ip)) return reply('slow down', 429);
      return env.LINK.get(env.LINK.idFromName(ws[1])).fetch(req);
    }
    if (new URL(req.url).pathname === '/board/seed' && req.method === 'POST') {
      // Đưa các bé đã chơi trước khi có bảng xếp hạng lên bảng: lấy danh sách từ đảo chung rồi đọc hồ sơ từng bé.
      // Chỉ chạy với khoá LOG_KEY (GitHub gọi sau mỗi lần triển khai).
      const key = req.headers.get('x-log-key') || '';
      if (!env.LOG_KEY || key.length !== env.LOG_KEY.length || !(await sha(key) === await sha(env.LOG_KEY))) return reply('forbidden', 403);
      const st = store(); if (!st) return reply('no store', 503);
      const codes = new Set();
      for (const isl of [...Array(MAXCH_PUB)].map((_, i) => pubRoom(i + 1))) {
        try { const r = await env.STORE.get(env.STORE.idFromName(isl)).fetch(new Request('https://s/', { headers: { 'x-kind': 'island' } })); if (r.ok) (JSON.parse(await r.text()).players || []).forEach(x => x && x.code && codes.add(String(x.code).toUpperCase())); } catch (e) { }
      }
      let n = 0;
      for (const c of codes) {
        if (!PLAYER_ID.test(c)) continue;
        try {
          const r = await env.STORE.get(env.STORE.idFromName('player:' + c)).fetch(new Request('https://s/', { headers: { 'x-kind': 'player' } }));
          if (!r.ok) continue; const body = await r.text(); if (!body || body === 'null') continue;
          const e = await boardEntry(body); if (!e.ws && !e.sk && !e.ms) continue;
          await st.fetch('https://tts/board-put', { method: 'POST', body: JSON.stringify(e) }); n++;
        } catch (e) { }
      }
      return reply(JSON.stringify({ found: codes.size, added: n }), 200);
    }
    if (new URL(req.url).pathname === '/board/items-reset' && req.method === 'POST') {
      // Làm trống túi đồ của mọi bé trên đảo chung (đồ đã bị lẫn giữa các bé trước bản sửa 11/12/2026).
      // Chỉ chạy với khoá LOG_KEY; ?ir=<dấu> giữ cho mỗi lần dọn chỉ chạy một lần.
      const key = req.headers.get('x-log-key') || '';
      if (!env.LOG_KEY || key.length !== env.LOG_KEY.length || !(await sha(key) === await sha(env.LOG_KEY))) return reply('forbidden', 403);
      const ir = new URL(req.url).searchParams.get('ir') || '';
      if (!/^[\w-]{4,40}$/.test(ir)) return reply('bad ir', 400);
      const isl = 'kidstway-dinoisland-v2', codes = new Set(), res = { players: 0, reset: 0, same: 0 };
      try { const r = await env.STORE.get(env.STORE.idFromName(isl)).fetch(new Request('https://s/', { headers: { 'x-kind': 'island' } })); if (r.ok) (JSON.parse(await r.text()) || {}).players?.forEach(x => x && x.code && codes.add(String(x.code).toUpperCase())); } catch (e) { }
      for (const c of codes) {
        if (!PLAYER_ID.test(c)) continue; res.players++;
        try { const r = await env.STORE.get(env.STORE.idFromName('player:' + c)).fetch(new Request('https://s/', { method: 'POST', headers: { 'x-kind': 'player', 'x-items-reset': ir } })); const t = await r.text(); if (t === 'reset') res.reset++; else if (t === 'same') res.same++; } catch (e) { }
      }
      try { res.island = await (await env.STORE.get(env.STORE.idFromName(isl)).fetch(new Request('https://s/', { method: 'POST', headers: { 'x-kind': 'island', 'x-items-reset': ir } }))).text(); } catch (e) { }
      return reply(JSON.stringify(res), 200);
    }
    if (new URL(req.url).pathname === '/rooms' && req.method === 'GET') {
      // Số bạn đang chơi ở đảo chung của từng chương (bản đồ trong game hiện "3 bạn"), lưu đệm 15 giây
      if (await limited(env.RL_DATA, 'rooms:' + ip)) return reply('slow down', 429);
      const out = {}, nCh = Math.max(1, Math.min(MAXCH_PUB, parseInt(new URL(req.url).searchParams.get('n'), 10) || 10));
      await Promise.all([...Array(nCh)].map(async (_, i) => { try { out[i + 1] = +(await (await env.LINK.get(env.LINK.idFromName(pubRoom(i + 1))).fetch(new Request('https://r/', { headers: { 'x-count': '1' } }))).text()) || 0; } catch (e) { out[i + 1] = 0; } }));
      const h = new Headers(cors); h.set('content-type', 'application/json'); h.set('cache-control', 'public, max-age=15');
      return new Response(JSON.stringify(out), { status: 200, headers: h });
    }
    if (new URL(req.url).pathname === '/board' && req.method === 'GET') {
      if (await limited(env.RL_DATA, 'board:' + ip)) return reply('slow down', 429);
      const st = store(); if (!st) return reply('no store', 503);
      const me = new URL(req.url).searchParams.get('me') || '';
      const r = await st.fetch('https://tts/board' + (/^[0-9a-f]{24}$/.test(me) ? '?me=' + me : ''));
      const h = new Headers(cors); h.set('content-type', 'application/json'); h.set('cache-control', me ? 'no-store' : 'public, max-age=60');
      return new Response(r.body, { status: r.status, headers: h });
    }
    // Tổ riêng: /home/me/:code (chủ tổ, có mã bé) và /home/:hid (ai cũng xem được, không lộ mã)
    const hm = new URL(req.url).pathname.match(/^\/home\/(?:me\/([\w-]{1,20})(?:\/(collect|feed|deco))?|([0-9a-f]{24}))$/);
    if (new URL(req.url).pathname.startsWith('/home/')) {
      if (!hm || !env.HOME) return reply('not found', 404);
      const op = hm[3] ? 'pub' : hm[2] || (req.method === 'PUT' ? 'put' : 'me');
      if ((['collect', 'feed', 'deco'].includes(op) && req.method !== 'POST') || ((op === 'pub' || op === 'me') && req.method !== 'GET')) return reply('not found', 404);
      let hid = hm[3];
      if (!hid) { const code = decodeURIComponent(hm[1]).toUpperCase(); if (!PLAYER_ID.test(code)) return reply('not found', 404); hid = await homeId(code); }
      if (!HOME_ID.test(hid)) return reply('not found', 404);
      if (await limited(env.RL_DATA, 'data:' + ip)) return reply('slow down', 429);
      if (op !== 'pub' && op !== 'me') {
        if (!okOrigin) return reply('forbidden', 403);
        if (Number(req.headers.get('content-length') || 0) > HOME_LIMIT) return reply('too big', 413);
      }
      const res = await env.HOME.get(env.HOME.idFromName('home:' + hid)).fetch(new Request('https://h/', { method: op === 'put' ? 'PUT' : op === 'pub' || op === 'me' ? 'GET' : 'POST', headers: { 'x-op': op, 'x-id': hid }, body: op === 'pub' || op === 'me' ? undefined : await req.text() }));
      // chủ vào tổ (lưu tổ) thì ghi vào danh sách tổ để bạn khác ghép cặp đột kích
      if (op === 'put' && res.ok) {
        const me = await res.clone().json().catch(() => null);
        if (me) ctx.waitUntil(homeCall(env, 'index', 'reg', { hid, name: me.name, kind: me.kind, col: me.col }).catch(() => {}));
      }
      const headers = new Headers(res.headers);
      for (const [k, v] of Object.entries(cors)) headers.set(k, v);
      return new Response(res.body, { status: res.status, headers });
    }
    // Đột kích tổ bạn: /raid/(find|start|answer|end)/:code (mã bé đi cướp). Máy chủ ra đề, chấm và chia của.
    const rm = new URL(req.url).pathname.match(/^\/raid\/(find|start|answer|end|gift)\/([\w-]{1,20})$/);
    if (new URL(req.url).pathname.startsWith('/raid/')) {
      if (!rm || !env.HOME || req.method !== 'POST') return reply('not found', 404);
      if (!okOrigin) return reply('forbidden', 403);
      const code = decodeURIComponent(rm[2]).toUpperCase(); if (!PLAYER_ID.test(code)) return reply('not found', 404);
      if (await limited(env.RL_DATA, 'data:' + ip)) return reply('slow down', 429);
      if (Number(req.headers.get('content-length') || 0) > 2000) return reply('too big', 413);
      let d = {}; try { const t = await req.text(); d = t ? JSON.parse(t) : {}; } catch { return reply('bad json', 400); }
      const hid = await homeId(code), out = o => new Response(JSON.stringify(o), { headers: { ...cors, 'content-type': 'application/json', 'cache-control': 'no-store' } });
      const me = await (await homeCall(env, hid, 'me')).json();
      if (!me || !me.name) return out({ err: 'nohome' });                              // phải vào Tổ của mình ít nhất một lần
      if (rm[1] === 'find') {
        // gợi ý 3 tổ có chủ ghé gần nhất (không chia cấp), bỏ tổ đang có khiên hoặc đã bị cướp đủ lượt hôm nay
        const ids = await (await homeCall(env, 'index', 'list', null, '?not=' + hid)).json(), list = [];
        for (const t of ids) {
          if (list.length >= 3) break;
          const p = await (await homeCall(env, t, 'pub')).json().catch(() => null);
          if (p && !p.shield && !p.full) list.push({ hid: t, name: p.name, kind: p.kind, col: p.col, yard: p.yard, gate: p.bld.gate, lv: p.lv, home: await homeIn(env, t) });
        }
        list.sort((x, y) => y.home - x.home || (y.yard.fruit + y.yard.gem * 3) - (x.yard.fruit + x.yard.gem * 3));   // chủ đang ở nhà lên trước, rồi tổ nhiều của
        return out({ list, raid: me.raid });
      }
      if (rm[1] === 'start') {
        const target = String(d.target || ''), rev = !!d.rev;
        if (!HOME_ID.test(target) || target === hid) return out({ err: 'bad' });
        const p = await (await homeCall(env, target, 'pub')).json().catch(() => null);
        if (!p) return out({ err: 'gone' });
        if (!rev && (p.shield || p.full)) return out({ err: p.shield ? 'shield' : 'full' });
        // câu hỏi ở cấp thấp hơn trong hai bé, để bé nhỏ vẫn có cơ hội
        const L = HOME.lv, lv = L[Math.min(L.indexOf(me.lv), L.indexOf(p.lv))] || 'starters', { qs, ans } = raidQs(lv), id = crypto.randomUUID().slice(0, 12);
        const r = await (await homeCall(env, hid, 'rstart', { target, rev, qs, ans, id })).json();
        return out(r.err ? r : { id, qs, lv, tname: p.name, tkind: p.kind, tcol: p.col });
      }
      if (rm[1] === 'gift') {
        // tặng quà khi thăm tổ bạn: trừ két mình trước, cộng vào tổ bạn; tổ bạn không còn thì trả lại
        const target = String(d.target || '');
        if (!HOME_ID.test(target) || target === hid) return out({ err: 'bad' });
        const pay = await (await homeCall(env, hid, 'rgpay', { target })).json();
        if (pay.err) return out(pay);
        const got = await (await homeCall(env, target, 'rggot', { hid, name: me.name, kind: me.kind, col: me.col })).json().catch(() => ({ err: 'gone' }));
        if (got.err) { await homeCall(env, hid, 'rgback', { target }); return out({ err: got.err === 'nohome' ? 'gone' : got.err }); }
        return out({ gift: got.gift, me: pay.me });
      }
      if (rm[1] === 'answer') return out(await (await homeCall(env, hid, 'rans', { id: String(d.id || ''), n: clampInt(d.n, 0, 9), k: d.k == null ? null : String(d.k) })).json());
      // end: chấm ở tổ kẻ cướp -> trừ ở tổ bị cướp -> cộng vào két kẻ cướp
      const e = await (await homeCall(env, hid, 'rend', { id: String(d.id || '') })).json();
      if (e.err) return out(e);
      const room = (me.babies || []).length < ((me.nest && me.nest.max) || 0);   // kẻ cướp còn chỗ cho bé bắt được
      const hit = await (await homeCall(env, e.target, 'rhit', { win: e.win, hid, name: me.name, kind: me.kind, col: me.col, rev: e.rev, room })).json();
      let mine = e.me;
      if (hit.win && (hit.got.fruit || hit.got.gem || hit.baby)) {
        try { mine = await (await homeCall(env, hid, 'rgain', { got: hit.got, baby: hit.baby })).json(); }
        catch { if (hit.baby) await homeCall(env, e.target, 'rbback', { baby: hit.baby }).catch(() => { }); throw new Error('gain'); }   // chuyển bé hỏng giữa chừng: trả bé về tổ cũ
      }
      return out({ win: !!hit.win, ok: e.ok, got: hit.got || { fruit: 0, gem: 0 }, baby: hit.baby ? { kind: hit.baby.kind, col: hit.baby.col, s: hit.baby.s } : null, babyFull: !!(hit.win && !e.rev && !room), me: mine });
    }
    const m = new URL(req.url).pathname.match(/^\/(island|player)\/([\w-]{1,64})$/);
    if (!m || !['GET', 'PUT'].includes(req.method)) return reply('not found', 404);
    if (await limited(env.RL_DATA, 'data:' + ip)) return reply('slow down', 429);
    const kind = m[1];
    const id = kind === 'player' ? decodeURIComponent(m[2]).toUpperCase() : m[2];
    if (!(kind === 'island' ? islandOk(id) : PLAYER_ID.test(id))) return reply('not found', 404);
    if (req.method === 'PUT') {
      if (!okOrigin) return reply('forbidden', 403);
      const len = Number(req.headers.get('content-length') || 0);
      if (len > LIMIT[kind]) return reply('too big', 413);
    }
    const name = kind === 'island' ? id : 'player:' + id;
    const stub = env.STORE.get(env.STORE.idFromName(name));
    const h = new Headers(req.headers); h.set('x-kind', kind);
    const body = (kind === 'player' && req.method === 'PUT') ? await req.clone().text() : null;
    const fwd = new Request(req, { headers: h });
    const res = await stub.fetch(fwd);
    // Cập nhật bảng xếp hạng (chạy nền, lỗi thì bỏ qua)
    if (body && res.ok && ctx) ctx.waitUntil((async () => { try { const cur = await (await stub.fetch(new Request('https://s/', { headers: { 'x-kind': 'player' } }))).text(); const e = await boardEntry(cur && cur !== 'null' ? cur : body); await store().fetch('https://tts/board-put', { method: 'POST', body: JSON.stringify(e) }); } catch (e) { } })());
    const headers = new Headers(res.headers);
    for (const [k, v] of Object.entries(cors)) headers.set(k, v);
    return new Response(res.body, { status: res.status, headers });
  },
};
