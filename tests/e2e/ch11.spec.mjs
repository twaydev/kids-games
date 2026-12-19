// Chương 11 (Nông trại Bình minh) chạy từ file chương dino/ch/ch11.js: thẻ "Thú lạc" tả con cần tìm theo cấp,
// chọn nhầm con thì bị nhắc, chọn đúng con và trả lời đúng thì nó đi theo, dẫn vào chuồng thì +20 sao và 1/6
// (bản lưu `sh`), thẻ chuyển sang con tiếp theo.
import { test, expect } from './fixtures.mjs';
import { quickStartLocal, panel, solve } from './helpers.mjs';

const save = page => page.evaluate(() => JSON.parse(localStorage.getItem((k=>k+':'+(p=>k.startsWith('dinoSave:duo')?p[0].code+'+'+p[1].code:p[0].code)(JSON.parse(localStorage.getItem('dinoPl'))))('dinoSave:solo:c11')) || '{}'));
const dbg = page => page.evaluate(() => window.__v2play.CHM.dbg());
// Đặt khủng long cạnh con thú thứ i (thú có thể đang chạy/bơi nên gọi lại trước mỗi lần bấm)
const goTo = (page, i) => page.evaluate(i => {
  const H = window.__v2play, a = H.CHM.dbg().A[i], g = H.P[0].d.g.position; g.set(a.x + 1.2, g.y, a.z + .6);
}, i);

async function answer(page) {
  const pn = panel(page);
  await expect(pn).toBeVisible();
  const s = await solve(page);
  await page.keyboard.press('Digit' + (s.idx >= 0 ? s.idx + 1 : 1));
  await expect(pn.locator('.fb')).toHaveClass(/\b(ok|no)\b/);
  await pn.locator('.next:visible').click({ timeout: 2000 }).catch(() => {}); // bảng có thể đã tự đóng: không bấm F (F lúc bảng đã đóng sẽ mở việc mới)
  await expect(pn).toBeHidden({ timeout: 30_000 });
}
// Bấm F khi nút là `label` (con mồi chạy ngang có thể chen vào: trả lời câu đó rồi thử lại).
async function press(page, label, near) {
  for (let i = 0; i < 8; i++) {
    if (near) await near();
    const ok = await expect(page.locator('#actHint')).toContainText(label, { timeout: 10_000 }).then(() => true, () => false);
    if (!ok) continue;
    if (near) await near();
    await page.keyboard.press('KeyF');
    await page.waitForTimeout(400);
    const pn = panel(page);
    if (await pn.isVisible()) return pn;
    return null;
  }
  throw new Error('không thấy nút ' + label);
}

test('chương 11 từ file chương: tìm đúng con thú theo thẻ, dẫn về chuồng', async ({ page }) => {
  test.setTimeout(360_000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await quickStartLocal(page, 11, 1);
  const L = await page.evaluate(() => window.__v2play.LMK);
  expect(Object.keys(L)).toEqual(['barn', 'windmill', 'field', 'hay']);
  await expect(page.locator('#tmT')).toHaveText('Thú lạc của nông trại');
  await expect(page.locator('#tmN')).toHaveText('0/6 đã về chuồng');
  // Kid mặc định ở mức Starters: thẻ chỉ nói con gì đang làm gì
  await expect(page.locator('#tmL')).toContainText('The duck is swimming.');
  const d0 = await dbg(page);
  expect(d0.A).toHaveLength(10);
  expect(d0.A[d0.t]).toMatchObject({ k: 'duck', a: 'swim' });

  // Chọn nhầm con (con bò đang ăn): bị nhắc đọc lại thẻ, không có câu hỏi
  let pn = await press(page, 'Là con này!', () => goTo(page, 0));
  if (pn) { await answer(page); pn = await press(page, 'Là con này!', () => goTo(page, 0)); }
  await expect(page.locator('body')).toContainText('Chưa đúng con');
  expect((await dbg(page)).FA).toBe(-1);

  // Chọn đúng con vịt đang bơi: trả lời câu từ vựng tới khi đúng thì vịt đi theo
  for (let i = 0; i < 8 && (await dbg(page)).FA < 0; i++) {
    pn = await press(page, 'Là con này!', () => goTo(page, d0.t));
    if (pn) await answer(page);
  }
  expect((await dbg(page))).toMatchObject({ FA: d0.t, FP: 0 });
  await expect(page.locator('#tmL')).toContainText('đang dẫn thú về chuồng');

  // Dẫn về chuồng: đứng trước cổng chuồng, con vịt chạy theo tới gần
  await page.evaluate(() => { const g = window.__v2play.P[0].d.g.position; g.set(12, g.y, -7); });
  await expect.poll(async () => { const d = await dbg(page), a = d.A[d0.t]; return Math.hypot(a.x - 12, a.z + 7) < 5; }, { timeout: 60_000 }).toBe(true);
  const stars = await page.evaluate(() => window.__v2play.P[0].stars);
  pn = await press(page, 'Lùa vào chuồng');
  if (pn) { await answer(page); await press(page, 'Lùa vào chuồng'); }
  await expect(page.locator('body')).toContainText('đưa thú về chuồng! 1/6');
  expect(await page.evaluate(() => window.__v2play.P[0].stars)).toBeGreaterThanOrEqual(stars + 20);
  await expect(page.locator('#tmN')).toHaveText('1/6 đã về chuồng');
  // Con tiếp theo: bò đang ăn
  await expect(page.locator('#tmL')).toContainText('The cow is eating.');
  expect((await dbg(page))).toMatchObject({ FA: -1, FP: -1 });
  // con vịt vào ô đầu của chuồng (trong rào 12 x 9 quanh 12,-12)
  await expect.poll(async () => { const a = (await dbg(page)).A[d0.t]; return Math.abs(a.x - 12) < 6 && Math.abs(a.z + 12) < 4.5; }, { timeout: 30_000 }).toBe(true);
  // Game tự lưu mỗi 10 giây thời gian chơi: máy CI vẽ chậm thì lâu hơn nhiều, nên chờ tới 90 giây.
  await expect.poll(async () => (await save(page)).sh, { timeout: 90_000 }).toBe(1);
  expect(errors).toEqual([]);
});
