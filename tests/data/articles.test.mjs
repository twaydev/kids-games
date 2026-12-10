// "Bài học mỗi ngày": articles/, sitemap.xml, robots.txt, vercel.json redirects, articles/used.json.
// The invariants come from tools/social/build_article.py (which writes them) and make_post.py (used.json).
// No network: media live on R2 (https://dino-media.tway.dev/articles/<slug>/<file>), so only URLs are checked,
// except files still committed in the repo (e.g. the 1200x630 OG image), which are parsed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, statSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const ART = path.join(ROOT, 'articles');
const SITE = 'https://kids.tway.dev';
const MEDIA = 'https://dino-media.tway.dev';
const readText = f => readFileSync(path.join(ROOT, f), 'utf8');
const readJSON = f => JSON.parse(readText(f));

const INDEX = readJSON('articles/index.json');
const USED = readJSON('articles/used.json');
const VERCEL = readJSON('vercel.json');
const ART_JSON = Object.fromEntries(INDEX.map(x => [x.slug, existsSync(path.join(ART, x.slug, 'article.json')) ? readJSON(`articles/${x.slug}/article.json`) : null]));

// ---- helpers mirroring build_article.py ----
const slugify = t => t.replace(/đ/g, 'd').replace(/Đ/g, 'D').normalize('NFD').replace(/\p{Mn}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const slugBase = w => slugify(w) + '-la-gi';
const cap = w => w.slice(0, 1).toUpperCase() + w.slice(1);
const FNAME = { image: s => s + '.jpg', story: s => s + '-doc.jpg', og: s => s + '-og.jpg', audio: s => s + '.mp3', video: (s, a) => s + (a && +a.vv > 1 ? `-v${+a.vv}` : '') + '.mp4' };  // vv = phiên bản video (quay lại)
const mkey = (slug, kind, a) => `articles/${slug}/${FNAME[kind](slug, a)}`;
const murl = (slug, kind, a) => `${MEDIA}/${mkey(slug, kind, a)}`;
const canon = slug => `${SITE}/articles/${slug}`;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*-la-gi(?:-\d+)?$/;

/** Path on the site -> file the static deployment serves (cleanUrls), or null. */
function siteFile(p) {
  p = decodeURIComponent(p.split(/[?#]/)[0]);
  const abs = path.join(ROOT, p);
  if (!abs.startsWith(ROOT)) return null;
  const isFile = f => { try { return statSync(f).isFile(); } catch { return false; } };
  if (isFile(abs)) return abs;
  if (isFile(path.join(abs, 'index.html'))) return path.join(abs, 'index.html');
  if (isFile(abs + '.html')) return abs + '.html';
  return null;
}

const decode = s => s.replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
/** All start tags of one name with their (decoded) attributes. */
function tags(html, name) {
  const out = [];
  for (const m of html.matchAll(new RegExp(`<${name}\\b([^>]*)>`, 'gi'))) {
    const attrs = {};
    for (const a of m[1].matchAll(/([\w:-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g)) attrs[a[1].toLowerCase()] = decode(a[2] ?? a[3] ?? a[4] ?? '');
    out.push(attrs);
  }
  return out;
}
const metaProp = (html, key) => tags(html, 'meta').filter(t => t.property === key || t.name === key).map(t => t.content);
const jsonLd = html => [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(m => JSON.parse(m[1]));
const visible = html => html.replace(/<script\b[\s\S]*?<\/script>/gi, '').replace(/<style\b[\s\S]*?<\/style>/gi, '');

/** Width/height from a baseline or progressive JPEG (first SOFn marker). */
function jpegSize(buf) {
  assert.ok(buf[0] === 0xff && buf[1] === 0xd8, 'not a JPEG (no SOI)');
  let i = 2;
  while (i < buf.length) {
    if (buf[i] !== 0xff) throw new Error('bad JPEG marker at ' + i);
    let m = buf[i + 1];
    while (m === 0xff) { i++; m = buf[i + 1]; }
    if (m === 0xd8 || (m >= 0xd0 && m <= 0xd7) || m === 0x01) { i += 2; continue; }
    const len = buf.readUInt16BE(i + 2);
    if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return { height: buf.readUInt16BE(i + 5), width: buf.readUInt16BE(i + 7) };
    if (m === 0xda) break;
    i += 2 + len;
  }
  throw new Error('no SOF marker found');
}

/** Minimal XML well-formedness: one root, balanced tags, legal entities, nothing but whitespace outside. */
function checkXml(xml) {
  assert.match(xml, /^<\?xml version="1\.0" encoding="UTF-8"\?>\s*</, 'XML declaration first');
  const body = xml.replace(/^<\?xml[^?]*\?>/, '');
  const stack = [];
  let roots = 0, last = 0;
  for (const m of body.matchAll(/<(\/?)([A-Za-z_][\w:.-]*)((?:\s+[\w:.-]+="[^"<]*")*)\s*(\/?)>|<!--[\s\S]*?-->/g)) {
    const between = body.slice(last, m.index);
    assert.ok(!/[<>]/.test(between), `stray markup near: ${between.slice(0, 60)}`);
    assert.ok(!/&(?!(amp|lt|gt|quot|apos|#\d+|#x[0-9a-f]+);)/i.test(between), `bad entity in: ${between.slice(0, 60)}`);
    if (!stack.length) assert.equal(between.trim(), '', 'text outside the root element');
    last = m.index + m[0].length;
    if (m[0].startsWith('<!--')) continue;
    const [, close, name, , selfClose] = m;
    if (close) assert.equal(stack.pop(), name, `mismatched </${name}>`);
    else { if (!stack.length) roots++; if (!selfClose) stack.push(name); }
  }
  assert.equal(body.slice(last).trim(), '', 'trailing content after root');
  assert.deepEqual(stack, [], 'unclosed elements');
  assert.equal(roots, 1, 'exactly one root element');
}

// ---------------------------------------------------------------- index.json / folders

test('index.json: không rỗng, đủ trường, n = 1..N theo ngày, mỗi ngày một bài', () => {
  assert.ok(Array.isArray(INDEX) && INDEX.length > 0);
  INDEX.forEach((x, k) => {
    // "vi" có thể thiếu ở bài cũ đã đổi slug (migrate() không thêm vào index.json); trang dùng nghia.json thay thế
    for (const f of ['n', 'slug', 'date', 'word', 'pic', 'level']) assert.ok(x[f] !== undefined && x[f] !== '', `${x.slug || k}: thiếu ${f}`);
    assert.ok('event' in x, `${x.slug}: thiếu event`);
    assert.match(x.date, ISO_DATE);
    assert.ok(!Number.isNaN(Date.parse(x.date)), `${x.slug}: ngày sai ${x.date}`);
    assert.equal(x.n, k + 1, `${x.slug}: n phải là ${k + 1} (rebuild đánh số lại theo ngày)`);
    assert.ok(['starters', 'movers', 'flyers'].includes(x.level), `${x.slug}: level ${x.level}`);
    assert.ok([null, 'xmas', 'tet'].includes(x.event), `${x.slug}: event ${x.event}`);
    if (x.old !== undefined) assert.ok(Array.isArray(x.old) && x.old.every(o => o.startsWith('/articles/')), `${x.slug}: old`);
  });
  const dates = INDEX.map(x => x.date);
  assert.deepEqual(dates, [...dates].sort(), 'xếp theo ngày tăng dần');
  assert.equal(new Set(dates).size, dates.length, 'mỗi ngày chỉ một bài');
});

test('slug: đúng dạng "<từ>-la-gi[-k]", khớp từ, không trùng', () => {
  const seen = new Set();
  for (const x of INDEX) {
    assert.match(x.slug, SLUG_RE, x.slug);
    const base = slugBase(x.word);
    assert.ok(x.slug === base || new RegExp(`^${base}-\\d+$`).test(x.slug), `${x.slug}: phải là ${base} hoặc ${base}-k`);
    assert.ok(!seen.has(x.slug), 'slug trùng: ' + x.slug);
    seen.add(x.slug);
  }
});

test('mỗi bài có thư mục với index.html, article.json và ảnh OG', () => {
  for (const x of INDEX) {
    const d = path.join(ART, x.slug);
    assert.ok(existsSync(path.join(d, 'index.html')), `${x.slug}/index.html`);
    assert.ok(ART_JSON[x.slug], `${x.slug}/article.json`);
    // push_media.sh đẩy mọi *.jpg lên R2 rồi xoá khỏi kho, nên ảnh OG có thể chỉ còn trên R2: khi đó article.json.og vẫn là true.
    const og = path.join(d, FNAME.og(x.slug));
    assert.ok(existsSync(og) || ART_JSON[x.slug].og === true, `${x.slug}: không có ảnh OG (cả trong kho lẫn trên R2)`);
  }
  // Không có thư mục bài "mồ côi" (không nằm trong index.json): trang đó không có trong sitemap/danh sách
  const dirs = readdirSync(ART, { withFileTypes: true }).filter(e => e.isDirectory()).map(e => e.name).sort();
  assert.deepEqual(dirs, INDEX.map(x => x.slug).sort(), 'thư mục trong articles/ khớp index.json');
});

test('ảnh OG trong kho đúng 1200x630 (JPEG)', () => {
  let n = 0;
  for (const x of INDEX) {
    const f = path.join(ART, x.slug, FNAME.og(x.slug));
    if (!existsSync(f)) continue;
    n++;
    assert.deepEqual(jpegSize(readFileSync(f)), { width: 1200, height: 630 }, f);
    assert.equal(ART_JSON[x.slug].og, true, `${x.slug}: có file OG nhưng article.json.og không phải true (trang sẽ dùng ảnh vuông)`);
  }
  assert.ok(n > 0 || INDEX.every(x => ART_JSON[x.slug].og), 'không bài nào có ảnh OG');
});

test('article.json khớp index.json', () => {
  for (const x of INDEX) {
    const a = ART_JSON[x.slug];
    for (const k of ['n', 'slug', 'date', 'word', 'pic', 'level', 'event']) assert.deepEqual(a[k], x[k], `${x.slug}: ${k}`);
    if ('vi' in x) assert.equal(x.vi, a.vi, `${x.slug}: vi`);
    assert.ok(a.vi, `${x.slug}: article.json thiếu nghĩa tiếng Việt`);
    for (const k of ['desc', 'levelName', 'type']) assert.ok(typeof a[k] === 'string' && a[k].trim(), `${x.slug}: ${k}`);
    assert.equal(a.levelName, { xmas: 'Giáng sinh', tet: 'Tết' }[a.event] || cap(a.level), `${x.slug}: levelName`);
    assert.ok(Array.isArray(a.quiz) && a.quiz.length >= 2 && a.quiz.length <= 4, `${x.slug}: quiz`);
    assert.equal(a.quiz.filter(q => q === a.pic).length, 1, `${x.slug}: quiz phải có đúng một hình đúng`);
    assert.equal(new Set(a.quiz).size, a.quiz.length, `${x.slug}: quiz có hình trùng`);
    for (const k of ['audio', 'video']) assert.equal(typeof a[k], 'boolean', `${x.slug}: ${k}`);
  }
});

// ---------------------------------------------------------------- article pages

for (const x of INDEX) {
  test(`trang bài /articles/${x.slug}: head, SEO, JSON-LD, nội dung`, () => {
    const a = ART_JSON[x.slug];
    const html = readText(`articles/${x.slug}/index.html`);
    const url = canon(x.slug);
    const W = cap(a.word);

    const titles = [...html.matchAll(/<title>([\s\S]*?)<\/title>/g)].map(m => decode(m[1]));
    assert.equal(titles.length, 1, 'một <title>');
    assert.ok(titles[0].startsWith(`${W} là gì?`), 'title: ' + titles[0]);
    const desc = metaProp(html, 'description');
    assert.equal(desc.length, 1, 'một meta description');
    assert.ok(desc[0].length >= 50 && desc[0].length <= 160, `description dài ${desc[0].length}`);
    assert.ok(desc[0].includes(W), 'description có từ');
    if (a.vi) assert.ok(desc[0].includes(a.vi), 'description có nghĩa tiếng Việt');

    const canons = tags(html, 'link').filter(t => t.rel === 'canonical').map(t => t.href);
    assert.deepEqual(canons, [url], 'canonical');
    assert.deepEqual(metaProp(html, 'og:url'), [url], 'og:url');
    assert.deepEqual(metaProp(html, 'og:type'), ['article']);
    assert.deepEqual(metaProp(html, 'og:title'), titles);
    assert.deepEqual(metaProp(html, 'og:description'), desc);

    // og:image: ảnh ngang trên R2 (khoá = đường dẫn của file trong kho), hoặc ảnh vuông khi bài không có OG
    const ogi = metaProp(html, 'og:image');
    assert.equal(ogi.length, 1, 'một og:image');
    assert.match(ogi[0], /^https:\/\//, 'og:image phải là URL tuyệt đối');
    assert.equal(ogi[0], a.og ? murl(x.slug, 'og') : murl(x.slug, 'image'));
    if (a.og) {
      const key = new URL(ogi[0]).pathname.slice(1);
      const local = path.join(ROOT, key);
      // Nếu file vẫn trong kho thì phải là đúng file này (cùng khoá trên R2)
      if (existsSync(path.join(ART, x.slug, FNAME.og(x.slug)))) assert.ok(existsSync(local), `og:image ${ogi[0]} không ứng với file trong kho`);
      assert.deepEqual(metaProp(html, 'og:image:width'), ['1200']);
      assert.deepEqual(metaProp(html, 'og:image:height'), ['630']);
    }
    assert.deepEqual(metaProp(html, 'twitter:card'), ['summary_large_image']);
    assert.deepEqual(tags(html, 'html')[0], { lang: 'vi' });

    // JSON-LD: mọi khối parse được; Article + BreadcrumbList (+ VideoObject khi có video)
    const lds = jsonLd(html);
    const nBlocks = (html.match(/application\/ld\+json/g) || []).length;
    assert.equal(lds.length, nBlocks, 'mọi khối ld+json đều parse được');
    const byType = Object.fromEntries(lds.map(o => [o['@type'], o]));
    for (const o of lds) assert.equal(o['@context'], 'https://schema.org');
    const art = byType.Article;
    assert.ok(art, 'có Article');
    assert.equal(art.mainEntityOfPage, url);
    assert.equal(art.headline, `${W} là gì?`);
    assert.equal(art.description, desc[0]);
    assert.equal(art.datePublished.slice(0, 10), a.date);
    assert.ok(!Number.isNaN(Date.parse(art.datePublished)) && !Number.isNaN(Date.parse(art.dateModified)));
    assert.equal(art.image[0], ogi[0], 'Article.image[0] = og:image');
    assert.equal(art.about.name, a.word);
    assert.equal(art.publisher.url, SITE + '/');
    assert.ok(siteFile(new URL(art.publisher.logo).pathname), 'logo tồn tại: ' + art.publisher.logo);
    const bc = byType.BreadcrumbList;
    assert.ok(bc, 'có BreadcrumbList');
    assert.deepEqual(bc.itemListElement.map(i => [i.position, i.item]), [[1, SITE + '/'], [2, SITE + '/articles'], [3, url]]);
    if (a.video) {
      const v = byType.VideoObject;
      assert.ok(v, 'có VideoObject');
      assert.equal(v.contentUrl, murl(x.slug, 'video', a));
      assert.match(v.duration, /^PT\d+S$/);
      assert.equal(v.uploadDate, art.datePublished);
      assert.deepEqual(metaProp(html, 'og:video'), [murl(x.slug, 'video', a)]);
    }
    // Mọi URL trong JSON-LD đều tuyệt đối, URL của trang mình trỏ tới trang có thật
    const urls = JSON.stringify(lds).match(/"https?:[^"]*"/g).map(s => JSON.parse(s));
    for (const u of urls) {
      assert.match(u, /^https:\/\//, u);
      if (u.startsWith(SITE)) assert.ok(siteFile(new URL(u).pathname), 'JSON-LD trỏ tới trang không tồn tại: ' + u);
    }
    assert.ok(!/(?:^|[^\w])(None|undefined|NaN)(?:[^\w]|$)|:\s*null\b/.test(JSON.stringify(lds)), 'JSON-LD có giá trị rỗng');

    // Không còn chỗ trống của khuôn ({W}, {E}, {VI}…), None/undefined của Python/JS trong phần nhìn thấy
    const vis = visible(html);
    assert.ok(!/\{[A-Z]+\}|\{\{|\}\}|\$\{/.test(vis), 'còn placeholder: ' + (vis.match(/\{[A-Z]+\}|\{\{|\}\}|\$\{/) || [])[0]);
    assert.ok(!/>[^<]*\b(None|undefined|NaN|null|\[object Object\])\b[^<]*</.test(vis), 'còn None/undefined trong chữ');
    assert.ok(!/="(None|undefined|NaN|null|)"/.test(vis.replace(/alt=""/g, '').replace(/data-(zalo|copy|say)=""/g, '')), 'thuộc tính rỗng/None');

    // Nội dung: từ, nghĩa, câu đố
    assert.match(html, new RegExp(`<h1[^>]*><span>${W}</span> là gì\\?</h1>`), 'h1');
    assert.ok(html.includes(`<b lang="en">${a.word}</b>`), 'từ tiếng Anh');
    if (a.vi) assert.ok(html.includes(`<span class="vi">${a.vi}</span>`), 'nghĩa tiếng Việt');
    const opts = tags(html, 'button').filter(t => 'data-ok' in t);
    assert.equal(opts.length, a.quiz.length, 'số nút câu đố');
    assert.equal(opts.filter(t => t['data-ok'] === '1').length, 1, 'đúng một nút đúng');
    assert.equal(opts.find(t => t['data-ok'] === '1')['aria-label'], `Chọn hình ${a.pic}`);
    assert.equal(tags(html, 'audio').length, a.audio ? 1 : 0, 'audio');
    if (a.audio) {
      assert.equal(tags(html, 'audio')[0].src, murl(x.slug, 'audio'));
      assert.ok(html.includes('data-say'), 'nút Nghe Mầm đọc');
    }
    const vids = tags(html, 'video');
    assert.equal(vids.length, a.video ? 1 : 0, 'video');
    if (a.video) {
      assert.equal(vids[0].src, murl(x.slug, 'video', a));
      assert.equal(vids[0].poster, murl(x.slug, 'story'));
    }

    // Chia sẻ: Facebook nhận canonical; nút TikTok tải video qua /media (rewrite sang R2), Zalo/chép link dùng data-url
    const shares = tags(html, 'div').filter(t => /\bshare\b/.test(t.class || ''));
    assert.ok(shares.length >= 1);
    for (const s of shares) assert.equal(s['data-url'], url, 'data-url của khối chia sẻ');
    const fb = tags(html, 'a').filter(t => t.class === 'fb').map(t => t.href);
    assert.ok(fb.length >= 1);
    for (const h of fb) assert.equal(h, 'https://www.facebook.com/sharer/sharer.php?u=' + encodeURIComponent(url));
    const tt = tags(html, 'button').filter(t => 'data-tiktok' in t).map(t => t['data-tiktok']);
    assert.deepEqual(tt, a.video ? ['/media/' + mkey(x.slug, 'video', a)] : []);
    const rw = (VERCEL.rewrites || []).find(r => r.source === '/media/:path*');
    assert.equal(rw && rw.destination, MEDIA + '/:path*', 'vercel.json phải có rewrite /media/:path* -> R2');

    // Liên kết trong trang (cùng site) trỏ tới file có thật
    for (const t of [...tags(html, 'a'), ...tags(html, 'link')]) {
      const h = t.href;
      if (!h || !h.startsWith('/') || h.startsWith('//')) continue;
      assert.ok(siteFile(h), `liên kết hỏng trong ${x.slug}: ${h}`);
    }
    // Bài trước/sau
    const k = INDEX.indexOf(x);
    const prev = tags(html, 'a').filter(t => t.rel === 'prev').map(t => t.href);
    const next = tags(html, 'a').filter(t => t.rel === 'next').map(t => t.href);
    assert.deepEqual(prev, k > 0 ? [`/articles/${INDEX[k - 1].slug}`] : []);
    assert.deepEqual(next, k + 1 < INDEX.length ? [`/articles/${INDEX[k + 1].slug}`] : []);
  });
}

// ---------------------------------------------------------------- listing /articles

test('/articles: trang tĩnh, liệt kê mọi bài (mới nhất trước), JSON-LD khớp', () => {
  const html = readText('articles/index.html');
  assert.ok(!html.includes('index.json'), 'trang danh sách được build_article.py viết sẵn, không đọc index.json lúc chạy');
  assert.deepEqual(tags(html, 'link').filter(t => t.rel === 'canonical').map(t => t.href), [SITE + '/articles']);
  assert.deepEqual(metaProp(html, 'og:url'), [SITE + '/articles']);
  const ogi = metaProp(html, 'og:image');
  assert.equal(ogi.length, 1);
  assert.match(ogi[0], /^https:\/\//);
  assert.equal(ogi[0], murl(INDEX.at(-1).slug, 'image'), 'og:image = ảnh vuông của bài mới nhất');
  assert.equal(metaProp(html, 'description').length, 1);
  const cards = tags(html, 'a').filter(t => t.class === 'ch').map(t => t.href);
  assert.deepEqual(cards, [...INDEX].reverse().map(x => `/articles/${x.slug}`), 'thẻ bài: đủ, mới nhất trước');
  for (const x of INDEX) {
    assert.ok(html.includes(`Bài #${x.n} · `), `thẻ có "Bài #${x.n}"`);
    assert.ok(html.includes(`<b>${cap(x.word)} là gì? ${x.pic}</b>`), `thẻ có từ ${x.word}`);
    const vi = x.vi || ART_JSON[x.slug].vi;
    assert.ok(html.includes(`<span>${vi}</span>`), `thẻ có nghĩa ${vi}`);
  }
  const lds = jsonLd(html);
  assert.equal(lds.length, (html.match(/application\/ld\+json/g) || []).length);
  const cp = lds.find(o => o['@type'] === 'CollectionPage');
  assert.ok(cp);
  assert.equal(cp.url, SITE + '/articles');
  assert.deepEqual(cp.mainEntity.itemListElement.map(i => [i.position, i.url]), [...INDEX].reverse().map((x, k) => [k + 1, canon(x.slug)]));
  const vis = visible(html);
  assert.ok(!/\{[A-Z]+\}|\{\{|\}\}|\$\{/.test(vis), 'còn placeholder');
  assert.ok(!/>[^<]*\b(None|undefined|NaN|null)\b[^<]*</.test(vis), 'còn None/undefined');
  for (const t of [...tags(html, 'a'), ...tags(html, 'link')]) {
    const h = t.href;
    if (h && h.startsWith('/') && !h.startsWith('//')) assert.ok(siteFile(h), 'liên kết hỏng: ' + h);
  }
});

test('trang chủ: menu và cuối trang có "Bài học mỗi ngày" -> /articles', () => {
  const html = readText('index.html');
  const nav = html.slice(html.indexOf('<header class="nav">'), html.indexOf('</header>'));
  assert.ok(tags(nav, 'a').some(t => t.href === '/articles'), 'menu có /articles');
  assert.match(nav, /<a[^>]*href="\/articles"[^>]*>Bài học mỗi ngày<\/a>/);
  const foot = html.slice(html.indexOf('<footer>'), html.indexOf('</footer>'));
  for (const [href, text] of [['/dino/', 'Vào game'], ['/articles', 'Bài học mỗi ngày'], ['/dino/progress', 'Tiến độ học'], ['/dino/words', 'Kho từ vựng']]) {
    assert.match(foot, new RegExp(`<a href="${href.replace(/\//g, '\\/')}">${text}</a>`), `footer: ${text}`);
    assert.ok(siteFile(href), href);
  }
});

// ---------------------------------------------------------------- sitemap / robots

test('sitemap.xml: đúng XML, có trang chủ, /articles và mọi bài, không có trang không tồn tại', () => {
  const xml = readText('sitemap.xml');
  checkXml(xml);
  assert.match(xml, /<urlset xmlns="http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9">/);
  const urls = [...xml.matchAll(/<url>([\s\S]*?)<\/url>/g)].map(m => {
    const get = k => (m[1].match(new RegExp(`<${k}>([^<]*)</${k}>`)) || [])[1];
    return { loc: get('loc'), lastmod: get('lastmod'), changefreq: get('changefreq'), priority: get('priority') };
  });
  assert.equal(urls.length, (xml.match(/<url>/g) || []).length);
  const locs = urls.map(u => u.loc);
  assert.equal(new Set(locs).size, locs.length, 'loc trùng');
  for (const u of urls) {
    assert.ok(u.loc && u.loc.startsWith(SITE + '/'), 'loc tuyệt đối: ' + u.loc);
    assert.ok(siteFile(new URL(u.loc).pathname), 'sitemap có trang không tồn tại: ' + u.loc);
    assert.ok(!(VERCEL.redirects || []).some(r => r.source === new URL(u.loc).pathname), 'sitemap có URL bị chuyển hướng: ' + u.loc);
    if (u.lastmod) assert.match(u.lastmod, ISO_DATE);
    assert.ok(['always', 'hourly', 'daily', 'weekly', 'monthly', 'yearly', 'never'].includes(u.changefreq), u.loc + ' changefreq');
    assert.ok(+u.priority >= 0 && +u.priority <= 1, u.loc + ' priority');
  }
  for (const must of [SITE + '/', SITE + '/articles']) assert.ok(locs.includes(must), 'thiếu ' + must);
  for (const x of INDEX) {
    const u = urls.find(y => y.loc === canon(x.slug));
    assert.ok(u, 'sitemap thiếu bài ' + x.slug);
    assert.equal(u.lastmod, x.date, x.slug + ' lastmod');
  }
  // Mọi URL bài trong sitemap đều có trong index.json
  const artLocs = locs.filter(l => l.startsWith(SITE + '/articles/'));
  assert.deepEqual(artLocs.sort(), INDEX.map(x => canon(x.slug)).sort());
  assert.equal(urls.find(u => u.loc === SITE + '/articles').lastmod, INDEX.at(-1).date, '/articles lastmod = ngày bài mới nhất');
});

test('robots.txt: cho phép thu thập và trỏ tới sitemap', () => {
  const txt = readText('robots.txt');
  assert.match(txt, /^User-agent: \*$/m);
  assert.ok(!/^Disallow:\s*\/\s*$/m.test(txt), 'không chặn toàn bộ trang');
  assert.ok(!/^Disallow:\s*\/articles/m.test(txt), 'không chặn /articles');
  const sm = [...txt.matchAll(/^Sitemap:\s*(\S+)\s*$/gm)].map(m => m[1]);
  assert.deepEqual(sm, [SITE + '/sitemap.xml']);
});

// ---------------------------------------------------------------- vercel.json redirects

test('vercel.json: chuyển hướng đường dẫn cũ tới bài có thật, không vòng lặp, khớp "old" trong index.json', () => {
  const R = VERCEL.redirects || [];
  const sources = R.map(r => r.source);
  assert.equal(new Set(sources).size, sources.length, 'source trùng');
  for (const r of R) {
    assert.ok(r.source.startsWith('/') && r.destination.startsWith('/'), JSON.stringify(r));
    assert.notEqual(r.source, r.destination, 'tự chuyển về chính nó: ' + r.source);
    assert.equal(r.permanent, true, r.source + ': phải là chuyển hướng vĩnh viễn (301/308)');
    assert.ok(siteFile(r.destination), `${r.source} -> ${r.destination}: đích không tồn tại`);
    assert.ok(!sources.includes(r.destination), `${r.source} -> ${r.destination}: chuỗi/vòng chuyển hướng`);
    if (r.source.startsWith('/articles/')) {
      assert.ok(!INDEX.some(x => `/articles/${x.slug}` === r.source), `${r.source} đang che mất một bài có thật`);
    }
  }
  // build_article.redirects(): mỗi đường dẫn "old" của một bài -> /articles/<slug>, và chỉ những cái đó
  const want = INDEX.flatMap(x => (x.old || []).map(o => [o, `/articles/${x.slug}`])).sort();
  const have = R.filter(r => r.source.startsWith('/articles/')).map(r => [r.source, r.destination]).sort();
  assert.deepEqual(have, want);
});

// ---------------------------------------------------------------- used.json

test('used.json: từ đã dùng (make_post.py --state articles/used.json) khớp index.json', () => {
  assert.equal(typeof USED, 'object');
  assert.ok(!Array.isArray(USED));
  for (const [w, d] of Object.entries(USED)) {
    assert.equal(w, w.toLowerCase(), 'khoá là từ viết thường: ' + w);
    assert.match(d, ISO_DATE, `${w}: ${d}`);
  }
  // Mỗi bài: từ của bài có trong used.json; lần dùng mới nhất của từ đó là ngày của bài mới nhất dùng nó
  const lastUse = {};
  for (const x of INDEX) lastUse[x.word.toLowerCase()] = x.date;
  for (const [w, d] of Object.entries(lastUse)) {
    assert.ok(w in USED, `used.json thiếu "${w}" (make_post có thể chọn lại từ này trong 60 ngày)`);
    assert.ok(USED[w] >= d, `used.json["${w}"] = ${USED[w]} cũ hơn bài ngày ${d}`);
  }
});
