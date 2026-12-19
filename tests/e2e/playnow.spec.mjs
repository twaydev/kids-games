// Nút "Chơi ngay" trên ảnh màn đầu: vào chương chơi gần nhất với chế độ đã chọn; bé mới thì chương 1, chơi online,
// khủng long và màu ngẫu nhiên.
import { test, expect } from './fixtures.mjs';
import { openGame } from './helpers.mjs';

test('bé mới: Chơi ngay vào chương 1 chơi online, khủng long và màu ngẫu nhiên', async ({ page }) => {
  await openGame(page);
  await expect(page.locator('#playNow')).toBeVisible();
  await expect(page.locator('#pnSub')).toHaveText('Chương 1 · Chơi online');
  const look = await page.evaluate(() => { const r = JSON.parse(localStorage.getItem('dinoPl')); return [r[0].kind, r[0].col]; });
  await page.click('#playNow');
  await expect(page.locator('#start')).toBeHidden({ timeout: 40_000 });
  await expect(page.locator('#lvl')).toHaveText('Chương 1 · Online');
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('dinoLast')))).toMatchObject({ ch: 1, m: 'on' }); // dinoLast còn có dao (đảo đang chơi), không so cả khối
  // khủng long và màu được lưu vào hồ sơ bé
  const pl = await page.evaluate(() => JSON.parse(localStorage.getItem('dinoPl'))[0]);
  expect(pl.kind).toMatch(/^(rex|tri|long|steg|anky|raptor|spino|pachy|para|ptero)$/);
  expect(pl.col).toBeGreaterThanOrEqual(0);
  expect([pl.kind, pl.col]).toEqual(look);
});

test('khủng long và màu của bé mới là ngẫu nhiên, lưu ngay vào hồ sơ', async ({ browser }) => {
  const { prepContext } = await import('./fixtures.mjs');
  const seen = new Set();
  for (let i = 0; i < 6 && seen.size < 2; i++) {
    const ctx = await browser.newContext();
    await prepContext(ctx);
    const p = await ctx.newPage();
    await openGame(p);
    const r = await p.evaluate(() => JSON.parse(localStorage.getItem('dinoPl') || 'null'));
    expect(r && r[0].kind).toBeTruthy();
    seen.add(r[0].kind + ':' + r[0].col);
    // tải lại không đổi khủng long
    await p.reload(); await expect(p.locator('#start')).toBeVisible();
    expect(await p.evaluate(() => JSON.parse(localStorage.getItem('dinoPl'))[0].kind)).toBe(r[0].kind);
    await ctx.close();
  }
  expect(seen.size).toBeGreaterThan(1);
});

test('đã chơi một máy chương trước: Chơi ngay vào lại đúng chế độ đó và chơi tiếp đảo đã lưu', async ({ page }) => {
  await page.goto('/dino/manifest.webmanifest');
  await page.evaluate(() => localStorage.setItem('dinoLast', JSON.stringify({ ch: 1, m: 'local', n: 1 })));
  await openGame(page);
  await expect(page.locator('#pnSub')).toHaveText('Chương 1 · Một máy · 1 người');
  await page.click('#playNow');
  await expect(page.locator('#start')).toBeHidden({ timeout: 30_000 });
  await expect(page.locator('#lvl')).toHaveText('Chương 1 · 1 người');
});

test('chương chưa mở thì Chơi ngay về chương 1', async ({ page }) => {
  await page.goto('/dino/manifest.webmanifest');
  await page.evaluate(() => localStorage.setItem('dinoLast', JSON.stringify({ ch: 7, m: 'local', n: 2 })));
  await openGame(page);
  await expect(page.locator('#pnSub')).toHaveText('Chương 1 · Một máy · 2 người');
});
