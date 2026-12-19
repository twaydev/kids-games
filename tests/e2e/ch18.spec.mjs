// Chương 18 (Sa mạc Nắng) chạy từ file chương dino/ch/ch18.js: thẻ đọc lời chỉ đường (hướng + dấu hiệu), đào nhầm chỗ
// chỉ có cát và tốn nước, đào đúng chỗ và trả lời đúng thì +20 sao, 1/5; bình nước vơi khi đi xa ốc đảo, về ốc đảo thì đầy lại.
import { test, expect } from './fixtures.mjs';
import { quickStartLocal, panel, solve } from './helpers.mjs';

const save = page => page.evaluate(() => JSON.parse(localStorage.getItem((k=>k+':'+(p=>k.startsWith('dinoSave:duo')?p[0].code+'+'+p[1].code:p[0].code)(JSON.parse(localStorage.getItem('dinoPl'))))('dinoSave:solo:c18')) || '{}'));
const dbg = page => page.evaluate(() => window.__v2play.CHM.dbg());
// tới gần dấu hiệu, mỗi lần một phía (rương báu rơi ngẫu nhiên có thể nằm sát một phía và giành nút F)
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

test('chương 18 từ file chương: theo lời chỉ đường đào mạch nước, bình nước vơi và đầy lại', async ({ page }) => {
  test.setTimeout(360_000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await quickStartLocal(page, 18, 1);
  await expect(page.locator('#tmT')).toHaveText('Sa mạc Nắng');
  await expect(page.locator('#tmN')).toHaveText('0/5 ốc đảo');
  await expect(page.locator('#tmL')).toContainText('Find the tall cactus in the west.');
  const d0 = await dbg(page);
  expect(d0).toMatchObject({ t: 1 });
  // bốn dấu hiệu ở vành đất mới (xa hơn bán kính đảo cũ 80), tất cả trên cạn
  expect(d0.S.filter(s => Math.hypot(s.x, s.z) > 85)).toHaveLength(4);
  for (const s of d0.S) expect(s.h).toBeGreaterThan(d0.WY);

  // Đào nhầm chỗ (tảng đá): chỉ có cát, mất 10 phần nước
  const R = d0.S[0];
  await press(page, 'Đào tìm nước', () => around(page, R));
  await expect(page.locator('body')).toContainText('Chỉ có cát thôi!');
  expect((await dbg(page)).WT[0]).toBeLessThan(92);

  // Đúng chỗ (xương rồng): câu Starters "It's a ___." → cactus
  const C = d0.S[1], stars = await page.evaluate(() => window.__v2play.P[0].stars);
  for (let i = 0; i < 6 && (await dbg(page)).t === 1; i++) await press(page, 'Đào tìm nước', () => around(page, C), 'cactus');
  await expect(page.locator('body')).toContainText('Tìm thấy mạch nước ở 🌵 cactus! 1/5');
  expect(await page.evaluate(() => window.__v2play.P[0].stars)).toBeGreaterThanOrEqual(stars + 20);
  await expect(page.locator('#tmN')).toHaveText('1/5 ốc đảo');
  expect(await dbg(page)).toMatchObject({ t: 3 });
  await expect(page.locator('#tmL')).toContainText('Find the camel in the east.');

  // Đi xa ốc đảo: bình nước vơi; về ốc đảo giữa đảo: đầy lại
  await goTo(page, d0.S[5].x + 8, d0.S[5].z + 8);
  // máy CI chậm: thời gian trong game trôi chậm, chỉ cần thấy bình nước bắt đầu vơi
  await expect.poll(async () => (await dbg(page)).WT[0], { timeout: 60_000 }).toBeLessThan(99.5);
  await goTo(page, d0.W0.x + 2, d0.W0.z + 2);
  await expect.poll(async () => (await dbg(page)).WT[0], { timeout: 60_000 }).toBe(100);
  await expect.poll(async () => (await save(page)).sh, { timeout: 90_000 }).toBe(1);
  expect(errors).toEqual([]);
});
