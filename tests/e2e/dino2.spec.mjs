// Đảo Khủng Long v2 (/dino2): three 0.180 qua import map, không build.
// Kiểm tra: cảnh dựng được, không lỗi, giữ ngân sách mức Thấp (docs/3d-rules.md),
// và vòng chơi đầu tiên: chạm khủng long -> câu hỏi -> đúng thì nhảy + được sao, sai thì hiện đáp án.
import { test, expect } from './fixtures.mjs';

async function open(page, q = 'low') {
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(`/dino2/?q=${q}`);
  await page.waitForFunction(() => window.__v2?.ready && window.__v2.stats().frames > 3);
  return errors;
}

test('dino2: cảnh 3D dựng được và giữ ngân sách mức Thấp', async ({ page }) => {
  const errors = await open(page, 'low');
  const s = await page.evaluate(() => window.__v2.stats());
  expect(s.quality).toBe('low');
  expect(s.calls).toBeLessThanOrEqual(150);
  expect(s.triangles).toBeLessThanOrEqual(150_000);
  expect(errors).toEqual([]);
});

test('dino2: chạm khủng long, trả lời đúng thì được sao, sai thì hiện đáp án', async ({ page }) => {
  const errors = await open(page, 'low');
  await expect(page.locator('#hint')).toBeVisible();
  // chạm thật vào khủng long trên canvas
  await page.evaluate(() => window.__v2.pause(true));
  const [x, y] = await page.evaluate(() => window.__v2.screen(0));
  await page.mouse.click(x, y);
  await expect(page.locator('#quiz')).toBeVisible();
  const q = await page.evaluate(() => window.__v2.game().quiz);
  expect(q.dino).toBe(0);
  await page.locator('#qChoices button', { hasText: new RegExp(`^${q.answer.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`) }).click();
  await expect(page.locator('#qChoices button.right')).toHaveText(q.answer);
  await expect(page.locator('#stars')).toHaveText('1');
  await expect.poll(() => page.evaluate(() => window.__v2.dinos()[0].busy)).toBe(true);
  await expect(page.locator('#quiz')).toBeHidden();
  // lần hai: chọn sai
  await page.evaluate(() => window.__v2.openQuiz(1));
  const q2 = await page.evaluate(() => window.__v2.game().quiz);
  const wrong = q2.choices.findIndex(c => c !== q2.answer);
  await page.locator('#qChoices button').nth(wrong).click();
  await expect(page.locator('#qChoices button.wrong')).toHaveCount(1);
  await expect(page.locator('#qChoices button.right')).toHaveText(q2.answer);
  await expect(page.locator('#stars')).toHaveText('1');
  // đổi cấp độ và mở lại trang: sao và cấp được nhớ
  await page.locator('[data-level="flyers"]').click();
  await page.reload();
  await page.waitForFunction(() => window.__v2?.ready);
  expect(await page.evaluate(() => window.__v2.game())).toMatchObject({ level: 'flyers', stars: 1 });
  expect(errors).toEqual([]);
});

// Chạy lại test v1 trên v2: E2E_GAME=v2 npx playwright test ... (fixtures.mjs đổi /dino/ thành dino2/play/index.html)
test('E2E_GAME=v2: /dino/ mở bản v2 trên three.js 0.180', async ({ page }) => {
  test.skip(process.env.E2E_GAME !== 'v2', 'chỉ chạy khi đối chiếu v1 trên v2');
  await page.goto('/dino/');
  await expect(page.locator('script[type="importmap"]')).toHaveCount(1);
  await expect.poll(() => page.evaluate(() => window.THREE && window.THREE.REVISION)).toBe('180');
});

// Các chương đã chuyển sang hình v2 (V2.ch trong dino2/src/v1bridge.js): đồ họa Thấp phải giữ ngân sách
// ≤150 draw call, ≤150k tam giác ở góc nhìn mặc định. Chương 1 đo thêm khi đã nở đủ 3 bé (điều kiện thắng chơi 1 người).
for (const ch of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]) {
  test(`dino2/play chương ${ch}: hình v2, giữ ngân sách mức Thấp`, async ({ page }) => {
    await page.goto('/dino/manifest.webmanifest');
    await page.evaluate(() => { sessionStorage.setItem('dinoAuto', JSON.stringify({ m: 'local', n: 1 })); localStorage.setItem('dinoQm', 'low'); });
    await page.goto('/dino2/play/' + (ch > 1 ? `?ch=${ch}` : ''));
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
test('dino2/play chương 1: zoom-out hết cỡ với 3 bé vẫn trong ngân sách mức Thấp', async ({ page }) => {
  await page.goto('/dino/manifest.webmanifest');
  await page.evaluate(() => { sessionStorage.setItem('dinoAuto', JSON.stringify({ m: 'local', n: 1 })); localStorage.setItem('dinoQm', 'low'); });
  await page.goto('/dino2/play/?event=none');
  await expect(page.locator('#start')).toBeHidden({ timeout: 30_000 });
  await expect.poll(() => page.evaluate(() => !!window.__v2play && window.__v2play.V2CH)).toBe(true);
  await page.evaluate(() => window.__v2play.hatch(3));
  for (let i = 0; i < 7; i++) await page.click('#zout');
  await page.waitForTimeout(800);
  const s = await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => {
    const H = window.__v2play, i = H.R.info.render; r({ calls: i.calls, tris: i.triangles, far: H.LODS.filter(l => l.lo.visible).length });
  }))));
  console.log('zoom-out 3 bé', JSON.stringify(s));
  expect(s.far, 'có con vật đang dùng LOD xa').toBeGreaterThan(0);
  expect(s.calls).toBeLessThanOrEqual(150);
  expect(s.tris).toBeLessThanOrEqual(150_000);
});
