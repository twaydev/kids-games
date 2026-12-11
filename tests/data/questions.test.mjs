// Kiểm tra dữ liệu câu hỏi: dino/bank.js + dino/questions.js (đã ghép như index.html)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load, read, norm, LEVELS, KINDS } from './load.mjs';

const { BANK, QBANK, LV, THEMES } = load();
const isStr = s => typeof s === 'string' && s.length > 0 && s === s.trim() && !/\s{2,}/.test(s);
const where = (lv, k, i) => `${lv}.${k}[${i}]` + (i < BANK[lv][k].length ? ' (bank.js)' : ` (questions.js #${i - BANK[lv][k].length})`);
// Gom lỗi rồi báo một lần cho dễ đọc
const check = (errs, msg) => assert.deepEqual(errs, [], msg + ':\n' + errs.join('\n'));

// Tất cả bể từ vựng: cấp + chủ đề chương
const vocPools = () => [
  ...LEVELS.map(lv => [`LV.${lv}.VOC`, LV[lv].VOC]),
  ...Object.entries(THEMES).flatMap(([c, o]) => Object.entries(o).map(([lv, p]) => [`THEME[${c}].${lv}`, p])),
];

// Gợi ý lộ đáp án: so theo từng từ (không phân biệt hoa thường), coi là lộ khi một từ của gợi ý
//  - bằng đáp án hoặc cùng gốc (cloud/clouds/cloudy), hoặc
//  - là từ ghép chứa đáp án ở đầu/cuối với phần còn lại >= 3 chữ (newspapers ⊃ paper; "hear" ⊃ "ear" thì không).
// Đáp án nhiều chữ (bus stop, polar bear) chỉ xét cả cụm: nhắc một nửa cụm là gợi ý chấp nhận được.
const stem = w => w.replace(/(ies|es|s|y)$/, '');
function leaks(word, hint) {
  const a = word.toLowerCase(), h = hint.toLowerCase();
  if (/\s/.test(a)) return new RegExp(`\\b${a}(s|es)?\\b`).test(h);
  return (h.match(/[a-z]+/g) || []).some(t => {
    const u = t.replace(/s$/, ''); // bỏ -s số nhiều
    return t === a || stem(t) === stem(a) || (u.length - a.length >= 3 && (u.startsWith(a) || u.endsWith(a)));
  });
}
// Lỗi dữ liệu đã biết, chưa sửa trong dino/ (cho qua có chủ đích).
const LEAK_ALLOW = new Set([
  'THEME[2].movers|cloudy', // "...lots of grey clouds." — cùng gốc cloud, nên sửa gợi ý
]);

test('leaks(): tự kiểm bộ so khớp', () => {
  assert.ok(leaks('paper', 'Books and newspapers are made of this.'));
  assert.ok(leaks('cloudy', 'lots of grey clouds'));
  assert.ok(leaks('box', 'Put it in the boxes.'));
  assert.ok(!leaks('ear', 'You hear with these.'));
  assert.ok(!leaks('bus stop', 'You wait for the bus here.'));
});

test('cấu trúc: đủ 3 cấp, mỗi cấp có name + 4 loại mảng không rỗng', () => {
  for (const lv of LEVELS) {
    assert.ok(isStr(LV[lv].name), lv + '.name');
    for (const k of KINDS) assert.ok(Array.isArray(LV[lv][k]) && LV[lv][k].length > 0, `${lv}.${k}`);
  }
  // questions.js chỉ có các khoá đã biết
  assert.deepEqual(Object.keys(QBANK).sort(), [...LEVELS, 'THEME'].sort());
});

test('VOC: [từ, gợi ý] là chuỗi gọn gàng', () => {
  const errs = [];
  for (const [name, pool] of vocPools()) pool.forEach((e, i) => {
    if (!Array.isArray(e) || e.length !== 2 || !e.every(isStr)) errs.push(`${name}[${i}] ${JSON.stringify(e)}`);
  });
  check(errs, 'VOC sai định dạng');
});

test('VOC: từ không trùng trong cùng một bể (bank + questions đã ghép, và từng chủ đề)', () => {
  const errs = [];
  for (const [name, pool] of vocPools()) {
    const seen = new Map();
    pool.forEach(([w], i) => { const k = w.toLowerCase(); if (seen.has(k)) errs.push(`${name}: "${w}" ở #${seen.get(k)} và #${i}`); else seen.set(k, i); });
  }
  check(errs, 'Từ trùng (sẽ thành 2 lựa chọn giống nhau)');
});

test('VOC: mỗi bể có >= 4 từ khác nhau (1 đúng + 3 nhiễu)', () => {
  const errs = [];
  for (const [name, pool] of vocPools()) {
    const n = new Set(pool.map(([w]) => w.toLowerCase())).size;
    if (n < 4) errs.push(`${name}: ${n} từ`);
  }
  check(errs, 'Bể quá nhỏ');
});

test('VOC: gợi ý không chứa chính đáp án', () => {
  const errs = [];
  for (const [name, pool] of vocPools()) pool.forEach(([w, h], i) => {
    if (leaks(w, h) && !LEAK_ALLOW.has(`${name}|${w}`)) errs.push(`${name}[${i}] "${w}": ${h}`);
  });
  check(errs, 'Gợi ý lộ đáp án');
});

test('GRA: [câu có đúng một ___, đáp án, 3 phương án sai khác nhau]', () => {
  const errs = [];
  for (const lv of LEVELS) LV[lv].GRA.forEach((e, i) => {
    const at = where(lv, 'GRA', i) + ' ' + JSON.stringify(e);
    if (!Array.isArray(e) || e.length !== 5 || !e.every(isStr)) return errs.push('định dạng ' + at);
    const [s, a, ...wr] = e;
    if ((s.match(/___/g) || []).length !== 1 || /_{4,}/.test(s)) errs.push('không đúng một ___ ' + at);
    const opts = [a, ...wr].map(x => x.toLowerCase());
    if (new Set(opts).size !== 4) errs.push('phương án trùng ' + at);
    const full = s.replace('___', a);
    if (/_/.test(full) || /\s{2,}|\s[.,!?]/.test(full) || !/^[A-Z"']/.test(full) || !/[.!?"]$/.test(full)) errs.push('câu điền xong không ổn: ' + full + ' — ' + at);
  });
  check(errs, 'GRA lỗi');
});

test('REA: [đoạn văn, câu hỏi, đáp án, 3 phương án sai khác nhau]', () => {
  const errs = [];
  for (const lv of LEVELS) LV[lv].REA.forEach((e, i) => {
    const at = where(lv, 'REA', i) + ' ' + JSON.stringify(e).slice(0, 120);
    if (!Array.isArray(e) || e.length !== 6 || !e.every(isStr)) return errs.push('định dạng ' + at);
    const [t, q, a, ...wr] = e;
    if (!/\?$/.test(q)) errs.push('câu hỏi không kết thúc bằng ? ' + at);
    if (new Set([a, ...wr].map(x => x.toLowerCase())).size !== 4) errs.push('phương án trùng ' + at);
    if (/___/.test(t + q)) errs.push('có ___ trong bài đọc ' + at);
  });
  check(errs, 'REA lỗi');
});

test('SPK: câu chuỗi gọn gàng, không trùng', () => {
  const errs = [];
  for (const lv of LEVELS) {
    const seen = new Set();
    LV[lv].SPK.forEach((s, i) => {
      if (!isStr(s)) errs.push('định dạng ' + where(lv, 'SPK', i));
      else if (seen.has(s.toLowerCase())) errs.push('trùng ' + where(lv, 'SPK', i) + ' ' + s); else seen.add(s.toLowerCase());
    });
  }
  check(errs, 'SPK lỗi');
});

test('THEME: chương là số 1..10 có trong CHS của index.html, cấp hợp lệ', () => {
  const html = read('index.html') + '\n' + read('game.js');
  const chs = html.match(/const CHS=\{([\s\S]*?)\},MAXCH=(\d+)/);
  assert.ok(chs, 'không tìm thấy CHS trong index.html');
  const max = +chs[2];
  for (const [c, o] of Object.entries(THEMES)) {
    assert.match(c, /^\d+$/, 'khoá chương phải là số');
    assert.ok(+c >= 1 && +c <= max, `chương ${c} ngoài 1..${max}`);
    assert.ok(new RegExp(`(^|[{,\\n])${c}:\\{n:`).test(chs[1]), `chương ${c} không có trong CHS`);
    for (const lv of Object.keys(o)) assert.ok(LEVELS.includes(lv), `THEME[${c}].${lv}`);
  }
});

// Ngoại lệ đã biết (để trống khi dữ liệu sạch).
const CHAR_ALLOW = new Set([]);
test('Ký tự: chuẩn hoá TTS không làm mất chữ (không có ký tự có dấu / lạ)', () => {
  // Mọi ký tự bị norm() xoá đều là lỗi, trừ ngoặc cong (được đổi sang thẳng) và ___ (đọc là 'blank').
  const errs = [], texts = [];
  for (const lv of LEVELS) {
    LV[lv].VOC.forEach((e, i) => texts.push([where(lv, 'VOC', i), e.join(' ')]));
    LV[lv].GRA.forEach((e, i) => texts.push([where(lv, 'GRA', i), e.join(' ')]));
    LV[lv].REA.forEach((e, i) => texts.push([where(lv, 'REA', i), e.join(' ')]));
    LV[lv].SPK.forEach((e, i) => texts.push([where(lv, 'SPK', i), e]));
  }
  for (const [n, p] of vocPools().slice(3)) p.forEach((e, i) => texts.push([`${n}[${i}]`, e.join(' ')]));
  for (const [at, t] of texts) {
    if (CHAR_ALLOW.has(at)) continue;
    const bad = t.replace(/[‘’“”]/g, '').replace(/_{2,}/g, '').match(/[^A-Za-z0-9 .,!?'":;()\-]/g);
    if (bad) errs.push(`${at}: ${JSON.stringify([...new Set(bad)].join(''))} trong ${JSON.stringify(t).slice(0, 100)}`);
  }
  check(errs, 'Ký tự bị TTS bỏ đi');
});

// Lỗi đã biết: 3 bài Flyers đầu trong questions.js dài 223–290 ký tự -> giọng máy chủ cắt mất câu hỏi
// (ttsPlay .slice(0,220); giọng trình duyệt dự phòng thì đọc đủ). Nên rút ngắn đoạn văn.
const LONG_ALLOW = new Set(['flyers.REA[9]', 'flyers.REA[10]', 'flyers.REA[12]']);
test('REA: đoạn văn + câu hỏi <= 220 ký tự (giới hạn ttsPlay)', () => {
  const errs = [];
  for (const lv of LEVELS) LV[lv].REA.forEach(([t, q], i) => {
    const n = (t + ' ' + q).length; if (n > 220 && !LONG_ALLOW.has(`${lv}.REA[${i}]`)) errs.push(`${where(lv, 'REA', i)} dài ${n}`);
  });
  check(errs, 'Đoạn đọc quá dài (TTS cắt mất câu hỏi)');
});
