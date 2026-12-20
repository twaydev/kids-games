// Chương 9 (Đảo Bay trên mây) chạy từ file chương dino/ch/ch9.js: tới bến khinh khí cầu, chọn câu kế hoạch đúng thì bay
// tới đảo nhỏ còn mảnh sao, lấy mảnh sao bằng câu đúng (+20 sao, cờ nằm trong khóa `fl` của bản lưu như bản cũ),
// "chơi tiếp" thì mảnh sao đã lấy không còn, rồi bay về đảo chính.
import { test, expect } from './fixtures.mjs';
import { quickStartLocal, openGame, startLocal, panel, solve } from './helpers.mjs';

// Game tự lưu mỗi 10 giây thời gian chơi: máy CI vẽ chậm thì lâu hơn nhiều, nên chờ tới 90 giây.
const save = page => page.evaluate(() => JSON.parse(localStorage.getItem((k=>k+':'+(p=>k.startsWith('dinoSave:duo')?p[0].code+'+'+p[1].code:p[0].code)(JSON.parse(localStorage.getItem('dinoPl'))))('dinoSave:solo:c9')) || '{}'));
const goTo = (page, x, z) => page.evaluate(([x, z]) => { const g = window.__v2play.P[0].d.g.position; g.set(x, g.y, z); }, [x, z]);
const pos = page => page.evaluate(() => { const g = window.__v2play.P[0].d.g.position; return { x: g.x, z: g.z }; });

async function act(page, label) {
  await expect(page.locator('#actHint')).toContainText(label, { timeout: 30_000 });
  await page.keyboard.press('KeyF');
}
// Câu kế hoạch (mức Starters mặc định): đáp án đúng là "I want to go to the ... island."
async function flyRight(page, isl) {
  const pn = panel(page);
  await expect(pn).toBeVisible();
  await expect(pn.locator('.qtext')).toContainText('khinh khí cầu cất cánh');
  // Lời dẫn viết tiếng Việt: giọng đọc tiếng Anh đọc bản "Choose the correct sentence.", không đọc chữ tiếng Việt (20/12/2026)
  await expect.poll(() => page.evaluate(() => window.__said.slice(-3))).toContain('Choose the correct sentence.');
  expect(await page.evaluate(() => window.__said.filter(t => /[ăâđêôơư]/i.test(t)))).toEqual([]);
  const ans = 'I want to go to the ' + isl + ' island.';
  const idx = await pn.evaluate((el, ans) => [...el.querySelectorAll('.opts button')].findIndex(b => b.lastChild.textContent.trim() === ans), ans);
  expect(idx).toBeGreaterThanOrEqual(0);
  await pn.locator('.opts button').nth(idx).click();
  await expect(pn).toBeHidden({ timeout: 15_000 });
}

test('chương 9 từ file chương: bay khinh khí cầu, lấy mảnh sao, chơi tiếp, bay về', async ({ page }) => {
  test.setTimeout(420_000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await quickStartLocal(page, 9, 1);
  expect(await page.evaluate(() => window.__v2play.LMK.dock)).toMatchObject({ x: 9, z: -14 });

  // Đảo nhỏ giãn theo cỡ đảo chính (đảo x5): đọc tọa độ moon island từ game
  const I = await page.evaluate(() => window.__v2play.CHM.isl[1]);
  expect(I.n).toBe('moon island');
  // Bến đảo chính ở (9, -14): bay tới đảo nhỏ đầu tiên còn mảnh sao (moon island)
  await goTo(page, 9, -11);
  await act(page, 'Bay khinh khí cầu');
  await flyRight(page, 'moon');
  await expect(page.locator('body')).toContainText('bay tới moon island');
  const a = await pos(page);
  expect(Math.hypot(a.x - I.x, a.z - I.z)).toBeLessThan(13);

  // Lấy mảnh sao ở giữa đảo: câu từ vựng/đọc, sai thì thử lại
  const stars = await page.evaluate(() => window.__v2play.P[0].stars);
  let got = false;
  for (let t = 0; t < 8 && !got; t++) {
    await goTo(page, I.x, I.z);
    await act(page, 'Lấy mảnh sao');
    const pn = panel(page);
    await expect(pn).toBeVisible();
    const s = await solve(page);
    if (s.idx >= 0) { await pn.locator('.opts button').nth(s.idx).click(); got = true; }
    else {
      await page.keyboard.press('Digit1');
      await expect(pn.locator('.fb')).toHaveClass(/\b(ok|no)\b/);
      await pn.locator('.next:visible').click({ timeout: 2000 }).catch(() => {}); // bảng có thể đã tự đóng: không bấm F (F lúc bảng đã đóng sẽ mở việc mới)
    }
    await expect(pn).toBeHidden({ timeout: 30_000 });
    if (!got && await page.locator('body').textContent().then(t => t.includes('lấy được mảnh sao'))) got = true;
  }
  expect(got).toBe(true);
  await expect(page.locator('body')).toContainText('lấy được mảnh sao');
  expect(await page.evaluate(() => window.__v2play.P[0].stars)).toBeGreaterThanOrEqual(stars + 20);
  await expect.poll(async () => (await save(page)).fl, { timeout: 90_000 }).toEqual([1, 0, 0, 0]);
  expect((await save(page)).sh).toBe(1);

  // Chơi tiếp: mảnh sao ở moon island đã lấy, đứng giữa đảo không còn nút Lấy mảnh sao
  await openGame(page, '?ch=9');
  await startLocal(page, { resume: true });
  await goTo(page, I.x, I.z);
  await page.waitForTimeout(1500);
  await expect(page.locator('#actHint')).not.toContainText('Lấy mảnh sao');

  // Bến của moon island ở (I.x - 8, I.z - 3): bay về đảo chính
  await goTo(page, I.x - 8, I.z - .5);
  await act(page, 'Bay khinh khí cầu');
  await flyRight(page, 'big');
  await expect(page.locator('body')).toContainText('bay về đảo chính');
  const b = await pos(page);
  expect(Math.hypot(b.x - 9, b.z + 14)).toBeLessThan(6);
  expect(errors).toEqual([]);
});
