// Chương 13 (Đại hội Thể thao) chạy từ file chương dino/ch/ch13.js: sân vận động ở vành đất mới phía đông đảo rộng,
// vào vạch xuất phát thì đếm ngược rồi đua; mỗi cổng hỏi 1 câu (đúng thì tăng tốc), đồng hồ đua dừng lúc đang trả lời;
// về đích trong top 3 thì +20 sao và 1/3 (bản lưu `sh`), về sau top 3 thì chỉ +5 sao.
import { test, expect } from './fixtures.mjs';
import { quickStartLocal, panel, solve } from './helpers.mjs';

const save = page => page.evaluate(() => JSON.parse(localStorage.getItem((k=>k+':'+(p=>k.startsWith('dinoSave:duo')?p[0].code+'+'+p[1].code:p[0].code)(JSON.parse(localStorage.getItem('dinoPl'))))('dinoSave:solo:c13')) || '{}'));
const dbg = page => page.evaluate(() => window.__v2play.CHM.dbg());
const goTo = (page, q) => page.evaluate(q => { const g = window.__v2play.P[0].d.g.position; g.set(q.x, g.y, q.z); }, q);

async function answer(page) {
  const pn = panel(page);
  await expect(pn).toBeVisible();
  const s = await solve(page);
  await page.keyboard.press('Digit' + (s.idx >= 0 ? s.idx + 1 : 1));
  await expect(pn.locator('.fb')).toHaveClass(/\b(ok|no)\b/);
  await pn.locator('.next:visible').click({ timeout: 2000 }).catch(() => {}); // bảng có thể đã tự đóng: không bấm F (F lúc bảng đã đóng sẽ mở việc mới)
  await expect(pn).toBeHidden({ timeout: 30_000 });
}

test('chương 13 từ file chương: sân ở vành xa, đua qua 5 cổng câu hỏi, về top 3', async ({ page }) => {
  test.setTimeout(360_000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await quickStartLocal(page, 13, 1);
  expect(Object.keys(await page.evaluate(() => window.__v2play.LMK))).toEqual(['stadium']);
  await expect(page.locator('#tmT')).toHaveText('Đại hội Thể thao');
  await expect(page.locator('#tmN')).toHaveText('0/3 lần về top 3');
  const d0 = await dbg(page);
  // đường chạy nằm ngoài bán kính đảo cũ (80), dài cỡ 300 m, 5 cổng
  expect(Math.hypot(d0.start.x, d0.start.z)).toBeGreaterThan(80);
  expect(d0.L).toBeGreaterThan(250);
  expect(d0.gates).toHaveLength(5);

  // Vào vạch xuất phát (con mồi chạy ngang có thể chen vào: trả lời rồi bấm lại)
  for (let i = 0; i < 6 && !(await dbg(page)).R[0]?.st; i++) {
    await goTo(page, { x: d0.start.x - 3, z: d0.start.z });
    const ok = await expect(page.locator('#actHint')).toContainText('Vào vạch xuất phát', { timeout: 10_000 }).then(() => true, () => false);
    if (!ok) continue;
    await page.keyboard.press('KeyF'); await page.waitForTimeout(400);
    if (await panel(page).isVisible()) await answer(page);
  }
  // Đếm ngược 3 giây là giờ trong game: dt mỗi khung bị chặn ở 0,05 s, nên máy CI bận (vài khung/giây) đếm tới 30–60 giây
  // thật; con mồi chạy ngang lúc đếm thì bảng câu hỏi mở và game dừng: trả lời rồi chờ tiếp.
  await expect.poll(async () => {
    if (await panel(page).isVisible()) await answer(page);
    return (await dbg(page)).R[0].st;
  }, { timeout: 120_000 }).toBe(2);

  // Qua từng cổng: tới cổng là hỏi một câu, trả lời xong mới sang cổng sau
  for (let k = 0; k < 5; k++) {
    await expect.poll(async () => { await goTo(page, d0.gates[k]); return (await dbg(page)).R[0].next; }, { timeout: 30_000 }).toBe(k + 1);
    const t0 = (await dbg(page)).R[0].t;
    await page.waitForTimeout(1500);
    expect((await dbg(page)).R[0].t).toBe(t0);                 // đang trả lời: đồng hồ đua dừng
    await answer(page);
  }
  await expect(page.locator('#tmL')).toContainText('chạy về đích');
  const stars = await page.evaluate(() => window.__v2play.P[0].stars);
  await goTo(page, d0.start);
  await expect(page.locator('body')).toContainText('về top 3! 1/3');
  expect(await page.evaluate(() => window.__v2play.P[0].stars)).toBeGreaterThanOrEqual(stars + 20);
  await expect(page.locator('#tmN')).toHaveText('1/3 lần về top 3');
  expect((await dbg(page)).R[0].st).toBe(0);
  await expect.poll(async () => (await save(page)).sh, { timeout: 90_000 }).toBe(1);
  expect(errors).toEqual([]);
});
