// Chương 2 (Bãi biển San hô) chạy từ file chương dino/ch/ch2.js: nhặt vỏ sò (nút "Nhặt vỏ sò", câu đúng thì +1 vỏ sò,
// lâu đài cát hiện dần, bản lưu có sh); thủy triều lên thì HUD hiện "Triều 0/3", vỏ sò xa bờ bị che; trả lời đúng 3 câu
// thì cả đội đẩy lùi được sóng (+10 sao) và sóng rút ngay.
import { test, expect } from './fixtures.mjs';
import { quickStartLocal, panel, solve } from './helpers.mjs';

// Đồng hồ giả: thủy triều là 16 giây cuối mỗi chu kỳ 80 giây. Lúc đầu giữ ở giây 2 (chưa có triều);
// window.__pin = [a, b] thì cứ mỗi giây kéo đồng hồ từ khoảng (a, b) về a, để máy chậm vẫn ở đúng đoạn cần thử.
const fakeClock = () => {
  const real = Date.now.bind(Date), base = real();
  window.__dOff = (base % 80000) - 2000;
  window.__pin = [2, 60];
  Date.now = () => real() - window.__dOff;
  // ghi lại mọi thông báo (thông báo sau đè thông báo trước rất nhanh)
  window.__toasts = [];
  addEventListener('DOMContentLoaded', () => new MutationObserver(ms => ms.forEach(m => { const t = m.target.textContent; if (t && m.target.nodeType === 1) window.__toasts.push(t); }))
    .observe(document.body, { childList: true, subtree: true, characterData: false }));
  setInterval(() => { const p = window.__pin; if (!p) return; const t = (Date.now() / 1000) % 80; if (t > p[0] && t < p[1]) window.__dOff += (t - p[0]) * 1000; }, 1000);
};
const save = page => page.evaluate(() => JSON.parse(localStorage.getItem((k=>k+':'+(p=>k.startsWith('dinoSave:duo')?p[0].code+'+'+p[1].code:p[0].code)(JSON.parse(localStorage.getItem('dinoPl'))))('dinoSave:solo:c2')) || '{}'));
const goTo = (page, x, z) => page.evaluate(([x, z]) => { const g = window.__v2play.P[0].d.g.position; g.set(x, g.y, z); }, [x, z]);
// các vỏ sò còn nhặt được, gần tâm đảo (không bị thủy triều che); cái xa con mồi nhất lên đầu (con mồi gần thì nút
// thành "Bắt mồi")
const shells = page => page.evaluate(() => {
  const V = window.__v2play, far = b => Math.min(99, ...V.prey.filter(r => r.alive).map(r => Math.hypot(r.g.position.x - b.x, r.g.position.z - b.z)));
  return V.bushes.map((b, i) => ({ i, x: b.x, z: b.z, has: b.has, d: Math.hypot(b.x, b.z), f: far(b) })).filter(b => b.has && b.d < 36).sort((a, b) => b.f - a.f);
});

async function pick(page) {
  const [b] = await shells(page);
  expect(b).toBeTruthy();
  await goTo(page, b.x + .6, b.z);
  await expect(page.locator('#actHint')).toContainText('Nhặt vỏ sò');
  await page.keyboard.press('KeyF');
  const pn = panel(page);
  await expect(pn).toBeVisible();
  const r = await solve(page);
  expect(r.idx, JSON.stringify(r)).toBeGreaterThanOrEqual(0);
  await pn.locator('.opts button').nth(r.idx).click();
  await expect(pn).toBeHidden({ timeout: 15_000 });
}

test('chương 2 từ file chương: nhặt vỏ sò, thủy triều, đẩy lùi sóng', async ({ page }) => {
  test.setTimeout(360_000);
  await page.addInitScript(fakeClock);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await quickStartLocal(page, 2, 1);
  await expect(page.locator('#eggs')).toHaveText('0/10');

  await pick(page);
  await expect(page.locator('body')).toContainText('nhặt được vỏ sò! Lâu đài cát: 1/10');
  await expect(page.locator('#eggs')).toHaveText('1/10');
  await expect.poll(async () => (await save(page)).sh, { timeout: 90_000 }).toBe(1);

  // Thủy triều lên (giây 66 của chu kỳ), giữ đồng hồ trong đoạn triều
  await page.evaluate(() => { const t = Date.now() / 1000; window.__dOff -= ((66 - t % 80 + 80) % 80) * 1000; window.__pin = [66, 78]; });
  await expect.poll(() => page.evaluate(() => window.__toasts.some(t => t.startsWith('Thủy triều lên!')))).toBe(true);
  await expect(page.locator('#eggs')).toHaveText('1/10 · Triều 0/3');
  // vỏ sò xa bờ bị sóng che: không hiện (bờ giãn theo đảo, bán kính gốc 66)
  await expect.poll(() => page.evaluate(() => window.__v2play.bushes.filter(b => Math.hypot(b.x, b.z) > 40 * window.__v2play.WR / 66 && b.has).every(b => !b.br.visible))).toBe(true);

  const stars = await page.evaluate(() => window.__v2play.P[0].stars);
  for (let k = 0; k < 3; k++) await pick(page);
  // đủ 3 câu đúng: sóng rút ngay (TIDE.beat chặn chu kỳ này)
  await expect.poll(() => page.evaluate(() => window.__toasts.includes('Cả đội đẩy lùi được thủy triều! Mỗi bạn +10 sao.'))).toBe(true);
  await expect(page.locator('#eggs')).toHaveText('4/10');
  expect(await page.evaluate(() => window.__v2play.P[0].stars)).toBeGreaterThanOrEqual(stars + 10);

  expect(errors).toEqual([]);
});
