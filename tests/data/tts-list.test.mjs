// dino/tts-list.txt (do tools/tts_harvest.py tạo) phải chứa mọi câu cố định game sẽ đọc,
// chuẩn hoá y như ttsPlay. Chỉ xét phần tất định (bank + questions); câu sinh ngẫu nhiên thì bỏ qua.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load, read, norm, LEVELS } from './load.mjs';

const { LV, THEMES } = load();
const list = new Set(read('tts-list.txt').split('\n').map(s => s.trim()).filter(Boolean));

// Giống phần đầu JS trong tts_harvest.py (chỉ dữ liệu câu hỏi)
function expected() {
  const out = new Map(), add = (x, at) => { const t = norm(x); if (t && /[A-Za-z]/.test(t) && !out.has(t)) out.set(t, at) };
  const voc = (p, at) => p.forEach(([w, d], i) => { add(w, `${at}[${i}]`); add(d, `${at}[${i}]`); add(w + '. ' + d, `${at}[${i}]`) });
  for (const lv of LEVELS) {
    const L = LV[lv];
    voc(L.VOC, `${lv}.VOC`);
    L.GRA.forEach(([s, a], i) => { add(s.replace('___', a), `${lv}.GRA[${i}]`); add(s.replace('___', 'blank'), `${lv}.GRA[${i}]`) });
    L.REA.forEach(([t, q], i) => add(t + ' ' + q, `${lv}.REA[${i}]`));
    L.SPK.forEach((s, i) => add(s, `${lv}.SPK[${i}]`));
  }
  for (const c in THEMES) for (const lv in THEMES[c]) voc(THEMES[c][lv], `THEME[${c}].${lv}`);
  return out;
}

test('tts-list.txt: mỗi dòng đã chuẩn hoá, không trùng, đã sắp xếp', () => {
  const lines = read('tts-list.txt').split('\n').filter(Boolean);
  assert.equal(lines.length, list.size, 'có dòng trùng');
  const bad = lines.filter(l => norm(l) !== l);
  assert.deepEqual(bad, [], 'dòng chưa chuẩn hoá');
  assert.deepEqual(lines, [...lines].sort(), 'chưa sắp xếp như harvest (JS sort)');
});

test('tts-list.txt: có đủ câu của VOC/GRA/REA/SPK/THEME', () => {
  const miss = [...expected()].filter(([t]) => !list.has(t)).map(([t, at]) => `${at}: ${t}`);
  assert.deepEqual(miss, [], `Thiếu ${miss.length} câu — chạy lại tools/tts_harvest.py:\n` + miss.join('\n'));
});
