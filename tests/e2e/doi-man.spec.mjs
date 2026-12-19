// Nút Đổi màn (trên nút Về Tổ): mở Bản đồ phiêu lưu ngay trong game (giống bản đồ ở màn đầu), chỉ hiện chương đã mở.
// "← Quay lại" về lại đảo đang chơi; chạm vào chương là sang chơi luôn chương đó với chế độ đang chơi (không tải lại trang).
import { test, expect } from './fixtures.mjs';
import { quickStartLocal, reopen } from './helpers.mjs';

test('nút Đổi màn: bản đồ trong game, chỉ chương đã mở, chọn chương thì sang chơi luôn', async ({ page }) => {
  await quickStartLocal(page, 1, 1);
  await page.evaluate(() => localStorage.setItem('dinoUnl', '3'));
  await expect(page.locator('#goCh')).toBeVisible();
  await page.click('#goCh');
  await expect(page.locator('#start')).toBeVisible();
  await expect(page.locator('#scrMap')).toBeVisible();
  const nodes = page.locator('#mapSvg g.mnode');
  await expect(nodes.nth(0)).toHaveClass(/\bcur\b/);
  await expect(nodes.nth(2)).toBeVisible();
  await expect(nodes.nth(3)).toBeHidden(); // chương 4 chưa mở: không hiện
  // TẠM (bỏ trước khi gộp): in ảnh bản đồ trong game ra log CI để xem lại
  console.log('IMG doi-man 0 ' + (await page.screenshot({ type: 'jpeg', quality: 70 })).toString('base64'));

  // Quay lại: về đảo đang chơi
  await page.click('#scrMap .scrTop .back');
  await expect(page.locator('#start')).toBeHidden();
  await expect(page.locator('#lvl')).toHaveText('Chương 1 · 1 người');

  // Chạm vào chương đã mở: sang luôn, giữ chế độ đang chơi (không có thẻ chương, không phải chọn Một máy / Nhiều máy)
  await page.click('#goCh');
  await reopen(page, () => nodes.nth(2).click(), 60_000);
  await expect(page.locator('#load')).toHaveCount(0, { timeout: 60_000 });
  await expect(page.locator('#start')).toBeHidden({ timeout: 30_000 });
  await expect(page.locator('#lvl')).toHaveText('Chương 3 · 1 người');
  expect(new URL(page.url()).searchParams.get('ch')).toBe('3');
});
