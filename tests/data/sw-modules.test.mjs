// Chơi khi mất mạng: service worker (dino/sw.js) phải lưu sẵn MỌI module 3D mà game nạp qua dino2/src/v1bridge.js.
// Thêm module mới mà quên thêm vào V2MODS thì lần mở đầu tiên khi mất mạng sẽ hỏng: test này bắt lỗi đó.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const html = fs.readFileSync(path.join(ROOT, 'dino/index.html'), 'utf8');
const sw = fs.readFileSync(path.join(ROOT, 'dino/sw.js'), 'utf8');
const map = JSON.parse(html.match(/<script type="importmap">([\s\S]*?)<\/script>/)[1]).imports;

/** Đường dẫn (tính từ gốc repo) của mọi module ES mà file `rel` kéo theo, kể cả chính nó. */
function closure(rel, seen = new Set()) {
  if (seen.has(rel)) return seen;
  seen.add(rel);
  const src = fs.readFileSync(path.join(ROOT, rel), 'utf8');
  for (const m of src.matchAll(/(?:import|export)\b[^'"]*?from\s*['"]([^'"]+)['"]|import\s*['"]([^'"]+)['"]/g)) {
    const spec = m[1] || m[2];
    const to = map[spec] ? path.normalize(path.join('dino', map[spec])) : path.normalize(path.join(path.dirname(rel), spec));
    closure(to, seen);
  }
  return seen;
}

test('sw.js lưu sẵn game.js và mọi module 3D của /dino/', () => {
  const mods = [...closure('dino2/src/v1bridge.js'), path.normalize(path.join('dino', map.three))];
  const listed = new Set([...sw.matchAll(/'([^']+\.js)'/g)].map(m => m[1].replace(/^\/dino2\//, 'dino2/').replace(/^\//, '')));
  const v2 = sw.match(/const V2MODS=\[([\s\S]*?)\]\.map/)[1];
  for (const f of [...v2.matchAll(/'([^']+)'/g)].map(m => 'dino2/' + m[1])) listed.add(f);
  assert.ok(listed.has('dino/game.js'), 'thiếu /dino/game.js');
  const miss = [...new Set(mods)].filter(f => !listed.has(f));
  assert.deepEqual(miss, [], 'sw.js (V2MODS) thiếu: ' + miss.join(', '));
  for (const f of listed) if (/^dino2?\//.test(f)) assert.ok(fs.existsSync(path.join(ROOT, f)), 'sw.js liệt kê file không có: ' + f);
});
