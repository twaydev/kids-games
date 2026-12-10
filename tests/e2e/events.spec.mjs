// Sự kiện theo mùa (Giáng sinh, Tết): bật bằng ?event= để không phụ thuộc ngày chạy test.
import { test, expect } from './fixtures.mjs';
import { quickStartLocal } from './helpers.mjs';

for (const [ev, name, svg, gift] of [['xmas', 'Giáng sinh', 'mascot-xmas.svg', 'hộp quà'], ['tet', 'Tết', 'mascot-tet.svg', 'bao lì xì']]) {
  test(`sự kiện ${name}: trang đầu, linh vật, nhiệm vụ và đảo chạy không lỗi`, async ({ page }) => {
    await page.goto('/dino/?event=' + ev);
    await expect(page.locator('#load')).toHaveCount(0, { timeout: 30_000 });
    const box = page.locator('#daily');
    if (process.env.E2E_GAME !== 'v2') await expect(page.locator('#kcMas')).toHaveAttribute('src', 'img/' + svg); // v2 chưa có thẻ bé mới
    await expect(box.locator('.dEv')).toContainText(`Sự kiện ${name}: nhặt ${gift}`);
    await expect(box.locator('.dEv')).toContainText('0/8');
    await expect(page.locator('#busyM')).toHaveAttribute('src', 'img/' + svg);
    // Ảnh linh vật tải được
    for (const f of ['mascot.svg', svg]) expect((await page.request.get('/dino/img/' + f)).status()).toBe(200);
    // Vào đảo có trang trí, quà, tuyết/pháo hoa: không lỗi JS sau vài giây chạy
    await page.evaluate(() => sessionStorage.setItem('dinoAuto', JSON.stringify({ m: 'local', n: 1 })));
    await page.goto('/dino/?event=' + ev);
    await expect(page.locator('#start')).toBeHidden({ timeout: 30_000 });
    await expect(page.locator('#h0')).not.toHaveText('');
    await page.waitForTimeout(3000);
  });
}

test('không có ?event: trang đầu không hiện sự kiện (test chạy với event=none)', async ({ page }) => {
  await quickStartLocal(page, 1, 1);
  expect(new URL(page.url()).searchParams.get('event')).toBe('none');
});
