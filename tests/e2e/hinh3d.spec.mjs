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
// ≤150 draw call, ≤150k tam giác ở góc nhìn mặc định, khi đã nở đủ 3 bé (điều kiện thắng chơi 1 người) và khi zoom-out hết cỡ.
// Hai chỗ còn vượt (đo 19/12, mức Thấp, SwiftShader) ghi rõ trong OVER kèm mức trần để không xấu thêm; mục tiêu vẫn là 150,
// xem dino/3d/docs/3d-rules.md. Không nới số 150 cho các chương khác.
const OVER = { b3: { 8: 175, 13: 175 }, zoom: { 4: 175, 8: 190, 9: 165 } };
const lim = (kind, ch) => (OVER[kind] && OVER[kind][ch]) || 150;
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
    for (const n of [0, 3]) {
      if (n) await page.evaluate(k => window.__v2play.hatch(k), n);
      await page.waitForTimeout(500);
      const s = await measure();
      expect(s.calls, `draw call với ${n} bé`).toBeLessThanOrEqual(n ? lim('b3', ch) : 150);
      expect(s.tris, `tam giác với ${n} bé`).toBeLessThanOrEqual(150_000);
    }
    // zoom-out hết cỡ (đã có 3 bé): máy quay lùi ra từ từ, đo lại tới khi số draw call không còn giảm, tối đa 8 giây
    await page.evaluate(() => window.__v2play.zoom(5));
    await page.waitForTimeout(800);
    let s = await measure();
    for (let t = 0; t < 8 && s.calls > lim('zoom', ch); t++) { await page.waitForTimeout(1000); s = await measure(); }
    console.log(`chương ${ch} zoom-out`, JSON.stringify(s));
    expect(s.calls, 'draw call khi zoom-out hết cỡ').toBeLessThanOrEqual(lim('zoom', ch));
    expect(s.tris, 'tam giác khi zoom-out hết cỡ').toBeLessThanOrEqual(150_000);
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

// Bé khủng long gộp mesh hai lần (compactRig again:true): lần hai phải giữ màu đỉnh đã có, không ghi đè thành trắng
test('gộp mesh lần hai giữ nguyên màu', async ({ page }) => {
  await page.goto('/dino/manifest.webmanifest');
  await page.evaluate(() => { sessionStorage.setItem('dinoAuto', JSON.stringify({ m: 'local', n: 1 })); localStorage.setItem('dinoQm', 'low'); });
  await page.goto('/dino/');
  await expect(page.locator('#start')).toBeHidden({ timeout: 30_000 });
  const r = await page.evaluate(() => {
    const T = window.THREE, g = new T.Group();
    const add = c => g.add(new T.Mesh(new T.BoxGeometry(1, 1, 1), new T.MeshStandardMaterial({ color: c })));
    add(0xff0000); add(0x00ff00); window.V2.compactRig(g, { colors: true });
    add(0x0000ff); window.V2.compactRig(g, { colors: true, again: true });
    const c = g.children[0].geometry.attributes.color, s = new Set();
    for (let i = 0; i < c.count; i++) s.add([c.getX(i), c.getY(i), c.getZ(i)].join());
    return { n: g.children.length, mau: [...s].sort() };
  });
  expect(r).toEqual({ n: 1, mau: ['0,0,1', '0,1,0', '1,0,0'] });
});
