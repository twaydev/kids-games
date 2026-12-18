// Cập nhật thời gian chạy từng test E2E (đo trên máy CI) vào ci/timings.json, dùng để chia test đều cho các máy.
// Cách dùng (từ thư mục tests/):
//   gh api repos/<chủ>/<repo>/actions/jobs/<id job E2E>/logs > /tmp/e2e-1.log   (mỗi job E2E một file)
//   node ci/timings-from-log.mjs /tmp/e2e-*.log
// Chỉ lấy lần chạy đạt (✓), bỏ lần chạy lại; test có trong nhiều log thì lấy trung bình. Test không còn trong log giữ số cũ.
import fs from 'node:fs';

const OUT = new URL('./timings.json', import.meta.url);
const old = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, 'utf8')) : {};
const seen = {};
const unit = { ms: 0.001, s: 1, m: 60, h: 3600 };
for (const f of process.argv.slice(2)) {
  for (const line of fs.readFileSync(f, 'utf8').split('\n')) {
    // "  ✓  12 [chromium] › e2e/ch5.spec.mjs:36:1 › tên test (3.2m)"
    const m = line.match(/✓\s+\d+ \[\w+\] › e2e\/([^:]+):\d+:\d+ › (.*) \((\d+(?:\.\d+)?)(ms|s|m|h)\)\s*$/);
    if (!m || /\(retry #\d+\)$/.test(m[2])) continue;
    const key = `${m[1]} › ${m[2]}`;
    (seen[key] ||= []).push(+m[3] * unit[m[4]]);
  }
}
const out = { ...old };
for (const [k, v] of Object.entries(seen)) out[k] = Math.round(v.reduce((a, b) => a + b, 0) / v.length);
const sorted = Object.fromEntries(Object.entries(out).sort(([a], [b]) => a.localeCompare(b)));
fs.writeFileSync(OUT, JSON.stringify(sorted, null, 1) + '\n');
console.log(`${Object.keys(seen).length} test đọc từ log, ${Object.keys(sorted).length} test trong timings.json`);
