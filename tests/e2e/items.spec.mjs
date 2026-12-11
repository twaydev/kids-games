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
