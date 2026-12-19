// Nút Đổi màn (cạnh Về Tổ): bảng chọn chương ngay trong game. Chương chưa mở bị khóa, chương đang chơi đánh dấu;
// chọn chương đã mở thì hỏi lại, rồi sang chương đó (đổi tại chỗ, không tải lại trang) và vào chơi luôn đúng chế độ.
import { test, expect } from './fixtures.mjs';
import { quickStartLocal, reopen, MAXCH } from './helpers.mjs';

test('nút Đổi màn: chọn chương đã mở và sang chơi luôn, chương chưa mở bị khóa', async ({ page }) => {
  await quickStartLocal(page, 1, 1);
  await page.evaluate(() => localStorage.setItem('dinoUnl', '3'));
  await expect(page.locator('#goCh')).toBeVisible();
  await page.click('#goCh');
  await expect(page.locator('#chPick')).toBeVisible();
  const tiles = page.locator('#chpGrid button');
  await expect(tiles).toHaveCount(MAXCH);
  await expect(tiles.nth(0)).toHaveClass(/\bcur\b/);
  await expect(tiles.nth(0)).toBeDisabled();
  await expect(tiles.nth(2)).toBeEnabled();
  await expect(tiles.nth(3)).toBeDisabled();
  await expect(tiles.nth(3)).toContainText('Chưa mở');
  // TẠM (bỏ trước khi gộp): in ảnh bảng chọn chương ra log CI để xem lại
  console.log('IMG doi-man 0 ' + (await page.screenshot({ type: 'jpeg', quality: 70 })).toString('base64'));

  // Đóng rồi mở lại: nút × và bấm ra ngoài
  await page.click('#chpX');
  await expect(page.locator('#chPick')).toBeHidden();
  await page.click('#goCh');
  await tiles.nth(2).click();
  await expect(page.locator('#chPick')).toBeHidden();
  await expect(page.locator('#cfmT')).toHaveText('Sang Chương 3?');
  await reopen(page, () => page.click('#cfmOk'), 60_000);
  await expect(page.locator('#load')).toHaveCount(0, { timeout: 60_000 });
  await expect(page.locator('#start')).toBeHidden({ timeout: 30_000 });
  await expect(page.locator('#lvl')).toHaveText('Chương 3 · 1 người');
  expect(new URL(page.url()).searchParams.get('ch')).toBe('3');
  await page.click('#goCh');
  await expect(page.locator('#chpGrid button').nth(2)).toHaveClass(/\bcur\b/);
  console.log('IMG doi-man 1 ' + (await page.screenshot({ type: 'jpeg', quality: 70 })).toString('base64'));
});
