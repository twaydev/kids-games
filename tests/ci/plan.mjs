// Lên kế hoạch E2E cho CI: chọn test theo các file đã đổi (ci/rules.mjs), rồi chia đều cho các máy
// theo thời gian chạy đo được trên CI (ci/timings.json), thay vì chia theo số test như --shard của Playwright.
//
// Chạy từ thư mục tests/:
//   node ci/plan.mjs --base <sha>        so với commit gốc (PR: base của PR)
//   node ci/plan.mjs --all               chạy hết (bấm tay)
//   node ci/plan.mjs --base <sha> --all-if-any   có test nào bị chọn thì chạy hết (push lên main: lưới an toàn sau khi merge)
//   node ci/plan.mjs --files a,b,c       thử bộ chọn với danh sách file tự nhập
// Ghi ra: bảng tóm tắt (stdout và GITHUB_STEP_SUMMARY), và GITHUB_OUTPUT: e2e=true|false, matrix=[{shard,of,tests}].
// Mỗi máy E2E ghi `tests` vào một file rồi chạy `npx playwright test --test-list <file>`.
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { ALL, SMOKE, RULES, CHAPTERS_META, chapterTests } from './rules.mjs';

const MAX_SHARDS = 8;
const TARGET_S = 8 * 60;   // mỗi máy chạy khoảng chừng này giây (2 test cùng lúc nên chia đôi tổng thời gian)
const WORKERS = 2;         // giống workers khi CI=1 trong playwright.config.mjs
const ROOT = new URL('../../', import.meta.url).pathname;
const E2E = new URL('../e2e/', import.meta.url).pathname;

const arg = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : undefined; };
const git = (...a) => execFileSync('git', a, { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 << 20 });

// ---- 1. Các file đã đổi
let files = null, why = [];
if (process.argv.includes('--all')) why.push('chạy hết (--all)');
else if (arg('--files') !== undefined) files = arg('--files').split(',').filter(Boolean);
else if (arg('--base')) files = git('diff', '--name-only', arg('--base'), 'HEAD').split('\n').filter(Boolean);
else { console.error('cần --base <sha>, --files a,b hoặc --all'); process.exit(2); }

// ---- 2. Chọn test
const sel = [];             // các bộ chọn {f, t?}
let all = !files;
const add = (list, reason) => { if (list.length) { sel.push(...list); why.push(reason); } };

// Dòng nào của dino/chapters.js đổi: mỗi chương nằm trên một dòng "  N: { ... }"
function chaptersDiff() {
  const base = arg('--base');
  const d = base ? git('diff', '-U0', base, 'HEAD', '--', 'dino/chapters.js') : '';
  const plus = new Set(), minus = new Set(); let meta = !base;
  for (const l of d.split('\n')) {
    if (!/^[+-]/.test(l) || /^(\+\+\+|---) /.test(l)) continue;
    const m = l.slice(1).match(/^\s*(\d+):\s*\{/);
    if (!m) { if (l.slice(1).trim()) meta = true; continue; }
    (l[0] === '+' ? plus : minus).add(+m[1]);
  }
  // chương chỉ có ở một phía = thêm hoặc bớt chương: số chương đổi, bản đồ đổi
  for (const n of plus) if (!minus.has(n)) meta = true;
  for (const n of minus) if (!plus.has(n)) meta = true;
  return { chs: [...new Set([...plus, ...minus])].sort((a, b) => a - b), meta };
}

for (const f of files || []) {
  if (all) break;
  if (ALL.some(r => r.test(f))) { all = true; why.push(`${f}: file dùng chung, chạy hết`); break; }
  let m;
  if ((m = f.match(/^dino\/ch\/ch(\d+)\.js$/))) { add(chapterTests(+m[1]), `${f}: test chương ${m[1]}`); continue; }
  if (f === 'dino/chapters.js') {
    const { chs, meta } = chaptersDiff();
    for (const n of chs) add(chapterTests(n), `${f}: dòng chương ${n} đổi`);
    if (meta) add(CHAPTERS_META, `${f}: phần chung/số chương đổi`);
    continue;
  }
  if ((m = f.match(/^tests\/e2e\/([^/]+\.spec\.mjs)$/))) {
    if (fs.existsSync(E2E + m[1])) add([{ f: m[1] }], `${f}: chính file test này`);
    continue;
  }
  const hits = RULES.filter(([r]) => r.test(f));
  if (hits.length) { for (const [, list] of hits) add(list, `${f}: ${list.length ? list.map(s => s.f.replace('.spec.mjs', '')).join(', ') : 'không cần E2E'}`); continue; }
  if (/^dino\//.test(f)) { all = true; why.push(`${f}: file game chưa có trong ci/rules.mjs, chạy hết cho chắc`); break; }
}
if (!all && sel.length) sel.push(...SMOKE);
if (!all && sel.length && process.argv.includes('--all-if-any')) { all = true; why.push('push lên main có đổi code game: chạy hết'); }

// ---- 3. Danh sách test thật (Playwright --list, không mở trình duyệt)
function listTests() {
  const out = execFileSync('npx', ['playwright', 'test', '--list', '--reporter=json'], { cwd: new URL('..', import.meta.url).pathname, encoding: 'utf8', maxBuffer: 64 << 20 });
  const tests = [];
  const walk = (s, path) => {
    for (const sp of s.specs || []) tests.push({ file: sp.file, title: [...path, sp.title].join(' › ') });
    for (const c of s.suites || []) walk(c, [...path, c.title]);
  };
  for (const s of JSON.parse(out).suites) walk(s, []);
  return tests;
}
const every = listTests();
const picked = all ? every : every.filter(x => sel.some(s => s.f === x.file && (!s.t || s.t.test(x.title))));

// ---- 4. Chia máy: file chạy 'serial' là một khối; còn lại từng test. Khối dài nhất xếp trước vào máy đang nhẹ nhất.
const timings = JSON.parse(fs.readFileSync(new URL('./timings.json', import.meta.url), 'utf8'));
const byFile = {};
for (const [k, v] of Object.entries(timings)) (byFile[k.split(' › ')[0]] ||= []).push(v);
const median = a => [...a].sort((x, y) => x - y)[a.length >> 1];
const est = x => timings[`${x.file} › ${x.title}`] ?? (byFile[x.file] ? median(byFile[x.file]) : 90);
const serial = f => /mode:\s*['"]serial['"]/.test(fs.readFileSync(E2E + f, 'utf8'));
const units = [];
const blocks = {};
for (const x of picked) {
  if (serial(x.file)) { if (!blocks[x.file]) units.push(blocks[x.file] = { tests: [], s: 0, serial: true }); blocks[x.file].tests.push(x); blocks[x.file].s += est(x); }
  else units.push({ tests: [x], s: est(x) });
}
// Khối serial chạy một luồng suốt thời gian của nó, Playwright có thể bắt đầu nó muộn: tính nặng hơn khi xếp
// để máy nhận nó bớt test khác.
for (const u of units) u.w = u.serial ? u.s * 1.5 : u.s;
const total = units.reduce((a, u) => a + u.w, 0);
// Máy cần = tổng / (2 test cùng lúc × mục tiêu). Không máy nào xong sớm hơn khối dài nhất,
// nên mục tiêu ít nhất bằng khối đó: thêm máy cũng không nhanh hơn, chỉ giành lượt máy của PR khác.
const floor = Math.max(0, ...units.map(u => u.s));
const n = picked.length ? Math.min(MAX_SHARDS, Math.max(1, Math.ceil(total / WORKERS / Math.max(TARGET_S, floor)))) : 0;
const bins = Array.from({ length: n }, () => ({ tests: [], s: 0, w: 0, max: 0 }));
for (const u of units.sort((a, b) => b.w - a.w)) {
  const b = bins.reduce((m, x) => (x.w < m.w ? x : m));
  b.tests.push(...u.tests); b.s += u.s; b.w += u.w; b.max = Math.max(b.max, u.serial ? u.s : 0, ...u.tests.map(est));
}

// ---- 5. Ghi kết quả
const fmt = s => `${Math.round(s / 60)} phút`;
const lines = [
  `### Kế hoạch E2E: ${picked.length}/${every.length} test, ${n} máy`,
  '',
  ...(why.length ? why.map(w => `- ${w}`) : ['- không có file nào cần E2E']),
  '',
  ...bins.map((b, i) => `- Máy ${i + 1}: ${b.tests.length} test, ước ${fmt(Math.max(b.s / WORKERS, b.max))} (tổng ${fmt(b.s)})`),
];
if (!all && picked.length) lines.push('', '<details><summary>Các test được chọn</summary>', '', ...picked.map(x => `- ${x.file} › ${x.title}`), '', '</details>');
console.log(lines.join('\n'));
if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, lines.join('\n') + '\n');
const matrix = bins.map((b, i) => ({ shard: i + 1, of: n, tests: b.tests.map(x => `${x.file} › ${x.title}`).join('\n') }));
if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `e2e=${n > 0}\nmatrix=${JSON.stringify(matrix)}\n`);
if (arg('--write')) fs.writeFileSync(arg('--write'), JSON.stringify(matrix, null, 1));
