// Chương 12 (Phòng khám Khủng long) chạy từ file chương dino/ch/ch12.js: thẻ nói bệnh nhân nào đang ốm và ở hướng nào,
// khám nhầm bệnh nhân thì được nhắc chờ tới lượt, khám đúng (chọn chỗ đau) rồi về tủ thuốc lấy đúng thuốc, mang tới
// chữa thì +20 sao và 1/5 (bản lưu `sh`), thẻ chuyển sang bệnh nhân tiếp theo.
import { test, expect } from './fixtures.mjs';
import { quickStartLocal, panel, solve } from './helpers.mjs';

const save = page => page.evaluate(() => JSON.parse(localStorage.getItem((k=>k+':'+(p=>k.startsWith('dinoSave:duo')?p[0].code+'+'+p[1].code:p[0].code)(JSON.parse(localStorage.getItem('dinoPl'))))('dinoSave:solo:c12')) || '{}'));
const dbg = page => page.evaluate(() => window.__v2play.CHM.dbg());
const goTo = (page, x, z) => page.evaluate(([x, z]) => { const g = window.__v2play.P[0].d.g.position; g.set(x, g.y, z); }, [x, z]);
const goPat = async (page, i) => { const a = (await dbg(page)).A[i]; await goTo(page, a.x + 1.5, a.z + 1); };

// Trả lời câu đang mở: câu của chương (đáp án là `want`) hoặc câu chen ngang (con mồi chạy qua) thì giải bằng solve().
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
// Bấm F khi nút là `label`; trả true nếu đã mở câu của chương và trả lời đúng `want`.
async function press(page, label, near, want) {
  for (let i = 0; i < 8; i++) {
    if (near) await near();
    const ok = await expect(page.locator('#actHint')).toContainText(label, { timeout: 10_000 }).then(() => true, () => false);
    if (!ok) continue;
    if (near) await near();
    await page.keyboard.press('KeyF');
    await page.waitForTimeout(400);
    if (await panel(page).isVisible()) { if (await answer(page, want)) return true; continue; }
    return !want;
  }
  throw new Error('không thấy nút ' + label);
}

test('chương 12 từ file chương: khám đúng bệnh nhân, lấy thuốc ở tủ, mang tới chữa', async ({ page }) => {
  test.setTimeout(360_000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await quickStartLocal(page, 12, 1);
  expect(Object.keys(await page.evaluate(() => window.__v2play.LMK))).toEqual(['clinic']);
  await expect(page.locator('#tmT')).toHaveText('Phòng khám Khủng long');
  await expect(page.locator('#tmN')).toHaveText('0/5 bệnh nhân đã khỏi');
  const d0 = await dbg(page), t = d0.A[d0.t];
  expect(d0.A).toHaveLength(10);
  expect(d0.K).toBe(0);
  await expect(page.locator('#tmL')).toContainText(`The ${t.c} dinosaur is ill. It's in the ${t.dir}.`);
  // bệnh nhân rải khắp đảo rộng: có ca ở vành ngoài (xa hơn bán kính đảo cũ 80)
  expect(d0.A.filter(a => Math.hypot(a.x, a.z) > 85).length).toBeGreaterThanOrEqual(4);

  // Khám nhầm bệnh nhân: được nhắc chờ tới lượt, không có câu hỏi
  const wrong = d0.A.findIndex((a, i) => i !== d0.t);
  await press(page, 'Khám bệnh', () => goPat(page, wrong));
  await expect(page.locator('body')).toContainText('chờ tới lượt');
  expect((await dbg(page)).K).toBe(0);

  // Khám đúng: nghe bệnh nhân kể, chọn đúng chỗ đau (hình) thì sang bước lấy thuốc
  for (let i = 0; i < 6 && (await dbg(page)).K === 0; i++) await press(page, 'Khám bệnh', () => goPat(page, d0.t), t.pe);
  expect((await dbg(page)).K).toBe(1);
  await expect(page.locator('#tmL')).toContainText('lấy thuốc ở tủ thuốc');

  // Tủ thuốc trước phòng khám: Starters chọn hình thứ giúp được
  for (let i = 0; i < 6 && (await dbg(page)).K === 1; i++) await press(page, 'Lấy thuốc', () => goTo(page, d0.CAB.x, d0.CAB.z + 2.2), t.e);
  expect((await dbg(page)).K).toBe(2);

  // Mang tới chữa: +20 sao, 1/5, bệnh nhân khỏe lại
  const stars = await page.evaluate(() => window.__v2play.P[0].stars);
  await press(page, 'Chữa bệnh', () => goPat(page, d0.t));
  await expect(page.locator('body')).toContainText(`chữa khỏi cho khủng long ${t.c}! 1/5`);
  expect(await page.evaluate(() => window.__v2play.P[0].stars)).toBeGreaterThanOrEqual(stars + 20);
  await expect(page.locator('#tmN')).toHaveText('1/5 bệnh nhân đã khỏi');
  const d1 = await dbg(page);
  expect(d1).toMatchObject({ K: 0 });
  expect(d1.A[d0.t].ok).toBe(1);
  expect(d1.t).not.toBe(d0.t);
  await expect(page.locator('#tmL')).toContainText(`The ${d1.A[d1.t].c} dinosaur is ill.`);
  // Game tự lưu mỗi 10 giây: chờ tới 90 giây cho máy CI chậm.
  await expect.poll(async () => (await save(page)).sh, { timeout: 90_000 }).toBe(1);
  expect(errors).toEqual([]);
});
