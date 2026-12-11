// Tối ưu tải trang (11/12/2026): các bản chép phải khớp nguồn, để tối ưu không lặng lẽ hỏng theo thời gian.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const read = f => readFileSync(path.join(ROOT, f), 'utf8');
const PAGES = ['index.html', 'xep-hang.html', 'articles/index.html', 'dino/index.html', 'dino/progress.html', 'dino/words.html'];

test('đoạn mốc dữ liệu chèn thẳng trong /dino/ giống hệt dino/epoch.js', () => {
  const ep = read('dino/epoch.js'), code = ep.slice(ep.indexOf('(function(){')).trim();
  assert.ok(read('dino/index.html').includes(code), 'sửa dino/epoch.js thì chép lại vào <head> của dino/index.html');
});

test('phông Nunito lấy từ /fonts (không gọi Google Fonts), @font-face chèn thẳng giống fonts/nunito.css', () => {
  const css = read('fonts/nunito.css').split('\n').filter(l => l.startsWith('@font-face')).join('\n');
  assert.ok(css.length > 500);
  for (const f of PAGES) {
    const h = read(f);
    assert.ok(!/fonts\.(googleapis|gstatic)\.com/.test(h), f + ' còn gọi Google Fonts');
    assert.ok(h.includes(css), f + ' thiếu @font-face của fonts/nunito.css');
  }
  for (const m of css.matchAll(/url\(\/fonts\/([^)]+)\)/g)) readFileSync(path.join(ROOT, 'fonts', m[1]));
});

test('/dino/ tải trước game.js và đúng danh sách module 3D của service worker', () => {
  const h = read('dino/index.html'), sw = read('dino/sw.js');
  const mods = sw.match(/const V2MODS=\[(.*?)\]\.map/s)[1].split(',').map(s => s.trim().replace(/'/g, '')).filter(Boolean);
  assert.match(h, /<link rel="preload" href="game\.js" as="script">/);
  const pre = [...h.matchAll(/<link rel="modulepreload" href="\/dino\/3d\/([^"]+)">/g)].map(m => m[1]);
  assert.deepEqual(pre.sort(), mods.sort(), 'thêm module 3D vào V2MODS thì thêm cả <link rel="modulepreload"> trong dino/index.html');
});
