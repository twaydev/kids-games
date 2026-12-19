// Túi đồ bị máy chủ làm trống (đồ lẫn giữa các bé trên đảo chung trước 11/12/2026): máy của bé cũng bỏ đồ cũ.
import { test, expect } from './fixtures.mjs';
import { openGame, startLocal } from './helpers.mjs';

test('hồ sơ trên mây có dấu dọn túi đồ: bỏ đồ cũ trong máy, giữ dấu để lần sau không gộp lại', async ({ page }) => {
  await openGame(page);
  const code = await page.evaluate(() => JSON.parse(localStorage.getItem('dinoPl'))[0].code);
  expect(code).toBeTruthy();
  await page.evaluate(c => localStorage.setItem('dinoProf:' + c, JSON.stringify({ v: 1, t: Date.now(), code: c, stars: 3, items: ['hat', 'crown'] })), code);
  await page.route(new RegExp('^https://sync\\.tway\\.dev/player/' + code), r => r.request().method() === 'GET'
    ? r.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*', 'content-type': 'application/json' }, body: JSON.stringify({ v: 1, t: Date.now(), code, stars: 3, items: [], ir: 'items-test' }) })
    : r.fallback());
  await startLocal(page);
  await expect(page.locator('#bag0 i')).toHaveCount(0, { timeout: 15_000 });
  await expect.poll(() => page.evaluate(c => JSON.parse(localStorage.getItem('dinoProf:' + c)).ir, code)).toBe('items-test');
  expect(await page.evaluate(c => JSON.parse(localStorage.getItem('dinoProf:' + c)).items, code)).toEqual([]);
});

test('hồ sơ chưa bị dọn: túi đồ trong máy giữ nguyên', async ({ page }) => {
  await openGame(page);
  const code = await page.evaluate(() => JSON.parse(localStorage.getItem('dinoPl'))[0].code);
  await page.evaluate(c => localStorage.setItem('dinoProf:' + c, JSON.stringify({ v: 1, t: Date.now(), code: c, stars: 3, items: ['hat', 'crown'] })), code);
  await startLocal(page);
  await expect(page.locator('#bag0 i')).toHaveCount(2);
  await page.waitForTimeout(2000);
  await expect(page.locator('#bag0 i')).toHaveCount(2);
});

// Bé chơi trên máy khác (sao, đồ nhiều hơn trên mây): máy này gộp bản mây, không ghi đè mây bằng số cũ (19/12).
test('hồ sơ trên mây nhiều sao và đồ hơn bản trong máy: gộp lại, túi đồ và sao không mất', async ({ page }) => {
  await openGame(page);
  const code = await page.evaluate(() => JSON.parse(localStorage.getItem('dinoPl'))[0].code);
  await page.evaluate(c => localStorage.setItem('dinoProf:' + c, JSON.stringify({ v: 1, t: Date.now(), code: c, stars: 3, items: ['hat'] })), code);
  await page.route(new RegExp('^https://sync\\.tway\\.dev/player/' + code), r => r.request().method() === 'GET'
    ? r.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*', 'content-type': 'application/json' }, body: JSON.stringify({ v: 1, t: Date.now() - 5000, code, stars: 40, items: ['hat', 'crown', 'boots'] }) })
    : r.fallback());
  await startLocal(page);
  await expect(page.locator('#bag0 i')).toHaveCount(3, { timeout: 15_000 });
  await expect.poll(() => page.evaluate(c => JSON.parse(localStorage.getItem('dinoProf:' + c)).stars, code)).toBe(40);
  expect(await page.evaluate(c => JSON.parse(localStorage.getItem('dinoProf:' + c)).items.length, code)).toBe(3);
});

// Thay đồ (18/12): bé gỡ/mặc từng món; mỗi chỗ (mũ, kính, giày, lưng) một món; đồ cất vẫn giữ tác dụng và được lưu.
test('thay đồ: gỡ kính, đổi mũ, đồ cất vẫn có tác dụng và còn sau khi tải lại', async ({ page }) => {
  // Mở màn chơi hai lần (trước và sau khi tải lại): trên CI mất ~3,4 phút ở main, sát giới hạn 4 phút chung
  test.setTimeout(process.env.CI ? 480_000 : 180_000);
  await openGame(page);
  const code = await page.evaluate(() => JSON.parse(localStorage.getItem('dinoPl'))[0].code);
  await page.evaluate(c => localStorage.setItem('dinoProf:' + c, JSON.stringify({ v: 1, t: Date.now(), code: c, stars: 3, items: ['hat', 'glasses', 'boots', 'skate', 'kite'] })), code);
  await startLocal(page);
  await expect(page.locator('#bag0 i')).toHaveCount(5);
  await page.locator('#ward').click();
  const P = page.locator('#wardP');
  await expect(P).toBeVisible();
  // ván trượt không có trong bảng (hình của nó là tác dụng), diều thì có
  await expect(P.locator('.wG button')).toHaveCount(4);
  await expect(P.locator('[data-id="kite"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(P.locator('[data-id="skate"]')).toHaveCount(0);
  for (const id of ['hat', 'glasses', 'boots']) await expect(P.locator(`[data-id="${id}"]`)).toHaveAttribute('aria-pressed', 'true');
  // gỡ kính
  await P.locator('[data-id="glasses"]').click();
  await expect(P.locator('[data-id="glasses"]')).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('#bag0 i.off')).toHaveCount(1);
  const st = () => page.evaluate(() => { const p = __v2play.P[0]; return { hid: p.hid, items: p.items.slice() } });
  expect((await st()).hid).toEqual(['glasses']);
  expect((await st()).items).toContain('glasses');
  // gỡ giày: vẫn chạy nhanh (has vẫn đúng), chỉ hình bị cất
  await P.locator('[data-id="boots"]').click();
  expect(await page.evaluate(() => __v2play.P[0].items.includes('boots'))).toBe(true);
  // đặt thêm mũ khác vào túi rồi đổi mũ: mũ cũ tự cất
  await page.evaluate(() => { const p = __v2play.P[0]; p.items.push('crown'); p.hid.push('crown'); });
  await page.locator('#wardX').click();
  await page.locator('#ward').click();
  await P.locator('[data-id="crown"]').click();
  await expect(P.locator('[data-id="crown"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(P.locator('[data-id="hat"]')).toHaveAttribute('aria-pressed', 'false');
  // mặc lại kính
  await P.locator('[data-id="glasses"]').click();
  await expect(P.locator('[data-id="glasses"]')).toHaveAttribute('aria-pressed', 'true');
  expect((await st()).hid.sort()).toEqual(['boots', 'hat']);
  await page.keyboard.press('Escape');
  await expect(P).toBeHidden();
  // lưu vào hồ sơ
  await expect.poll(() => page.evaluate(c => (JSON.parse(localStorage.getItem('dinoProf:' + c)).hid || []).sort().join(), code), { timeout: 10_000 }).toBe('boots,hat');
  // tải lại: đồ cất vẫn cất
  await page.reload();
  await startLocal(page);
  await expect.poll(() => page.evaluate(() => (window.__v2play && __v2play.P[0].hid || []).slice().sort().join()), { timeout: 20_000 }).toBe('boots,hat');
  await expect(page.locator('#bag0 i.off')).toHaveCount(2);
});
