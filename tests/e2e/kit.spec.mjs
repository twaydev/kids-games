// Các chương dùng khung chung dino/kit.js (có `kit` trong chapters.js, từ chương 21): mỗi chương một lượt chơi đủ:
// thẻ hiện đúng khung, chọn nhầm vật thì bị nhắc (không có câu hỏi), chọn đúng và trả lời đúng thì vật đi theo,
// dẫn tới điểm giao, bấm Giao thì +20 sao, mục tiêu 1/5 và thẻ chuyển sang vật tiếp theo.
import { test, expect } from './fixtures.mjs';
import fs from 'node:fs';
import vm from 'node:vm';
import { quickStartLocal, panel, solve } from './helpers.mjs';

const CHS = (() => { const c = { location: { search: '' } }; vm.runInNewContext(fs.readFileSync(new URL('../../dino/chapters.js', import.meta.url), 'utf8'), c); return c.DINO_CHAPTERS; })();
const KIT = Object.keys(CHS).filter(n => CHS[n].kit).map(Number);

const dbg = page => page.evaluate(() => window.__v2play.CHM.dbg());
// Đặt khủng long cạnh vật thứ i (vật có thể đang đi theo nên gọi lại trước mỗi lần bấm)
const goTo = (page, i) => page.evaluate(i => {
  const H = window.__v2play, a = H.CHM.dbg().A[i], g = H.P[0].d.g.position; g.set(a.x + 1.2, g.y, a.z + .6);
}, i);

async function answer(page) {
  const pn = panel(page);
  await expect(pn).toBeVisible();
  const s = await solve(page);
  await page.keyboard.press('Digit' + (s.idx >= 0 ? s.idx + 1 : 1));
  await expect(pn.locator('.fb')).toHaveClass(/\b(ok|no)\b/);
  await pn.locator('.next:visible').click({ timeout: 2000 }).catch(() => {});
  await expect(pn).toBeHidden({ timeout: 30_000 });
}
// Bấm F khi nút là `label` (con mồi chạy ngang có thể chen vào: trả lời câu đó rồi thử lại).
async function press(page, label, near) {
  for (let i = 0; i < 8; i++) {
    if (near) await near(i);
    const ok = await expect(page.locator('#actHint')).toContainText(label, { timeout: 10_000 }).then(() => true, () => false);
    if (!ok) continue;
    if (near) await near(i);
    await page.keyboard.press('KeyF');
    await page.waitForTimeout(400);
    const pn = panel(page);
    if (await pn.isVisible()) return pn;
    return null;
  }
  throw new Error('không thấy nút ' + label);
}

for (const ch of KIT) {
  test(`chương ${ch} (${CHS[ch].n}) từ khung kit: tìm đúng vật, dẫn đi giao`, async ({ page }) => {
    test.setTimeout(360_000);
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await quickStartLocal(page, ch, 1);
    const goal = CHS[ch].goal;
    await expect(page.locator('#tmN')).toHaveText(new RegExp('^0/' + goal + ' '));
    await expect(page.locator('#tmL p')).toHaveCount(1);
    const d0 = await dbg(page);
    expect(d0.A).toHaveLength(8);
    const wrong = d0.A.findIndex((_, i) => i !== d0.t);
    // Chọn nhầm: bị nhắc đọc lại thẻ, không có câu hỏi
    let pn = await press(page, '', () => goTo(page, wrong));
    if (pn) { await answer(page); await press(page, '', () => goTo(page, wrong)); }
    await expect(page.locator('body')).toContainText('Chưa đúng');
    expect((await dbg(page)).FA).toBe(-1);
    // Chọn đúng: trả lời tới khi đúng thì vật đi theo
    for (let i = 0; i < 8 && (await dbg(page)).FA < 0; i++) {
      pn = await press(page, '', () => goTo(page, d0.t));
      if (pn) await answer(page);
    }
    expect(await dbg(page)).toMatchObject({ FA: d0.t, FP: 0 });
    await expect(page.locator('#tmL')).toContainText('đang dẫn đi giao');
    // Dẫn tới điểm giao: vật chạy theo tới gần
    const st = d0.ST;
    // đứng cạnh điểm giao; mỗi lần thử một phía khác (rương báu rơi ngẫu nhiên có thể giành nút F)
    const stand = i => page.evaluate(([x, z, d, a]) => { const g = window.__v2play.P[0].d.g.position; g.set(x + Math.cos(a) * d, g.y, z + Math.sin(a) * d); }, [st.x, st.z, st.r + 2.5, .8 + i * 1.3]);
    await stand(0);
    await expect.poll(async () => { const a = (await dbg(page)).A[d0.t]; return Math.hypot(a.x - st.x, a.z - st.z) < st.r + 6; }, { timeout: 60_000 }).toBe(true);
    const stars = await page.evaluate(() => window.__v2play.P[0].stars);
    pn = await press(page, 'Giao', stand);
    if (pn) { await answer(page); await press(page, 'Giao', stand); }
    await expect(page.locator('body')).toContainText('giao xong! 1/' + goal);
    expect(await page.evaluate(() => window.__v2play.P[0].stars)).toBeGreaterThanOrEqual(stars + 20);
    await expect(page.locator('#tmN')).toHaveText(new RegExp('^1/' + goal + ' '));
    expect(await dbg(page)).toMatchObject({ FA: -1, FP: -1 });
    expect(errors).toEqual([]);
  });
}
