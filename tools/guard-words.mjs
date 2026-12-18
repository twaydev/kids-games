// Sinh cloud/guard-words.js: từ vựng (từ, gợi ý) theo cấp, lấy từ dino/questions.js, cho lính gác Tổ riêng (máy chủ tự ra đề
// và tự chấm khi đột kích, nên Worker cần có sẵn từ). Chạy lại khi sửa VOC trong questions.js:
//   node tools/guard-words.mjs          (ghi file)
//   node tools/guard-words.mjs --check  (chỉ kiểm, sai thì thoát mã 1; test dữ liệu gọi hàm build())
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const OUT = path.join(ROOT, 'cloud/guard-words.js');
export function build() {
  const win = {};
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'dino/questions.js'), 'utf8'), { window: win });
  const o = {};
  for (const lv of ['starters', 'movers', 'flyers']) o[lv] = (win.QBANK[lv].VOC || []).filter(([w, d]) => w && d && w.length <= 24).map(([w, d]) => [w, d]);
  return '// TỰ SINH bởi tools/guard-words.mjs từ dino/questions.js: đừng sửa tay.\n// Từ vựng [từ, gợi ý] theo cấp cho câu hỏi lính gác khi đột kích Tổ riêng.\nexport default ' + JSON.stringify(o) + ';\n';
}
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const s = build();
  if (process.argv.includes('--check')) { if (fs.readFileSync(OUT, 'utf8') !== s) { console.error('cloud/guard-words.js cũ: chạy node tools/guard-words.mjs'); process.exit(1); } }
  else { fs.writeFileSync(OUT, s); console.log('ghi', OUT, s.length, 'byte'); }
}
