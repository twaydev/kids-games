// Chương 19 (Rừng Đêm Kể chuyện) chạy từ file chương dino/ch/ch19.js: thẻ nói tìm trang mấy, chỉ lồng đèn đang sáng mới
// có nút đọc; đọc trang và trả lời đúng câu đọc hiểu thì +20 sao, 1/6, thẻ hiện lại trang vừa tìm.
import { test, expect } from './fixtures.mjs';
import { quickStartLocal, panel, solve } from './helpers.mjs';

const save = page => page.evaluate(() => JSON.parse(localStorage.getItem((k=>k+':'+(p=>k.startsWith('dinoSave:duo')?p[0].code+'+'+p[1].code:p[0].code)(JSON.parse(localStorage.getItem('dinoPl'))))('dinoSave:solo:c19')) || '{}'));
const dbg = page => page.evaluate(() => window.__v2play.CHM.dbg());
// tới gần lồng đèn, mỗi lần một phía (rương báu rơi ngẫu nhiên có thể nằm sát một phía và giành nút F)
let turn = 0;
const around = (page, a) => { const t = turn++ * 1.9; return goTo(page, a.x + Math.cos(t) * 2.6, a.z + Math.sin(t) * 2.6); };
const goTo = (page, x, z) => page.evaluate(([x, z]) => { const g = window.__v2play.P[0].d.g.position; g.set(x, g.y, z); }, [x, z]);

// Trả lời câu đang mở: câu của chương thì chọn `want`, câu chen ngang (con mồi chạy qua) thì giải bằng solve().
async function answer(page, want) {
  const pn = panel(page);
  await expect(pn).toBeVisible();
  const opts = await pn.locator('.opts button').evaluateAll(bs => bs.map(b => b.lastChild.textContent.trim()));
  let k = want ? opts.indexOf(want) : -1;
  if (k < 0) { const s = await solve(page); k = s.idx >= 0 ? s.idx : 0; }
  await page.keyboard.press('Digit' + (k + 1));
  await expect(pn.locator('.fb')).toHaveClass(/\b(ok|no)\b/);
  await pn.locator('.next:visible').click({ timeout: 2000 }).catch(() => {}); // bảng có thể đã tự đóng: không bấm F (F lúc bảng đã đóng sẽ mở việc mới)
  await expect(pn).toBeHidden({ timeout: 30_000 });
  return k === opts.indexOf(want);
}
async function press(page, label, near, want) {
  for (let i = 0; i < 8; i++) {
    await near();
    const ok = await expect(page.locator('#actHint')).toContainText(label, { timeout: 10_000 }).then(() => true, () => false);
    if (!ok) continue;
    await near();
    await page.keyboard.press('KeyF');
    await page.waitForTimeout(400);
    if (await panel(page).isVisible()) { if (await answer(page, want)) return true; continue; }
    return !want;
  }
  throw new Error('không thấy nút ' + label);
}

test('chương 19 từ file chương: theo đom đóm tìm trang truyện, đọc hiểu', async ({ page }) => {
  test.setTimeout(360_000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await quickStartLocal(page, 19, 1);
  await expect(page.locator('#tmT')).toHaveText('Rừng Đêm Kể chuyện');
  await expect(page.locator('#tmN')).toHaveText('0/6 trang truyện');
  await expect(page.locator('#tmL')).toContainText('Tìm trang 1');
  const d0 = await dbg(page);
  expect(d0).toMatchObject({ t: 0 });
  // ba trang cuối ở vành đất mới (xa hơn bán kính đảo cũ 80)
  expect(d0.A.slice(5).every(a => Math.hypot(a.x, a.z) > 85)).toBe(true);

  // Lồng đèn chưa sáng (trang 2): không có nút đọc
  await goTo(page, d0.A[1].x + 2, d0.A[1].z + 2);
  await page.waitForTimeout(800);
  await expect(page.locator('#actHint')).not.toContainText('Đọc trang');

  // Trang 1: câu Starters "What fell out of the sky?" → a star
  const A = d0.A[0], stars = await page.evaluate(() => window.__v2play.P[0].stars);
  for (let i = 0; i < 6 && (await dbg(page)).t === 0; i++) await press(page, 'Đọc trang 1', () => around(page, A), 'a star');
  await expect(page.locator('body')).toContainText('Tìm được trang 1!');
  expect(await page.evaluate(() => window.__v2play.P[0].stars)).toBeGreaterThanOrEqual(stars + 20);
  await expect(page.locator('#tmN')).toHaveText('1/6 trang truyện');
  expect(await dbg(page)).toMatchObject({ t: 1 });
  await expect(page.locator('#tmL')).toContainText('Trang 1: One night, a little star fell out of the sky.');
  await expect.poll(async () => (await save(page)).sh, { timeout: 90_000 }).toBe(1);
  expect(errors).toEqual([]);
});
