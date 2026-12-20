// Giọng đọc của game là giọng tiếng Anh (Aura / giọng máy en-GB). Câu hỏi có lời dẫn viết tiếng Việt (q: '...có dấu...')
// phải ghi kèm bản đọc tiếng Anh ở sq, để nút "Nghe câu hỏi" có câu tiếng Anh mà đọc. Thiếu sq thì trước đây giọng tiếng Anh
// đọc chữ tiếng Việt đã bị bỏ dấu (câu khinh khí cầu chương 9, 20/12/2026).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const VI = /[ăâđêôơưạảãàáậầấẩẫằắẳẵặèéẻẽẹềếểễệìíỉĩịòóỏõọồốổỗộờớởỡợùúủũụừứửữựỳýỷỹỵ]/i;
const files = ['dino/game.js', 'dino/buff.js', ...fs.readdirSync(path.join(ROOT, 'dino/ch')).filter(f => f.endsWith('.js')).map(f => 'dino/ch/' + f)];

test('câu hỏi có lời dẫn tiếng Việt đều có bản đọc tiếng Anh (sq)', () => {
  const errs = [];
  let n = 0;
  for (const f of files) {
    const src = fs.readFileSync(path.join(ROOT, f), 'utf8');
    for (const m of src.matchAll(/\bq\s*:\s*(['"`])((?:(?!\1)[^\\]|\\.)*)\1\s*,/g)) {
      if (!VI.test(m[2])) continue;
      n++;
      // sq phải nằm ngay sau q trong cùng đối tượng câu hỏi, là chuỗi tiếng Anh không rỗng
      const sq = src.slice(m.index + m[0].length).match(/^\s*sq\s*:\s*(['"`])((?:(?!\1)[^\\]|\\.)*)\1/);
      const line = src.slice(0, m.index).split('\n').length;
      if (!sq) errs.push(`${f}:${line} thiếu sq cho "${m[2]}"`);
      else if (!sq[2].trim() || VI.test(sq[2]) || !/^[A-Za-z0-9 .,!?'"():;-]+$/.test(sq[2])) errs.push(`${f}:${line} sq không phải câu tiếng Anh: "${sq[2]}"`);
    }
  }
  assert.ok(n >= 7, 'phải tìm thấy các câu có lời dẫn tiếng Việt (tìm được ' + n + ')');
  assert.deepEqual(errs, []);
});
