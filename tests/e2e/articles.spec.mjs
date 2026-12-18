// "Bài học mỗi ngày" (/articles): listing, each article page (word, meaning, quiz, share buttons, "Nghe Mầm đọc"),
// old URLs redirected by vercel.json, and the landing-page nav link. Media come from the offline /media stub
// (e2e/server.mjs) and the dino-media.tway.dev route (e2e/fixtures.mjs). The fixture fails a test on any JS error.
import { test, expect } from './fixtures.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const json = f => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8'));
const INDEX = json('articles/index.json');
const REDIRECTS = (json('vercel.json').redirects || []).filter(r => r.source.startsWith('/articles/'));
const SITE = 'https://kids.tway.dev';
const cap = w => w.slice(0, 1).toUpperCase() + w.slice(1);

test('/articles liệt kê mọi bài trong index.json, mới nhất trước, liên kết mở được', async ({ page }) => {
  const res = await page.goto('/articles');
  expect(res.status()).toBe(200);
  await expect(page).toHaveTitle(/Bài học tiếng Anh mỗi ngày/);
  const cards = page.locator('a.ch');
  await expect(cards).toHaveCount(INDEX.length);
  const newestFirst = [...INDEX].reverse();
  for (const [k, x] of newestFirst.entries()) {
    const c = cards.nth(k);
    await expect(c).toHaveAttribute('href', `/articles/${x.slug}`);
    await expect(c).toContainText(`${cap(x.word)} là gì?`);
    await expect(c).toContainText(`Bài #${x.n}`);
    const vi = x.vi || json(`articles/${x.slug}/article.json`).vi;
    await expect(c).toContainText(vi);
    // Ảnh thẻ (trên R2) tải được qua stub. Ảnh để loading="lazy": thẻ ở xa dưới trang chỉ tải khi cuộn tới,
    // nên cuộn tới thẻ trước (từ khi có ~18 bài, thẻ cuối nằm ngoài vùng trình duyệt tải sẵn).
    await c.scrollIntoViewIfNeeded();
    await expect.poll(() => c.locator('img').evaluate(i => i.complete && i.naturalWidth)).toBeGreaterThan(0);
  }
  // Bấm vào thẻ đầu tiên mở đúng bài
  await cards.first().click();
  await expect(page).toHaveURL(new RegExp(`/articles/${newestFirst[0].slug}$`));
  await expect(page.locator('h1')).toHaveText(`${cap(newestFirst[0].word)} là gì?`);
});

for (const x of INDEX) {
  test.describe(`bài ${x.slug}`, () => {
    const a = json(`articles/${x.slug}/article.json`);
    const url = `${SITE}/articles/${x.slug}`;
    const P = `/articles/${x.slug}`;

    test('trang mở được: từ, nghĩa tiếng Việt, ví dụ, video', async ({ page }) => {
      const res = await page.goto(P);
      expect(res.status()).toBe(200);
      await expect(page).toHaveTitle(new RegExp(`^${cap(a.word)} là gì\\?`));
      await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', url);
      await expect(page.locator('h1')).toHaveText(`${cap(a.word)} là gì?`);
      const word = page.locator('.lesson .word');
      await expect(word.locator('b[lang=en]')).toHaveText(a.word);
      await expect(word.locator('.vi')).toHaveText(a.vi);
      await expect(word.locator('.pic')).toHaveText(a.pic);
      await expect(word.locator('.ex')).toContainText(a.desc);
      await expect(page.locator('.crumb a[href="/articles"]')).toBeVisible();
      if (a.video) {
        const v = page.locator('video');
        await expect(v).toBeVisible();
        // Video (stub VP9 1 khung hình) đọc được metadata: route dino-media.tway.dev hoạt động
        await expect.poll(() => v.evaluate(e => e.error ? 'error ' + e.error.code : e.readyState)).toBeGreaterThanOrEqual(1);
      }
    });

    test('câu đố: chọn sai báo thử lại, chọn đúng báo đúng', async ({ page }) => {
      await page.goto(P);
      const opts = page.locator('#opts button');
      await expect(opts).toHaveCount(a.quiz.length);
      await expect(opts).toHaveText(a.quiz);
      const fb = page.locator('#fb');
      await expect(fb).toContainText('Bé tự chọn nhé');
      const wrongIdx = a.quiz.findIndex(q => q !== a.pic);
      await opts.nth(wrongIdx).click();
      await expect(opts.nth(wrongIdx)).toHaveClass(/\bno\b/);
      await expect(fb).toHaveText('Chưa đúng, bé thử lại nhé!');
      const right = opts.nth(a.quiz.indexOf(a.pic));
      await expect(right).toHaveAttribute('data-ok', '1');
      await right.click();
      await expect(right).toHaveClass(/\bok\b/);
      await expect(fb).toHaveText('Giỏi quá! Đúng rồi 🎉');
    });

    test('nút chia sẻ: Facebook, Zalo, TikTok, chép link dùng đúng URL canonical', async ({ page, context, baseURL }) => {
      await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: baseURL });
      await page.goto(P);
      const readClip = () => page.evaluate(() => navigator.clipboard.readText());
      const clear = () => page.evaluate(() => navigator.clipboard.writeText(''));
      const bars = page.locator('.share');
      expect(await bars.count()).toBeGreaterThanOrEqual(1);
      for (const b of await bars.all()) await expect(b).toHaveAttribute('data-url', url);

      // Facebook: liên kết sharer với canonical
      const fbs = page.locator('.share a.fb');
      expect(await fbs.count()).toBeGreaterThanOrEqual(1);
      for (const f of await fbs.all()) {
        const href = await f.getAttribute('href');
        const u = new URL(href);
        expect(u.origin + u.pathname).toBe('https://www.facebook.com/sharer/sharer.php');
        expect(u.searchParams.get('u')).toBe(url);
        await expect(f).toHaveAttribute('target', '_blank');
        await expect(f).toHaveAttribute('rel', /noopener/);
      }

      // Chép link: mọi nút chép đều chép canonical và báo đã chép
      for (const b of await page.locator('.share button[data-copy]').all()) {
        await clear();
        await b.click();
        await expect.poll(readClip).toBe(url);
        await expect(b.locator('xpath=ancestor::div[contains(@class,"share")]/following-sibling::div[1]')).toHaveText('Đã chép link bài học ✓');
      }

      // Zalo (máy tính, không có Web Share): chép link rồi mở chat.zalo.me (window.open được ghi lại, không mở thật)
      await page.evaluate(() => {
        try { Object.defineProperty(navigator, 'share', { value: undefined, configurable: true }); } catch (e) {}
        window.__opened = []; window.open = (...a) => { window.__opened.push(a); return null; };
      });
      await clear();
      await page.locator('.share button[data-zalo]').first().click();
      await expect.poll(() => page.evaluate(() => window.__opened.map(a => a[0]))).toEqual(['https://chat.zalo.me/']);
      await expect.poll(readClip).toBe(url);

      // Zalo (điện thoại, có Web Share): gửi canonical qua navigator.share
      await page.evaluate(() => { window.__shared = []; Object.defineProperty(navigator, 'share', { value: async d => { window.__shared.push(d); }, configurable: true }); });
      await page.locator('.share button[data-zalo]').first().click();
      await expect.poll(() => page.evaluate(() => window.__shared.map(d => d.url))).toEqual([url]);

      // TikTok: tải video bài học qua /media (rewrite sang R2) và chép link để dán vào mô tả
      const tt = page.locator('.share button[data-tiktok]');
      if (!a.video) { await expect(tt).toHaveCount(0); return; }
      const vf = `${x.slug}${+a.vv > 1 ? `-v${+a.vv}` : ''}.mp4`;   // vv = phiên bản video (quay lại)
      await expect(tt).toHaveAttribute('data-tiktok', `/media/articles/${x.slug}/${vf}`);
      await page.evaluate(() => { Object.defineProperty(navigator, 'canShare', { value: undefined, configurable: true }); });
      await clear();
      const dl = page.waitForEvent('download');
      await tt.click();
      const d = await dl;
      expect(d.suggestedFilename()).toBe(vf);
      await expect.poll(readClip).toBe(url);
      await expect(page.locator('.shareNote').first()).toContainText('Đã tải video về máy');
      await expect(tt).toBeEnabled();
    });

    test('nút "Nghe Mầm đọc" phát tiếng, không lỗi', async ({ page }) => {
      test.skip(!a.audio, 'bài không có tiếng đọc');
      await page.goto(P);
      await page.evaluate(() => { const au = document.getElementById('au'); window.__played = 0; au.addEventListener('playing', () => window.__played++); });
      const btn = page.getByRole('button', { name: 'Nghe Mầm đọc' });
      await expect(btn).toBeVisible();
      await expect(page.locator('#au')).toHaveAttribute('src', `https://dino-media.tway.dev/articles/${x.slug}/${x.slug}.mp3`);
      await btn.click();
      await expect.poll(() => page.evaluate(() => window.__played)).toBeGreaterThanOrEqual(1);
      await expect.poll(() => page.evaluate(() => { const e = document.getElementById('au').error; return e ? e.code : 0; })).toBe(0);
      // Bấm lần hai (đang phát hoặc đã hết) vẫn phát lại từ đầu
      await btn.click();
      await expect.poll(() => page.evaluate(() => window.__played)).toBeGreaterThanOrEqual(2);
    });

    test('nút "Nghe Mầm đọc" không ném lỗi khi tiếng đọc không tải được (R2 lỗi, mất mạng)', async ({ page, context }) => {
      test.skip(!a.audio, 'bài không có tiếng đọc');
      // Đúng: lỗi tải tiếng được bắt (vd a.play().catch(...)), không thành lỗi JS chưa xử lý (bị gửi lên /log, Sentry).
      await context.route(/^https:\/\/dino-media\.tway\.dev\/.*\.mp3$/, r => r.fulfill({ status: 404, body: 'not found' }));
      await page.goto(P);
      await page.getByRole('button', { name: 'Nghe Mầm đọc' }).click();
      await expect.poll(() => page.evaluate(() => { const e = document.getElementById('au').error; return e ? e.code : 0; })).toBeGreaterThan(0);
      await page.waitForTimeout(300);
      expect(page._e2eErrors, 'lỗi JS khi bấm Nghe Mầm đọc mà tiếng không tải được').toEqual([]);
    });
  });
}

for (const r of REDIRECTS) {
  test(`đường dẫn cũ ${r.source} chuyển vĩnh viễn tới ${r.destination}`, async ({ page }) => {
    const raw = await page.request.get(r.source, { maxRedirects: 0 });
    expect(raw.status()).toBe(308);
    expect(raw.headers()['location']).toBe(r.destination);
    const res = await page.goto(r.source);
    expect(res.status()).toBe(200);
    await expect(page).toHaveURL(new RegExp(`${r.destination}$`));
    await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', SITE + r.destination);
    await expect(page.locator('h1')).toBeVisible();
  });
}

test('trang chủ: menu "Bài học mỗi ngày" mở /articles', async ({ page }) => {
  await page.goto('/');
  // Màn rộng: link nằm thẳng trên header. Màn hẹp hơn 1040px (test chạy 800px): mở nút menu rồi bấm
  await expect(page.locator('header.nav .artl', { hasText: 'Bài học mỗi ngày' })).toHaveAttribute('href', '/articles');
  const mnu = page.locator('header.nav .mnu');
  await expect(mnu).toBeVisible();
  await mnu.click();
  await expect(mnu).toHaveAttribute('aria-expanded', 'true');
  const link = page.locator('#mnav a', { hasText: 'Bài học mỗi ngày' });
  await expect(link).toHaveAttribute('href', '/articles');
  await link.click();
  await expect(page).toHaveURL(/\/articles$/);
  await expect(page.locator('h1')).toContainText('Bài học tiếng Anh mỗi ngày');
  await expect(page.locator('a.ch')).toHaveCount(INDEX.length);
});
