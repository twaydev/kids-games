// Phần 3D của /dino/ (three 0.180 qua import map, module ở dino/3d/, không build).
// Kiểm tra: trang nạp đúng three 0.180 và cầu nối window.V2; mỗi chương giữ ngân sách mức Thấp (dino/3d/docs/3d-rules.md).
import { test, expect } from './fixtures.mjs';
import { MAXCH } from './helpers.mjs';

// /dino/ là bản v2: logic game (dino/game.js) chạy trên three.js 0.180 nạp bằng import map, có cầu nối window.V2
test('/dino/ mở bản v2 trên three.js 0.180', async ({ page }) => {
  await page.goto('/dino/');
  await expect(page.locator('script[type="importmap"]')).toHaveCount(1);
  await expect.poll(() => page.evaluate(() => window.THREE && window.THREE.REVISION)).toBe('180');
  await expect.poll(() => page.evaluate(() => !!window.V2 && window.V2.ch.length)).toBe(MAXCH);
});

// Các chương đã chuyển sang hình v2 (V2.ch trong dino/3d/src/v1bridge.js): đồ họa Thấp phải giữ ngân sách
// ≤150 draw call, ≤150k tam giác ở góc nhìn mặc định. Chương 1 đo thêm khi đã nở đủ 3 bé (điều kiện thắng chơi 1 người).
for (let ch = 1; ch <= MAXCH; ch++) {
  test(`/dino/ chương ${ch}: hình v2, giữ ngân sách mức Thấp`, async ({ page }) => {
    await page.goto('/dino/manifest.webmanifest');
    await page.evaluate(() => { sessionStorage.setItem('dinoAuto', JSON.stringify({ m: 'local', n: 1 })); localStorage.setItem('dinoQm', 'low'); });
    await page.goto('/dino/' + (ch > 1 ? `?ch=${ch}` : ''));
    await expect(page.locator('#start')).toBeHidden({ timeout: 30_000 });
    await expect.poll(() => page.evaluate(() => !!window.__v2play && window.__v2play.V2CH)).toBe(true);
    const measure = () => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => {
      const i = window.__v2play.R.info.render; r({ calls: i.calls, tris: i.triangles });
    }))));
    for (const n of ch === 1 ? [0, 3] : [0]) {
      if (n) await page.evaluate(k => window.__v2play.hatch(k), n);
      await page.waitForTimeout(500);
      const s = await measure();
      expect(s.calls, `draw call với ${n} bé`).toBeLessThanOrEqual(150);
      expect(s.tris, `tam giác với ${n} bé`).toBeLessThanOrEqual(150_000);
    }
  });
}

// Zoom-out hết cỡ khi đã có 3 bé (chương 1, mức Thấp): bé, con mồi, Mầm, rương ở xa đổi sang LOD một mesh (farLod).
test('/dino/ chương 1: zoom-out hết cỡ với 3 bé vẫn trong ngân sách mức Thấp', async ({ page }) => {
  await page.goto('/dino/manifest.webmanifest');
  await page.evaluate(() => { sessionStorage.setItem('dinoAuto', JSON.stringify({ m: 'local', n: 1 })); localStorage.setItem('dinoQm', 'low'); });
  await page.goto('/dino/?event=none');
  await expect(page.locator('#start')).toBeHidden({ timeout: 30_000 });
  await expect.poll(() => page.evaluate(() => !!window.__v2play && window.__v2play.V2CH)).toBe(true);
  await page.evaluate(() => window.__v2play.hatch(3));
  await page.evaluate(() => window.__v2play.zoom(5)); // thu nhỏ hết cỡ (nút − đã bỏ khỏi thanh nút)
  // máy quay lùi ra từ từ (nhiều khung hình, CI chậm): đo lại tới khi đã lùi hết (số draw call không còn giảm), tối đa 8 giây
  const one = () => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => {
    const H = window.__v2play, i = H.R.info.render; r({ calls: i.calls, tris: i.triangles, far: H.LODS.filter(l => l.lo.visible).length });
  }))));
  await page.waitForTimeout(800);
  let s = await one();
  for (let t = 0; t < 8 && s.calls > 150; t++) { await page.waitForTimeout(1000); s = await one(); }
  console.log('zoom-out 3 bé', JSON.stringify(s));
  expect(s.far, 'có con vật đang dùng LOD xa').toBeGreaterThan(0);
  expect(s.calls).toBeLessThanOrEqual(150);
  expect(s.tris).toBeLessThanOrEqual(150_000);
});
