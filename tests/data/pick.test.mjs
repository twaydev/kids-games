// Thuật toán chọn câu ít lặp trong dino/game.js (pick/mark): tách đoạn mã ra chạy bằng node:vm
import { test } from 'node:test';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { read } from './load.mjs';

const SRC = (() => {
  const s = read('game.js'), a = s.indexOf('/* Chọn câu ít lặp'), b = s.indexOf('const shuffle=');
  assert.ok(a > 0 && b > a, 'không tìm thấy đoạn pick() trong game.js');
  return s.slice(a, b);
})();

// Mỗi lần gọi = một lần mở game; store giả lập localStorage (giữ giữa các lần mở)
function boot(store = {}, box = {}) {
  const ctx = vm.createContext({
    box, save() {}, Math, missed: new Map(),
    localStorage: { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); } },
  });
  vm.runInContext(SRC + '\n;globalThis.api={pick,mark,wkey};', ctx);
  return { ...ctx.api, store, box };
}

test('không lặp câu trong một vòng, bốc hết bể rồi mới quay lại', () => {
  const g = boot();
  for (let round = 0; round < 3; round++) {
    const seen = new Set();
    for (let t = 0; t < 30; t++) seen.add(g.pick('starters-g', 30));
    assert.equal(seen.size, 30, 'vòng ' + round + ' có câu lặp');
  }
});

test('tắt game mở lại vẫn tiếp tục túi cũ (lưu trong máy)', () => {
  const store = {}, seen = new Set();
  for (let t = 0; t < 20; t++) { const g = boot(store); seen.add(g.pick('movers-r', 20)); }
  assert.equal(seen.size, 20);
});

test('giữa hai vòng: câu vừa hỏi không quay lại ngay', () => {
  const g = boot(), seq = [];
  for (let t = 0; t < 100; t++) seq.push(g.pick('flyers-v', 10));
  for (let t = 1; t < seq.length; t++) assert.notEqual(seq[t], seq[t - 1], 'lặp liền ở lượt ' + t);
});

test('cùng một từ không quay lại qua bể khác (chủ đề / nghe / hình)', () => {
  const g = boot(), A = ['cat', 'dog', 'fish', 'bird', 'cow', 'duck'], B = ['dog', 'cat', 'egg', 'cake', 'milk', 'rice'];
  const words = [];
  for (let t = 0; t < 3; t++) { // 3 vòng: luôn còn từ chưa hỏi ở cả hai bể
    words.push(A[g.pick('s-v', A.length, { w: j => g.wkey(A[j]) })]);
    words.push(B[g.pick('s-l', B.length, { w: j => g.wkey(B[j]) })]);
  }
  assert.equal(new Set(words).size, words.length, 'từ lặp: ' + words.join(','));
});

test('trả lời sai: câu được bỏ lại vào túi để ôn lại trong vòng này', () => {
  const g = boot(), seen = [];
  const first = g.pick('starters-g', 12); g.mark('starters-g' + first, false, 'x');
  for (let t = 0; t < 12; t++) seen.push(g.pick('starters-g', 12));
  assert.ok(seen.includes(first), 'câu sai không được hỏi lại');
  assert.equal(new Set(seen).size, 12);
});

test('vẫn ưu tiên câu chưa thuộc (box thấp)', () => {
  let low = 0;
  for (let k = 0; k < 400; k++) {
    const box = {}; for (let i = 0; i < 10; i++) box['x' + i] = i < 5 ? 5 : 0; // 0..4 đã thuộc, 5..9 chưa
    if (boot({}, box).pick('x', 10) >= 5) low++;
  }
  assert.ok(low > 300, 'câu chưa thuộc chỉ được chọn ' + low + '/400');
});

test('bể đổi kích thước hoặc dữ liệu lưu hỏng thì không lỗi', () => {
  const store = { dinoDeck1: '{"b":{"k":["k99","k1"]},"r":"x"}' }, g = boot(store);
  for (let t = 0; t < 10; t++) { const i = g.pick('k', 3); assert.ok(i >= 0 && i < 3); }
  assert.ok(boot({ dinoDeck1: 'not json' }).pick('k', 5) < 5);
});
