// Tạo sẵn tiếng đọc cho mọi câu trong dino/tts-list.txt (máy chủ lưu lại, lần sau phát ngay).
// Chạy: node tools/tts_warm.mjs   (GitHub tự chạy sau mỗi lần deploy Worker hoặc khi danh sách đổi)
import { readFileSync } from 'node:fs';
const list = readFileSync(new URL('../dino/tts-list.txt', import.meta.url), 'utf8').split('\n').map(s => s.trim()).filter(Boolean);
const N = 3, stat = {}, fails = [];
let i = 0;
async function one(t) {
  for (let k = 0; k < 4; k++) {
    try {
      const r = await fetch('https://sync.tway.dev/tts?t=' + encodeURIComponent(t));
      const b = await r.arrayBuffer();
      if (r.ok && b.byteLength > 500) { const e = r.headers.get('x-tts-engine') || 'cache'; stat[e] = (stat[e] || 0) + 1; return }
      if (r.status === 400) { fails.push(t + ' -> 400'); return }
    } catch (e) { }
    await new Promise(r => setTimeout(r, 1500 * (k + 1)));
  }
  fails.push(t);
}
await Promise.all(Array.from({ length: N }, async () => { while (i < list.length) { const t = list[i++]; await one(t); if (i % 200 === 0) console.log(i + '/' + list.length, JSON.stringify(stat)) } }));
console.log('Xong', list.length, 'câu:', JSON.stringify(stat), '| lỗi:', fails.length);
fails.slice(0, 20).forEach(f => console.log('  lỗi:', f));
if (fails.length > list.length * 0.05) process.exit(1);
