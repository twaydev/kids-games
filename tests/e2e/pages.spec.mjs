// Flow 1: the game home screen and the static pages load without errors.
import { test, expect } from './fixtures.mjs';
import { openGame } from './helpers.mjs';

test('game home screen loads', async ({ page }) => {
  await openGame(page);
  await expect(page).toHaveTitle(/Đảo Khủng Long/);
  await expect(page.locator('#scrHome')).toBeVisible();
  await expect(page.locator('#scrHome h1')).toHaveText('Đảo Khủng Long');
  // Kid card gets an auto-generated recovery code (format 7F3A-K9QD).
  await expect(page.locator('#kcCode')).toHaveText(/^[A-Z0-9]{4}-[A-Z0-9]{4}$/);
  // Map screen opens and draws the 10 chapters.
  await page.click('#goMap');
  await expect(page.locator('#scrMap')).toBeVisible();
  await expect(page.locator('#mapSvg')).not.toBeEmpty();
});

test('landing page loads', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveTitle(/Đảo Khủng Long/);
  // Màn hẹp (< 1040px) ẩn các liên kết đầu trang vào nút menu: lấy liên kết vào game đang hiện
  await expect(page.locator('a[href*="dino"]:visible').first()).toBeVisible();
});

test('progress page (/dino/progress, cleanUrls) loads', async ({ page }) => {
  const res = await page.goto('/dino/progress');
  expect(res.status()).toBe(200);
  await expect(page).toHaveTitle(/Tiến độ học/);
  await expect(page.locator('#pgBody')).toBeAttached();
});

test('words page (/dino/words) loads and searches', async ({ page }) => {
  const res = await page.goto('/dino/words');
  expect(res.status()).toBe(200);
  await expect(page).toHaveTitle(/Kho từ vựng/);
  await expect(page.locator('#out .item').first()).toBeVisible();
  await page.fill('#q', 'pilot');
  await expect(page.locator('#out')).toContainText('pilot');
});
