// Dữ liệu và logic thuần của các tính năng mới trong dino/index.html (bài nghe có hình, sự kiện theo mùa).
// Các đoạn code này nằm trong index.html nên được cắt ra bằng regex rồi chạy trong node:vm.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { load, read, norm, LEVELS } from './load.mjs';

const HTML = read('index.html') + '\n' + read('game.js'); // logic game nằm ở game.js (bản v2), trang ở index.html
const cut = (re, name) => { const m = HTML.match(re); assert.ok(m, `không tìm thấy ${name} trong index.html`); return m[1]; };
const PICE = vm.runInNewContext('(' + cut(/const PICE=(\{[\s\S]*?\});\n/, 'PICE') + ')');
const { LV, THEMES } = load();
const TTS = new Set(read('tts-list.txt').split('\n').filter(Boolean));

// Từ có trong ngân hàng câu (mọi cấp + mọi chủ đề), chữ thường
const vocab = new Map();
for (const lv of LEVELS) for (const [w, d] of LV[lv].VOC) vocab.set(w.toLowerCase(), d);
for (const c in THEMES) for (const lv in THEMES[c]) for (const [w, d] of THEMES[c][lv]) vocab.set(w.toLowerCase(), d);

test('Bài nghe có hình: mỗi hình ứng với một từ có trong ngân hàng câu', () => {
  const unused = Object.keys(PICE).filter(k => !vocab.has(k));
  assert.deepEqual(unused, [], 'từ có hình nhưng không có trong VOC/THEME (không bao giờ được hỏi): ' + unused.join(', '));
  assert.ok(Object.keys(PICE).length >= 150, 'quá ít hình: ' + Object.keys(PICE).length);
});

test('Bài nghe có hình: không có hai từ dùng chung một hình', () => {
  // makePicQ loại phương án nhiễu trùng hình, nhưng hai từ cùng hình vẫn làm câu hỏi mơ hồ
  const by = new Map();
  for (const [w, e] of Object.entries(PICE)) by.set(e, [...(by.get(e) || []), w]);
  const dup = [...by].filter(([, ws]) => ws.length > 1).map(([e, ws]) => `${e}: ${ws.join(', ')}`);
  assert.deepEqual(dup, []);
});

test('Bài nghe có hình: mỗi cấp và mỗi chương đủ ít nhất 4 hình khác nhau', () => {
  // Giống picPool(): từ chủ đề chương + VOC của cấp; dưới 8 thì lấy thêm mọi cấp
  for (const lv of LEVELS) for (let ch = 1; ch <= Math.max(...Object.keys(THEMES).map(Number)); ch++) {
    const out = new Map(), add = L => (L || []).forEach(([w]) => { const k = w.toLowerCase(); if (PICE[k] && !out.has(k)) out.set(k, PICE[k]); });
    add(THEMES[ch] && THEMES[ch][lv]); add(LV[lv].VOC);
    if (out.size < 8) for (const l of LEVELS) { add(LV[l].VOC); for (const c in THEMES) add(THEMES[c][l]); }
    assert.ok(new Set(out.values()).size >= 4, `${lv} chương ${ch}: chỉ có ${out.size} hình`);
  }
});

test('Bài nghe có hình: gợi ý được đọc to có sẵn trong tts-list.txt', () => {
  const miss = Object.keys(PICE).filter(k => vocab.has(k) && !TTS.has(norm(vocab.get(k))));
  assert.deepEqual(miss, []);
});

// ---- Sự kiện theo mùa ----
const EVENT_SRC = cut(/const EVENT=(\(\(\)=>\{[\s\S]*?\}\)\(\));\n/, 'EVENT');
// Chạy đoạn tính EVENT với ngày giả và query giả
function eventAt(iso, search = '') {
  const RealDate = Date;
  class FakeDate extends RealDate { constructor(...a) { super(...(a.length ? a : [iso])); } static now() { return new RealDate(iso).getTime(); } }
  return vm.runInNewContext(EVENT_SRC, { Date: FakeDate, URLSearchParams, location: { search } });
}

test('Sự kiện: Giáng sinh 15–31/12, Tết theo bảng âm lịch, ngoài ra không có', () => {
  const cases = [
    ['2026-12-14T12:00:00', null], ['2026-12-15T00:30:00', 'xmas'], ['2026-12-31T23:00:00', 'xmas'],
    ['2027-01-01T08:00:00', null], ['2027-01-24T12:00:00', null], ['2027-01-25T12:00:00', 'tet'],
    ['2027-02-06T12:00:00', 'tet'], ['2027-02-15T12:00:00', 'tet'], ['2027-02-16T12:00:00', null],
    ['2028-01-26T12:00:00', 'tet'], ['2027-06-01T12:00:00', null],
  ];
  for (const [d, want] of cases) assert.equal(eventAt(d), want, d);
});

test('Sự kiện: ?event= ghi đè ngày (xmas, tet, none)', () => {
  assert.equal(eventAt('2027-06-01T12:00:00', '?event=xmas'), 'xmas');
  assert.equal(eventAt('2027-06-01T12:00:00', '?ch=2&event=tet'), 'tet');
  assert.equal(eventAt('2026-12-20T12:00:00', '?event=none'), null);
  assert.equal(eventAt('2026-12-20T12:00:00', '?event=lol'), 'xmas');
});

test('Sự kiện: bảng ngày Tết còn ít nhất 1 năm nữa', () => {
  // Hết bảng thì Tết lặng lẽ không còn sự kiện; nhắc bổ sung trước 1 năm
  const years = [...EVENT_SRC.matchAll(/(20\d\d):\[/g)].map(m => +m[1]);
  assert.ok(Math.max(...years) >= new Date().getFullYear() + 1, 'bảng Tết chỉ tới ' + Math.max(...years));
});

// Từ của sự kiện: mảng words:[...] của Giáng sinh và Tết
const evWords = [...HTML.matchAll(/name:'(Giáng sinh|Tết)'[^{}]*?words:(\[\[[\s\S]*?\]\])/g)].map(m => [m[1], vm.runInNewContext(m[2])]);

test('Sự kiện: mỗi sự kiện có ít nhất 4 từ hợp lệ, gợi ý không lộ đáp án, có sẵn tiếng đọc', () => {
  assert.equal(evWords.length, 2, 'cần đúng 2 sự kiện');
  for (const [name, W] of evWords) {
    assert.ok(W.length >= 4, name + ': cần ≥ 4 từ để có 3 phương án nhiễu');
    assert.equal(new Set(W.map(x => x[0].toLowerCase())).size, W.length, name + ': từ bị trùng');
    for (const [w, d] of W) {
      assert.ok(typeof w === 'string' && w.trim() === w && w, `${name}: từ sai dạng ${w}`);
      assert.ok(typeof d === 'string' && d.trim() === d && d.length > 5, `${name}: gợi ý sai dạng cho ${w}`);
      assert.equal(norm(w), w.replace(/\s+/g, ' '), `${name}: "${w}" có ký tự giọng đọc bỏ mất`);
      if (!w.includes(' ')) assert.ok(!new RegExp(`\\b${w}`, 'i').test(d), `${name}: gợi ý lộ đáp án "${w}": ${d}`);
      for (const t of [w, d, w + '. ' + d]) assert.ok(TTS.has(norm(t)), `${name}: thiếu tiếng đọc "${norm(t)}"`);
    }
  }
});

// ---- Nhiệm vụ ngày và chuỗi ngày học (logic thuần cắt từ index.html) ----
const TODAY_SRC = cut(/\n(const today=\(\)=>\{[^\n]*\};)\n/, 'today');
const DAILY_SRC = cut(/\n(const DQ=[\s\S]*?)\nfunction streakPrize/, 'DQ…streakMark');
function daily(iso, { event = null, store = {} } = {}) {
  const RealDate = Date;
  class FakeDate extends RealDate { constructor(...a) { super(...(a.length ? a : [iso])); } static now() { return new RealDate(iso).getTime(); } }
  const toasts = [];
  const ctx = {
    Date: FakeDate, Math, EVENT: event, toasts, store,
    LS: { get: k => (k in store ? JSON.parse(JSON.stringify(store[k])) : null), set: (k, v) => { store[k] = JSON.parse(JSON.stringify(v)); } },
    setTimeout: f => f(), toast: m => toasts.push(m), streakPrize: () => {},
  };
  vm.createContext(ctx);
  vm.runInContext(TODAY_SRC + '\n' + DAILY_SRC + '\nthis.api={today,dailyOf,streakOf,streakMark,dayN,isoWeek};', ctx);
  // Gọi trong vm có giới hạn thời gian để vòng lặp vô hạn làm test hỏng thay vì treo; trả về object thường
  ctx.call = (fn, ...a) => { ctx.__a = a; return JSON.parse(vm.runInContext(`JSON.stringify(api.${fn}(...__a))`, ctx, { timeout: 1000 }) ?? 'null'); };
  return ctx;
}

test('Nhiệm vụ ngày: luôn có "trả lời đúng" + 2 nhiệm vụ khác nhau, cố định theo ngày và mã bé', () => {
  for (const code of ['ABCD-1234', 'ZZZZ-9999', 'K7Q2-M4XP']) {
    const a = daily('2027-03-03T09:00:00').call('dailyOf', code);
    assert.equal(a.d, '2027-03-03');
    assert.equal(a.q[0].k, 'ok');
    assert.equal(a.q.length, 3);
    assert.equal(new Set(a.q.map(x => x.k)).size, 3);
    assert.ok(a.q.every(x => x.c === 0 && x.n > 0));
    assert.ok(!a.q.some(x => x.k === 'gift'), 'không có sự kiện thì không có nhiệm vụ nhặt quà');
    assert.deepEqual(daily('2027-03-03T21:00:00').call('dailyOf', code).q, a.q, 'cùng ngày phải giống nhau');
  }
  // Sang ngày mới thì làm lại từ 0
  const store = { 'dinoDaily:ABCD-1234': { d: '2027-03-02', q: [{ k: 'ok', n: 8, c: 8 }], all: 1 } };
  const b = daily('2027-03-03T09:00:00', { store }).call('dailyOf', 'ABCD-1234');
  assert.equal(b.d, '2027-03-03'); assert.equal(b.all, 0); assert.ok(b.q.every(x => x.c === 0));
});

test('Nhiệm vụ ngày: chọn đều các nhiệm vụ, không treo khi có sự kiện (lỗi cũ: lặp vô hạn với ~13% mã bé)', () => {
  const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (const event of [null, 'xmas']) {
    const cnt = {};
    for (let i = 0; i < 400; i++) {
      const code = [0, 1, 2, 3].map(j => A[(i * 7 + j * 13 + i * j) % A.length]).join('') + '-' + String(1000 + i * 37).slice(-4);
      const day = '2026-12-' + String(15 + (i % 15)).padStart(2, '0');
      const q = daily(day + 'T09:00:00', { event }).call('dailyOf', code).q;
      assert.equal(new Set(q.map(x => x.k)).size, 3);
      for (const x of q.slice(1)) cnt[x.k] = (cnt[x.k] || 0) + 1;
    }
    const kinds = event ? ['spk', 'lis', 'hunt', 'gift'] : ['spk', 'lis', 'hunt'];
    assert.deepEqual(Object.keys(cnt).sort(), kinds.sort(), JSON.stringify(cnt));
    for (const k of kinds) assert.ok(cnt[k] > 800 / kinds.length * 0.6, `${event}: "${k}" quá ít (${JSON.stringify(cnt)})`);
  }
});

test('Chuỗi ngày: liền ngày +1, lỡ 1 ngày dùng lá chắn (mỗi tuần 1 lần), lỡ 2 ngày thì về 1', () => {
  const code = 'ABCD-1234', key = 'dinoStreak:' + code, p = { code, name: 'Bé', i: 0 };
  const run = (iso, s) => { const store = s ? { [key]: s } : {}; const c = daily(iso, { store }); c.call('streakMark', p); return { s: store[key], toasts: [...c.toasts] }; };
  // ngày đầu
  assert.deepEqual(run('2027-03-03T09:00:00', undefined).s, { n: 1, last: '2027-03-03', best: 1, sw: '' });
  // hôm qua -> +1
  let r = run('2027-03-04T09:00:00', { n: 2, last: '2027-03-03', best: 2, sw: '' });
  assert.equal(r.s.n, 3); assert.equal(r.s.last, '2027-03-04'); assert.equal(r.s.best, 3);
  // trong ngày đánh dấu lại không đổi
  r = run('2027-03-04T20:00:00', { n: 3, last: '2027-03-04', best: 3, sw: '' });
  assert.equal(r.s.n, 3); assert.equal(r.toasts.length, 0);
  // lỡ 1 ngày: lá chắn giữ chuỗi và ghi tuần đã dùng
  r = run('2027-03-05T09:00:00', { n: 3, last: '2027-03-03', best: 3, sw: '' });
  assert.equal(r.s.n, 4); assert.match(r.s.sw, /^2027W\d+$/); assert.ok(r.toasts.some(t => /Lá chắn/.test(t)));
  // lá chắn tuần này đã dùng -> mất chuỗi
  r = run('2027-03-05T09:00:00', { n: 3, last: '2027-03-03', best: 5, sw: r.s.sw });
  assert.equal(r.s.n, 1); assert.equal(r.s.best, 5);
  // lỡ 2 ngày -> về 1
  r = run('2027-03-06T09:00:00', { n: 9, last: '2027-03-03', best: 9, sw: '' });
  assert.equal(r.s.n, 1);
});

test('Chuỗi ngày: tính ngày theo giờ máy, qua nửa đêm và qua năm vẫn đúng', () => {
  const c = daily('2027-01-01T00:05:00');
  assert.equal(c.call('today'), '2027-01-01');
  assert.equal(c.call('dayN', '2027-01-01') - c.call('dayN', '2026-12-31'), 1);
  assert.equal(c.call('dayN', '2027-03-28') - c.call('dayN', '2027-03-27'), 1);
});
