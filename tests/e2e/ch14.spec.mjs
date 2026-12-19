// Chương 14 (Trường Khủng long) chạy từ file chương dino/ch/ch14.js: thẻ nói mang đồ gì tới phòng nào, đếm đồ ở kệ
// trước trường, mang nhầm phòng thì được nhắc, mang đúng phòng và trả lời câu nội quy thì +20 sao và 1/5 (bản lưu `sh`).
import { test, expect } from './fixtures.mjs';
import { quickStartLocal, panel, solve } from './helpers.mjs';

const save = page => page.evaluate(() => JSON.parse(localStorage.getItem((k=>k+':'+(p=>k.startsWith('dinoSave:duo')?p[0].code+'+'+p[1].code:p[0].code)(JSON.parse(localStorage.getItem('dinoPl'))))('dinoSave:solo:c14')) || '{}'));
const dbg = page => page.evaluate(() => window.__v2play.CHM.dbg());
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

test('chương 14 từ file chương: đếm đồ ở kệ, mang tới đúng phòng học', async ({ page }) => {
  test.setTimeout(360_000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await quickStartLocal(page, 14, 1);
  await expect(page.locator('#tmT')).toHaveText('Trường Khủng long');
  await expect(page.locator('#tmN')).toHaveText('0/5 việc thầy nhờ');
  await expect(page.locator('#tmL')).toContainText('Take the pencils to the art room.');
  const d0 = await dbg(page);
  expect(d0).toMatchObject({ K: 0, job: { w: 'pencils', r: 'art' } });
  // hai phòng ở vành đất mới (xa hơn bán kính đảo cũ 80)
  expect(Object.values(d0.POS).filter(r => Math.hypot(r.x, r.z) > 85)).toHaveLength(2);

  // Đếm đồ: Starters đếm hình bút chì trong đoạn văn (việc đầu có 3 cây)
  for (let i = 0; i < 6 && (await dbg(page)).K === 0; i++) await press(page, 'Đếm đồ', () => goTo(page, d0.SHELF.x, d0.SHELF.z - 2.5), 'three');
  expect((await dbg(page)).K).toBe(1);
  await expect(page.locator('#tmL')).toContainText('Đang mang');

  // Mang nhầm phòng (thư viện): được nhắc, không có câu hỏi
  const L = d0.POS.lib;
  await press(page, 'Mang vào library', () => goTo(page, L.x * .9, L.z * .9));
  await expect(page.locator('body')).toContainText('phải mang tới art room');
  expect((await dbg(page)).K).toBe(1);

  // Đúng phòng mĩ thuật: câu nội quy Starters "We draw and ___ pictures" → paint
  const A = d0.POS.art, stars = await page.evaluate(() => window.__v2play.P[0].stars);
  for (let i = 0; i < 6 && (await dbg(page)).K === 1; i++) await press(page, 'Mang vào art room', () => goTo(page, A.x * .88, A.z * .88), 'paint');
  await expect(page.locator('body')).toContainText('mang pencils tới art room! 1/5');
  expect(await page.evaluate(() => window.__v2play.P[0].stars)).toBeGreaterThanOrEqual(stars + 20);
  await expect(page.locator('#tmN')).toHaveText('1/5 việc thầy nhờ');
  expect(await dbg(page)).toMatchObject({ K: 0, job: { w: 'drums', r: 'music' } });
  await expect.poll(async () => (await save(page)).sh, { timeout: 90_000 }).toBe(1);
  expect(errors).toEqual([]);
});
