// Tạo sẵn tiếng đọc cho các câu trong dino/tts-list.txt (máy chủ lưu lại, lần sau phát ngay).
// Máy chủ giới hạn 30 câu mới mỗi phút cho mỗi IP và có trần chi phí mỗi ngày; mỗi lần chạy tạo tối đa MAX_CHARS ký tự mới
// và dừng ngay khi máy chủ báo lỗi liên tục (thường là hết lượt miễn phí trong ngày). GitHub chạy lại mỗi ngày.
import { readFileSync } from 'node:fs';
const MAX_CHARS = +(process.env.MAX_CHARS || 5000);
const list = readFileSync(new URL('../dino/tts-list.txt', import.meta.url), 'utf8').split('\n').map(s => s.trim()).filter(Boolean);
const stat = {}; let made = 0, bad = 0, lastErr = '', stop = '';
for (const t of list) {
  if (stop) break;
  try {
    const r = await fetch('https://sync.tway.dev/tts?t=' + encodeURIComponent(t), { headers: { origin: 'https://kids.tway.dev' } });
    const b = await r.arrayBuffer();
    if (r.ok && b.byteLength > 500) {
      const e = r.headers.get('x-tts-engine') || 'cache'; stat[e] = (stat[e] || 0) + 1; bad = 0;
      if (e !== 'cache' && e !== 'store') { made += t.length; if (made >= MAX_CHARS) stop = 'đã tạo đủ ' + made + ' ký tự cho hôm nay' }
    } else if (r.status === 429) {
      const msg = new TextDecoder().decode(b);
      if (msg.includes('daily')) { stop = 'đã chạm trần chi phí trong ngày'; break }
      await new Promise(z => setTimeout(z, 20000)); list.push(t); continue; // bị giới hạn tốc độ: chờ rồi thử lại sau
    } else { stat.fail = (stat.fail || 0) + 1; lastErr = r.status + ' ' + new TextDecoder().decode(b).slice(0, 300); if (++bad >= 5) stop = 'máy chủ lỗi liên tục: ' + lastErr }
  } catch (e) { stat.fail = (stat.fail || 0) + 1; lastErr = String(e); if (++bad >= 5) stop = 'lỗi mạng: ' + lastErr }
}
console.log('Kết quả:', JSON.stringify(stat), '| ký tự mới:', made, stop ? '| dừng vì ' + stop : '| đã đi hết danh sách');
