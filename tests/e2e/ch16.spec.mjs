// Chương 16 (Tiệc Sinh nhật Bà) chạy từ file chương dino/ch/ch16.js: thẻ đọc lời nhắn người nhà muốn quà gì, chọn quà
// bằng hình ở bàn quà, mang nhầm người thì được nhắc, đúng người và trả lời đúng thì +20 sao và 1/5 (bản lưu `sh`).
import { test, expect } from './fixtures.mjs';
import { quickStartLocal, panel, solve } from './helpers.mjs';

const save = page => page.evaluate(() => JSON.parse(localStorage.getItem((k=>k+':'+(p=>k.startsWith('dinoSave:duo')?p[0].code+'+'+p[1].code:p[0].code)(JSON.parse(localStorage.getItem('dinoPl'))))('dinoSave:solo:c16')) || '{}'));
const dbg = page => page.evaluate(() => window.__v2play.CHM.dbg());
// tới gần người nhà, mỗi lần một phía (rương báu rơi ngẫu nhiên có thể nằm sát một phía và giành nút F)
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

test('chương 16 từ file chương: chọn quà ở bàn quà, mang tới đúng người nhà', async ({ page }) => {
  test.setTimeout(360_000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await quickStartLocal(page, 16, 1);
  await expect(page.locator('#tmT')).toHaveText('Tiệc Sinh nhật Bà');
  await expect(page.locator('#tmN')).toHaveText('0/5 người đã tới tiệc');
  await expect(page.locator('#tmL')).toContainText('Your brother would like a kite.');
  const d0 = await dbg(page);
  expect(d0).toMatchObject({ K: 0, t: 2 });
  // bốn người ở vành đất mới (xa hơn bán kính đảo cũ 80)
  expect(d0.A.filter(a => Math.hypot(a.x, a.z) > 85)).toHaveLength(4);

  // Chọn quà: Starters nghe "Your brother would like a kite." rồi chọn hình con diều
  for (let i = 0; i < 6 && (await dbg(page)).K === 0; i++) await press(page, 'Chọn quà', () => goTo(page, d0.GIFT.x, d0.GIFT.z + 2.5), '🪁');
  expect((await dbg(page)).K).toBe(1);
  await expect(page.locator('#tmL')).toContainText('Your brother is in the ' + d0.A[2].dir + '.');

  // Mang nhầm người (mẹ): được nhắc, không có câu hỏi
  const M = d0.A[0];
  await press(page, 'Tặng quà', () => around(page, M));
  await expect(page.locator('body')).toContainText('Quà này dành cho your brother');
  expect((await dbg(page)).K).toBe(1);

  // Đúng người (anh trai): câu Starters "Here is your ___." → kite
  const B = d0.A[2], stars = await page.evaluate(() => window.__v2play.P[0].stars);
  for (let i = 0; i < 6 && (await dbg(page)).K === 1; i++) await press(page, 'Tặng quà', () => around(page, B), 'kite');
  await expect(page.locator('body')).toContainText('Your brother về dự tiệc! 1/5');
  expect(await page.evaluate(() => window.__v2play.P[0].stars)).toBeGreaterThanOrEqual(stars + 20);
  await expect(page.locator('#tmN')).toHaveText('1/5 người đã tới tiệc');
  expect(await dbg(page)).toMatchObject({ K: 0, t: 4 });
  await expect(page.locator('#tmL')).toContainText('Your aunt would like a book.');
  await expect.poll(async () => (await save(page)).sh, { timeout: 90_000 }).toBe(1);
  expect(errors).toEqual([]);
});
