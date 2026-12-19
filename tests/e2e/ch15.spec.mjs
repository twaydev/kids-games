// Chương 15 (Bảo tàng Hóa thạch) chạy từ file chương dino/ch/ch15.js: 12 chỗ đào rải khắp đảo rộng (nửa ở vành mới),
// đào được xương (+3 sao, túi xương chung), về bảo tàng ghép xương: không có xương thì được nhắc, trả lời đúng thì ghép
// thêm 1 phần (+10 sao); đủ 3 phần là xong 1 bộ xương (1/4, bản lưu `sh`).
import { test, expect } from './fixtures.mjs';
import { quickStartLocal, panel, solve } from './helpers.mjs';

const save = page => page.evaluate(() => JSON.parse(localStorage.getItem((k=>k+':'+(p=>k.startsWith('dinoSave:duo')?p[0].code+'+'+p[1].code:p[0].code)(JSON.parse(localStorage.getItem('dinoPl'))))('dinoSave:solo:c15')) || '{}'));
const dbg = page => page.evaluate(() => window.__v2play.CHM.dbg());
const goTo = (page, x, z) => page.evaluate(([x, z]) => { const g = window.__v2play.P[0].d.g.position; g.set(x, g.y, z); }, [x, z]);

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

test('chương 15 từ file chương: đào xương khắp đảo, ghép đủ một bộ xương ở bảo tàng', async ({ page }) => {
  test.setTimeout(360_000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await quickStartLocal(page, 15, 1);
  await expect(page.locator('#tmT')).toHaveText('Bảo tàng Hóa thạch');
  await expect(page.locator('#tmN')).toHaveText('0/4 bộ xương');
  const d0 = await dbg(page), M = { x: d0.MU.x, z: d0.MU.z + 14 };
  expect(d0.D).toHaveLength(12);
  expect(d0.D.filter(q => Math.hypot(q.x, q.z) > 85).length).toBeGreaterThanOrEqual(5);

  // Chưa có xương: bấm ghép thì được nhắc đi đào
  await press(page, 'Ghép xương', () => goTo(page, M.x, M.z));
  await expect(page.locator('body')).toContainText('Chưa có xương');

  // Đào 3 chỗ (một chỗ ở vành xa): túi có 3 khúc xương
  const far = d0.D.findIndex(q => Math.hypot(q.x, q.z) > 85), picks = [0, 2, far];
  for (const i of picks) {
    const n = (await dbg(page)).bag;
    await press(page, 'Đào xương', () => goTo(page, d0.D[i].x + 1.5, d0.D[i].z + 1));
    await expect.poll(async () => (await dbg(page)).bag).toBe(n + 1);
  }
  expect((await dbg(page)).dug).toBe((1 << 0) | (1 << 2) | (1 << far));
  await expect(page.locator('#tmL')).toContainText('Đang có 3 khúc xương');

  // Ghép 3 phần của Tyrannosaurus (Starters: teeth, eats, short)
  for (const want of ['teeth', 'eats', 'short']) {
    const f = (await dbg(page)).fit;
    for (let i = 0; i < 6 && (await dbg(page)).fit === f; i++) await press(page, 'Ghép xương', () => goTo(page, M.x, M.z), want);
    expect((await dbg(page)).fit).toBe(f + 1);
  }
  await expect(page.locator('body')).toContainText('ghép xong bộ xương Tyrannosaurus! 1/4');
  await expect(page.locator('#tmN')).toHaveText('1/4 bộ xương');
  expect(await dbg(page)).toMatchObject({ bag: 0, fit: 3 });
  await expect.poll(async () => (await save(page)).sh, { timeout: 90_000 }).toBe(1);
  expect(errors).toEqual([]);
});
