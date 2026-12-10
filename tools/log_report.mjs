// Lấy báo cáo lỗi và thời gian tải của một ngày (mặc định: hôm qua theo UTC) rồi viết ra report.md.
// Cần biến môi trường LOG_KEY. Dùng trong GitHub Actions (error-report.yml).
import { writeFileSync } from 'node:fs';
const day = process.env.DAY || new Date(Date.now() - 864e5).toISOString().slice(0, 10);
const r = await fetch('https://sync.tway.dev/log/dump?day=' + day, { headers: { 'x-log-key': process.env.LOG_KEY || '' } });
if (!r.ok) { console.error('Không lấy được báo cáo:', r.status, await r.text()); process.exit(1); }
const L = await r.json();
const q = (a, p) => { if (!a || !a.length) return '–'; const s = [...a].sort((x, y) => x - y); const v = s[Math.min(s.length - 1, Math.floor(p * s.length))]; return (v / 1000).toFixed(1) + 's'; };
const lines = [`## ${day}`, ''];
if (!L) { lines.push('Không có dữ liệu trong ngày.'); }
else {
  const P = L.perf || {}, E = Object.values(L.errs || {}).sort((a, b) => b.n - a.n);
  lines.push(`**Số lần mở game:** ${P.n || 0} · **Số loại lỗi:** ${E.length} · **Tổng lượt lỗi:** ${E.reduce((a, e) => a + e.n, 0)}`, '');
  lines.push('### Thời gian tải (trung vị / 90% số lần nhanh hơn)', '', '| Thiết bị | Phản hồi đầu tiên | Dựng trang | Tải xong | Trang đầu sẵn sàng | Khung hình game đầu tiên | Số mẫu |', '|---|---|---|---|---|---|---|');
  for (const dev of ['mobile', 'desktop']) {
    const g = k => P[dev + ':' + k]; const n = (g('home') || g('load') || []).length; if (!n) continue;
    lines.push(`| ${dev === 'mobile' ? 'Điện thoại' : 'Máy tính'} | ${['ttfb', 'dcl', 'load', 'home', 'frame'].map(k => q(g(k), .5) + ' / ' + q(g(k), .9)).join(' | ')} | ${n} |`);
  }
  lines.push('', '### Lỗi', '');
  if (!E.length) lines.push('Không có lỗi. 🎉');
  else {
    lines.push('| Lần | Lỗi | Vị trí | Máy | Phiên bản |', '|---|---|---|---|---|');
    const top = o => Object.entries(o || {}).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, v]) => `${k} (${v})`).join(', ');
    const esc = s => String(s).replace(/\|/g, '\\|').replace(/\n/g, ' ');
    for (const e of E.slice(0, 40)) lines.push(`| ${e.n} | ${esc(e.msg).slice(0, 160)} | ${esc(e.src || '?')}:${e.line} | ${esc(top(e.ua))} | ${esc(top(e.b))} |`);
    const st = E.filter(e => e.stack).slice(0, 5);
    if (st.length) { lines.push('', '<details><summary>Stack của 5 lỗi đầu</summary>', ''); for (const e of st) lines.push('```', esc(e.msg).slice(0, 160), e.stack.slice(0, 600), '```'); lines.push('</details>'); }
  }
}
writeFileSync('report.md', lines.join('\n') + '\n');
console.log(lines.join('\n'));
