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
const files = ['dino/game.js', 'dino/buff.js', 'dino/kit.js', ...fs.readdirSync(path.join(ROOT, 'dino/ch')).filter(f => f.endsWith('.js')).map(f => 'dino/ch/' + f)];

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

// Chương 21 trở đi (khung dino/kit.js): câu hỏi, thẻ gợi ý và câu thắng boss lấy từ dữ liệu chương và được đọc bằng
// giọng tiếng Anh (nút Nghe, Nghe gợi ý), nên phải là tiếng Anh.
test('chương khung kit: câu hỏi, thẻ gợi ý, câu thắng boss là tiếng Anh', () => {
  const SP = {}, ctx = { DinoKit: (n, S) => { SP[n] = S; }, DinoCh: () => {} };
  for (const f of fs.readdirSync(path.join(ROOT, 'dino/ch')).filter(f => f.endsWith('.js'))) {
    const src = fs.readFileSync(path.join(ROOT, 'dino/ch', f), 'utf8');
    if (!/\bDinoKit\s*\(/.test(src)) continue;
    new Function('DinoKit', 'DinoCh', 'globalThis', src)(ctx.DinoKit, ctx.DinoCh, ctx);
  }
  const errs = [];
  for (const [n, S] of Object.entries(SP)) {
    for (const t of S.things || []) {
      for (const [lv, q] of Object.entries(t.q || {})) if (VI.test(q.join(' '))) errs.push(`ch${n} ${t.w} câu ${lv}: ${q[0]}`);
      for (const [lv, c] of Object.entries(t.c || {})) if (VI.test(c)) errs.push(`ch${n} ${t.w} thẻ ${lv}: ${c}`);
    }
    if (S.boss && S.boss.win && VI.test(S.boss.win)) errs.push(`ch${n} boss.win: ${S.boss.win}`);
  }
  assert.ok(Object.keys(SP).length >= 20, 'phải đọc được các chương khung kit (' + Object.keys(SP).length + ')');
  assert.deepEqual(errs, []);
});
