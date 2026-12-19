// Chương 17 (Đêm nhạc Khủng long) chạy từ file chương dino/ch/ch17.js: thẻ đọc lời nhạc trưởng, bé tìm nhạc công bằng tai
// (tới gần thì thẻ báo nghe thấy), gặp nhầm bạn thì được nhắc, đúng bạn và trả lời đúng thì +20 sao, bạn lên sân khấu, 1/5.
import { test, expect } from './fixtures.mjs';
import { quickStartLocal, panel, solve } from './helpers.mjs';

const save = page => page.evaluate(() => JSON.parse(localStorage.getItem((k=>k+':'+(p=>k.startsWith('dinoSave:duo')?p[0].code+'+'+p[1].code:p[0].code)(JSON.parse(localStorage.getItem('dinoPl'))))('dinoSave:solo:c17')) || '{}'));
const dbg = page => page.evaluate(() => window.__v2play.CHM.dbg());
// tới gần nhạc công, mỗi lần một phía (rương báu rơi ngẫu nhiên có thể nằm sát một phía và giành nút F)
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

test('chương 17 từ file chương: lắng nghe tìm nhạc công, mời lên sân khấu', async ({ page }) => {
  test.setTimeout(360_000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await quickStartLocal(page, 17, 1);
  await expect(page.locator('#tmT')).toHaveText('Đêm nhạc Khủng long');
  await expect(page.locator('#tmN')).toHaveText('0/5 nhạc công lên sân khấu');
  await expect(page.locator('#tmL')).toContainText('Find the dinosaur with the guitar.');
  const d0 = await dbg(page);
  expect(d0).toMatchObject({ t: 1 });
  // bốn bạn ở vành đất mới (xa hơn bán kính đảo cũ 80)
  expect(d0.A.filter(a => Math.hypot(a.x, a.z) > 85)).toHaveLength(4);

  // Gặp nhầm bạn (trống): được nhắc, không có câu hỏi
  const D = d0.A[0];
  await press(page, 'Mời lên sân khấu', () => around(page, D));
  await expect(page.locator('body')).toContainText('Nhạc trưởng đang cần bạn khác');

  // Tới gần bạn chơi guitar: thẻ báo rất gần; câu Starters "I can play the ___." → guitar
  const B = d0.A[1], stars = await page.evaluate(() => window.__v2play.P[0].stars);
  await around(page, B);
  await expect.poll(async () => (await dbg(page)).near).toBe('n');
  await expect(page.locator('#tmL')).toContainText('Rất gần rồi');
  for (let i = 0; i < 6 && (await dbg(page)).t === 1; i++) await press(page, 'Mời lên sân khấu', () => around(page, B), 'guitar');
  await expect(page.locator('body')).toContainText('Bạn chơi 🎸 guitar lên sân khấu! 1/5');
  expect(await page.evaluate(() => window.__v2play.P[0].stars)).toBeGreaterThanOrEqual(stars + 20);
  await expect(page.locator('#tmN')).toHaveText('1/5 nhạc công lên sân khấu');
  expect(await dbg(page)).toMatchObject({ t: 0 });
  await expect(page.locator('#tmL')).toContainText('Find the dinosaur with the drums.');
  // bạn guitar đi lên sân khấu
  await expect.poll(async () => { const d = await dbg(page), a = d.A[1]; return Math.hypot(a.x - d.ST.x, a.z - d.ST.z) < 8; }, { timeout: 15_000 }).toBe(true);
  await expect.poll(async () => (await save(page)).sh, { timeout: 90_000 }).toBe(1);
  expect(errors).toEqual([]);
});
