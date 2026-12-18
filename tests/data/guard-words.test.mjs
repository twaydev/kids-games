// Câu hỏi lính gác (đột kích Tổ) do máy chủ ra đề từ cloud/guard-words.js, sinh từ VOC trong dino/questions.js.
// Đổi từ vựng mà quên chạy `node tools/guard-words.mjs` thì máy chủ hỏi từ cũ: test này bắt chỗ lệch đó.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { build, OUT } from '../../tools/guard-words.mjs';

test('cloud/guard-words.js khớp từ vựng trong dino/questions.js', () => {
  assert.equal(fs.readFileSync(OUT, 'utf8'), build(), 'chạy: node tools/guard-words.mjs');
});

test('mỗi cấp có đủ từ để ra 3 câu 4 lựa chọn', async () => {
  const W = (await import('../../cloud/guard-words.js')).default;
  for (const lv of ['starters', 'movers', 'flyers']) {
    assert.ok(W[lv].length >= 12, lv);
    for (const [w, d] of W[lv]) assert.ok(w && d && !new RegExp('\\b' + w + '\\b', 'i').test(d), lv + ': ' + w);   // câu hỏi không lộ đáp án
  }
});
