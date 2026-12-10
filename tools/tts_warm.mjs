// (chạy lại tạo sẵn sau lần bị huỷ ngày 10/12)
// Tạo sẵn tiếng đọc cho các câu trong dino/tts-list.txt (máy chủ lưu lại, lần sau phát ngay).
// Workers AI miễn phí chỉ đủ khoảng 7.000 ký tự mỗi ngày, nên mỗi lần chạy chỉ tạo tối đa MAX_CHARS ký tự mới
// và dừng ngay khi máy chủ báo lỗi liên tục (thường là hết lượt miễn phí trong ngày). GitHub chạy lại mỗi ngày.
import { readFileSync } from 'node:fs';
const MAX_CHARS = +(process.env.MAX_CHARS || 5000);
const list = readFileSync(new URL('../dino/tts-list.txt', import.meta.url), 'utf8').split('\n').map(s => s.trim()).filter(Boolean);
const stat = {}; let made = 0, bad = 0, lastErr = '', stop = '';
for (const t of list) {
  if (stop) break;
  try {
    const r = await fetch('https://sync.tway.dev/tts?t=' + encodeURIComponent(t));
    const b = await r.arrayBuffer();
    if (r.ok && b.byteLength > 500) {
      const e = r.headers.get('x-tts-engine') || 'cache'; stat[e] = (stat[e] || 0) + 1; bad = 0;
      if (e !== 'cache' && e !== 'store') { made += t.length; if (made >= MAX_CHARS) stop = 'đã tạo đủ ' + made + ' ký tự cho hôm nay' }
    } else { stat.fail = (stat.fail || 0) + 1; lastErr = r.status + ' ' + new TextDecoder().decode(b).slice(0, 300); if (++bad >= 5) stop = 'máy chủ lỗi liên tục: ' + lastErr }
  } catch (e) { stat.fail = (stat.fail || 0) + 1; lastErr = String(e); if (++bad >= 5) stop = 'lỗi mạng: ' + lastErr }
}
console.log('Kết quả:', JSON.stringify(stat), '| ký tự mới:', made, stop ? '| dừng vì ' + stop : '| đã đi hết danh sách');
