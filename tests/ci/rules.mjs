// Bảng "file đổi -> test E2E cần chạy" cho CI (ci/plan.mjs đọc).
// Nguyên tắc: file dùng chung cho mọi chương (máy chơi game, 3D, câu hỏi, bộ test) đổi thì chạy HẾT;
// file riêng (một chương, một trang, Worker) đổi thì chỉ chạy test của phần đó cộng một ít test khói (SMOKE).
// File nằm trong dino/ mà không khớp luật nào cũng chạy hết, cho chắc. File ngoài dino/ không khớp thì không chạy E2E.
//
// Mỗi bộ chọn: { f: 'tên file spec' } (cả file) hoặc { f, t: /tên test/ } (chỉ các test có tên khớp).

// Đổi một trong các file này = chạy toàn bộ E2E
export const ALL = [
  /^dino\/game\.js$/, /^dino\/index\.html$/,           // máy chơi game, mọi chương đều dùng
  /^dino\/3d\/(src|lib|vendor)\//,                     // phần 3D
  /^dino\/(questions|bank|buff)\.js$/,                 // ngân hàng câu hỏi, kỹ năng rơi: chương nào cũng gặp
  /^tests\/e2e\/(fixtures|helpers|server)\.mjs$/, /^tests\/e2e\/wrangler\.e2e\.toml$/,
  /^tests\/(playwright\.config\.mjs|package(-lock)?\.json)$/,
  /^tests\/ci\//, /^\.github\/workflows\/test\.yml$/,  // chính bộ chọn này: đổi thì chạy hết để thấy nó còn đúng
];

// Vài test nhanh, luôn kèm khi có E2E: trang đầu và màn chơi chương 1 vẫn mở được
export const SMOKE = [
  { f: 'pages.spec.mjs' },
  { f: 'hinh3d.spec.mjs', t: /mở bản v2/ },
  { f: 'chapters.spec.mjs', t: /^chapter 1 starts/ },
];

// Test của riêng chương N (file dino/ch/chN.js, dòng N trong dino/chapters.js)
const CH_EXTRA = {
  1: [{ f: 'progress-flow.spec.mjs', t: /^(chương 1|không sai|chơi lại|"Chơi tiếp"|hai người)/ }, { f: 'hinh3d.spec.mjs', t: /zoom-out/ }, { f: 'buff.spec.mjs' }],
  2: [{ f: 'chapter-mod.spec.mjs', t: /^móc của file chương/ }, { f: 'dao.spec.mjs' }],
  3: [{ f: 'map-mobile.spec.mjs', t: /portrait phone/ }],
  4: [{ f: 'play-extras.spec.mjs', t: /^chương 4:/ }],
  5: [{ f: 'chapter-mod.spec.mjs', t: /không tải được/ }],
  7: [{ f: 'playnow.spec.mjs' }],
  10: [{ f: 'progress-flow.spec.mjs', t: /^chương 10:/ }],
  11: [{ f: 'chapter-mod.spec.mjs', t: /chương 11/ }],
};
const esc = s => s.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
// Chương 21 trở đi dùng khung dino/kit.js: mỗi chương một test trong kit.spec.mjs (không có ch<N>.spec.mjs riêng)
export const KIT_FROM = 21;
export function chapterTests(n) {
  return [
    n >= KIT_FROM ? { f: 'kit.spec.mjs', t: new RegExp(`^chương ${n} `) } : { f: `ch${n}.spec.mjs` },
    { f: 'chapters.spec.mjs', t: new RegExp(`^chapter ${n} starts`) },
    { f: 'hinh3d.spec.mjs', t: new RegExp(`^${esc('/dino/')} chương ${n}: hình v2`) },
    ...(CH_EXTRA[n] || []),
  ];
}

// Phần chung của dino/chapters.js (không phải dòng của một chương), hoặc thêm/bớt chương: bản đồ, số chương, mở khóa
export const CHAPTERS_META = [
  { f: 'chapters.spec.mjs' }, { f: 'map-mobile.spec.mjs', t: /^map screen/ }, { f: 'chapter-mod.spec.mjs' },
  { f: 'progress-flow.spec.mjs' }, { f: 'hinh3d.spec.mjs', t: /mở bản v2/ },
];

// Worker (cloud/): các test dùng máy chủ thật sự (đảo chung, đảo riêng, hồ sơ trên mây, báo lỗi, bảng xếp hạng).
// Mọi trang game đều gọi Worker, nhưng phần còn lại đã có test Worker (Miniflare) chạy ở job "Dữ liệu + Worker".
const CLOUD = ['online', 'dao', 'play-extras', 'profile-settings', 'items', 'playnow', 'telemetry', 'daily', 'kidedit', 'epoch', 'resume', 'home']
  .map(n => ({ f: `${n}.spec.mjs` }));

// Luật theo đường dẫn: [regex, bộ chọn]; một file có thể khớp nhiều luật. [] = không cần E2E (có test khác lo).
export const RULES = [
  [/^dino\/ch\/README\.md$/, []],
  [/^dino\/3d\/(docs|tools)\/|^dino\/3d\/README\.md$/, []],                  // tài liệu, công cụ chụp ảnh
  [/^dino\/tts-list\.txt$|^dino\/tts-test\.html$/, []],                      // test dữ liệu kiểm tts-list
  [/^dino\/sw\.js$|^dino\/manifest\.webmanifest$/, [{ f: 'pwa.spec.mjs' }]],  // sw.js có test dữ liệu sw-modules
  [/^dino\/icons\//, [{ f: 'pwa.spec.mjs' }, { f: 'pages.spec.mjs' }]],
  [/^dino\/img\/ch\d+\.jpg$/, [{ f: 'map-mobile.spec.mjs', t: /^map screen/ }]],
  [/^dino\/img\//, [{ f: 'events.spec.mjs' }, { f: 'pages.spec.mjs' }]],
  [/^dino\/epoch\.js$/, [{ f: 'epoch.spec.mjs' }, { f: 'profile-settings.spec.mjs' }]],
  [/^dino\/progress\.html$/, [{ f: 'progress-flow.spec.mjs' }, { f: 'links.spec.mjs' }, { f: 'pages.spec.mjs' }]],
  [/^dino\/words\.html$/, [{ f: 'words.spec.mjs' }, { f: 'links.spec.mjs' }, { f: 'pages.spec.mjs' }]],
  [/^dino\/kit\.js$/, [{ f: 'kit.spec.mjs' }, { f: 'chapter-mod.spec.mjs' }]],  // khung chung của chương 21+
  [/^dino\/ch\/home\.js$/, [{ f: 'home.spec.mjs' }]],                  // Tổ riêng (không phải chương)
  [/^cloud\//, CLOUD],
  // Trang chủ, bảng xếp hạng, mẫu trang bài học. Riêng bài học mới (articles/) KHÔNG chạy E2E: bot đăng bài mỗi ngày.
  [/^index\.html$|^vercel\.json$/, [{ f: 'pages.spec.mjs' }, { f: 'links.spec.mjs' }, { f: 'articles.spec.mjs' }]],
  [/^xep-hang\.html$/, [{ f: 'daily.spec.mjs' }, { f: 'links.spec.mjs' }]],
  [/^tools\/social\/build_article\.py$/, [{ f: 'articles.spec.mjs' }, { f: 'links.spec.mjs' }]],
];
