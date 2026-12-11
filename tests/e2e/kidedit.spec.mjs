// Nút "Đổi" trên thẻ bé ở màn đầu: mở màn Tên và khủng long, chọn xong lưu lại, "Chơi ngay" dùng đúng khủng long đó.
import { test, expect } from './fixtures.mjs';
import { openGame } from './helpers.mjs';

test('nút Đổi: đổi tên, khủng long, màu; lưu lại sau khi tải lại trang', async ({ page }) => {
  await openGame(page);
  await page.click('#kcEd');
  await expect(page.locator('#scrKid')).toBeVisible();
  await expect(page.locator('#scrKid #pl0')).toBeVisible();
  await page.fill('#pl0 input', 'Na Test');
  await page.click('#pl0 .kinds button[data-k="ptero"]');
  await page.click('#pl0 .sw button[data-c="4"]');
  await page.click('#kdOk');
  await expect(page.locator('#scrHome')).toBeVisible();
  await expect(page.locator('#kcName')).toHaveText('Chào Na Test!');
  await page.reload();
  await expect(page.locator('#start')).toBeVisible();
  const pl = await page.evaluate(() => JSON.parse(localStorage.getItem('dinoPl'))[0]);
  expect([pl.name, pl.kind, pl.col]).toEqual(['Na Test', 'ptero', 4]);
  await expect(page.locator('#kcDino')).toBeVisible({ timeout: 15_000 });
});

test('màn Tên và khủng long: xoá trống tên thì game tự đặt tên mới rồi về màn đầu', async ({ page }) => {
  await openGame(page);
  await page.click('#kcEd');
  await page.fill('#pl0 input', '');
  await page.click('#kdOk');
  await expect(page.locator('#scrHome')).toBeVisible();
  const pl = await page.evaluate(() => JSON.parse(localStorage.getItem('dinoPl'))[0]);
  expect(pl.name.length).toBeGreaterThan(0);
  await expect(page.locator('#kcName')).toHaveText('Chào ' + pl.name + '!');
});
