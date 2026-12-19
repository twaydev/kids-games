// Nền cho chương mới: code riêng của chương (dino/ch/chN.js, đăng ký bằng DinoCh) và danh sách chương dino/chapters.js.
// Test giả một file chương bằng addInitScript (đăng ký trước khi game.js chạy) để kiểm tra mọi móc mà game.js gọi,
// và giả thêm một chương sau chương cuối vào chapters.js để kiểm tra bản đồ dài thêm + bé đã xong chương cuối được mở chương mới.
import { test, expect } from './fixtures.mjs';
import { quickStartLocal, openGame, MAXCH } from './helpers.mjs';

test('móc của file chương: intro, build, tick, evt, cand/act, world, snap lưu vào bản lưu', async ({ page }) => {
  await page.addInitScript(() => {
    window.__ch = { build: 0, tick: 0, evt: 0, act: 0, world: 0, applied: null, toasts: [] };
    // Thông báo chỉ hiện 2,6 giây rồi có thể bị thông báo khác đè: ghi lại mọi chữ từng hiện ở #toast0.
    document.addEventListener('DOMContentLoaded', () => {
      const t = document.getElementById('toast0');
      if (t) new MutationObserver(() => window.__ch.toasts.push(t.textContent)).observe(t, { childList: true, characterData: true, subtree: true });
    });
    window.DCH = {
      2: G => ({
        intro: 'Móc giới thiệu của chương thử.',
        build() { window.__ch.build++; if (!G.scene || !G.THREE || typeof G.hAt !== 'function') throw new Error('G thiếu'); },
        tick() { window.__ch.tick++; if (window.__ch.tick === 2) window.__ch.missing = Object.keys(G).filter(k => { try { return G[k] === undefined; } catch (e) { return true; } }); },
        evt() { window.__ch.evt++; },
        cand(p, q) { return { type: 'chtest', pos: q, lbl: 'Thử móc' }; },
        act(p, c) { if (c.type !== 'chtest') return; window.__ch.act++; G.world('chtest', 3, p.i); return true; },
        world(k, i) { if (k !== 'chtest') return; window.__ch.world = i; return true; },
        snap() { return { thu: window.__ch.world }; },
        apply(cx) { window.__ch.applied = cx; },
      }),
    };
  });
  // Chương 2 có file chương thật (dino/ch/ch2.js): chặn nó để chỉ còn file chương giả ở trên.
  await page.route('**/dino/ch/ch2.js', r => r.fulfill({ body: '', contentType: 'text/javascript' }));
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await quickStartLocal(page, 2, 1);
  await expect.poll(() => page.evaluate(() => window.__ch.tick)).toBeGreaterThan(3);
  expect(await page.evaluate(() => window.__ch.build)).toBe(1);
  // Mọi cổng trong G đều trỏ tới thứ có thật trong game.js
  expect(await page.evaluate(() => window.__ch.missing)).toEqual([]);
  expect(await page.evaluate(() => window.__ch.evt)).toBeGreaterThan(0);
  await expect(page.locator('#actHint')).toContainText('Thử móc');
  await page.keyboard.press('KeyF');
  await expect.poll(() => page.evaluate(() => window.__ch.act)).toBe(1);
  expect(await page.evaluate(() => window.__ch.world)).toBe(3);
  await expect.poll(() => page.evaluate(() => window.__ch.toasts.join('\n')), { timeout: 15_000 }).toContain('Móc giới thiệu của chương thử.');
  // Bản lưu "chơi tiếp" mang trạng thái riêng của chương (khóa cx), và mở lại thì apply() nhận lại đúng nó.
  await expect.poll(async () => page.evaluate(() => JSON.parse(localStorage.getItem((k=>k+':'+(p=>k.startsWith('dinoSave:duo')?p[0].code+'+'+p[1].code:p[0].code)(JSON.parse(localStorage.getItem('dinoPl'))))('dinoSave:solo:c2')) || '{}').cx), { timeout: 30_000 }).toEqual({ thu: 3 });
  expect(errors).toEqual([]);
});

test('chương có mod mà không tải được file chương thì báo lỗi rõ ràng', async ({ page }) => {
  // Chương 5 có mod: 1 (code ở dino/ch/ch5.js): giả mất file đó.
  await page.route('**/dino/ch/ch5.js', r => r.fulfill({ status: 404, body: '' }));
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto('/dino/?ch=5');
  await expect.poll(() => errors.join('\n')).toMatch(/Chưa tải được code của chương 5/);
  await page.close(); // lỗi này là cố ý: bỏ qua bước kiểm tra trang sạch lỗi của fixture
});

// Chương thử nối sau chương cuối hiện có (MAXCH + 1), để test vẫn đúng khi thêm chương thật.
const N = MAXCH + 1;
const addCh = page => page.route('**/dino/chapters.js', async r => {
  const body = (await (await r.fetch()).text()).replace(/(\n  \};\n  W\.DINO_CHAPTERS)/,
    `,\n    ${N}: { n: 'Chương Thử', end: 'Xong!', badge: 'Thử', info: { c: '#123456', how: ['Thử'], sk: 'Thử', rw: 'Thử' } }$1`);
  await r.fulfill({ body, contentType: 'text/javascript' });
});

test('thêm chương mới: bản đồ dài thêm một chặng, bé đã xong chương cuối được mở chương mới', async ({ page }) => {
  await addCh(page);
  await page.goto('/dino/manifest.webmanifest');
  // Bé đã xong chương cuối từ trước khi có chương mới: đã mở tới MAXCH, có đủ huy hiệu và game đã ghi dinoUnlEnd.
  await page.evaluate(n => { localStorage.setItem('dinoUnl', String(n)); localStorage.setItem('dinoUnlEnd', String(n)); localStorage.setItem('dinoBadges:TEST01', JSON.stringify(Array.from({ length: n }, (_, i) => i + 1))); }, MAXCH);
  await openGame(page);
  await page.click('#goMap');
  await expect(page.locator('#scrMap')).toBeVisible();
  await expect(page.locator('#mapSvg g.mnode')).toHaveCount(N);
  await expect(page.locator('#mapSvg g.mnode').nth(N - 1)).toHaveAttribute('aria-label', `Chương ${N}: Chương Thử`);
  await expect(page.locator('#mapSvg g.mnode').nth(N - 1)).not.toHaveClass(/lock/);
  // Chặng mới nằm phía trên chặng cuối cũ (bản đồ cao thêm, không chồng lên nhau).
  const ys = await page.evaluate(() => [...document.querySelectorAll('#mapSvg g.mnode')].map(g => g.getBoundingClientRect().top));
  expect(ys[N - 1]).toBeLessThan(ys[N - 2] - 50);
});

test('bé mới: thêm chương mới thì chương mới vẫn khóa', async ({ page }) => {
  await addCh(page);
  await openGame(page);
  await page.click('#goMap');
  await expect(page.locator('#mapSvg g.mnode')).toHaveCount(N);
  await expect(page.locator('#mapSvg g.mnode').nth(N - 1)).toHaveClass(/lock/);
});

test('bé đã xong chương 10 trước khi có dinoUnlEnd: chương 11 tự mở', async ({ page }) => {
  await page.goto('/dino/manifest.webmanifest');
  await page.evaluate(() => { localStorage.setItem('dinoUnl', '10'); localStorage.setItem('dinoBadges:TEST01', JSON.stringify([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])); });
  await openGame(page);
  await page.click('#goMap');
  await expect(page.locator('#mapSvg g.mnode').nth(10)).not.toHaveClass(/lock/);
  await expect(page.locator('#mapSvg g.mnode').nth(11)).toHaveClass(/lock/);
});
