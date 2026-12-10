// Flow 5: the local island is autosaved; after a reload "Chơi tiếp" resumes it.
import { test, expect } from './fixtures.mjs';
import { openGame, startLocal, frames } from './helpers.mjs';

test('autosave then reload offers and resumes "Chơi tiếp"', async ({ page }) => {
  await openGame(page);
  await page.click('#goLocal');
  await expect(page.locator('#mResume')).toBeHidden();
  await expect(page.locator('#mStart')).toHaveText('Bắt đầu');
  await startLocal(page, { players: 1 });
  // Walk a bit so the saved position differs from the spawn point.
  await page.keyboard.down('KeyD'); await frames(page, 10); await page.keyboard.up('KeyD');
  // First autosave happens ~3 game-seconds after start, then every 10.
  const handle = await page.waitForFunction(() => localStorage.getItem('dinoSave:solo'), null, { timeout: 30_000 });
  expect(JSON.parse(await handle.jsonValue())).toMatchObject({ v: 1, ch: 1 });

  await page.reload();
  await expect(page.locator('#load')).toHaveCount(0, { timeout: 30_000 });
  // Game cũng lưu khi rời trang (pagehide), nên bản được nạp lại là bản lưu lúc reload, không phải lần tự lưu đầu.
  // Trên máy CI chậm, lần tự lưu đầu có thể xảy ra trước khi đi xong, lệch với bản lưu lúc rời trang tới ~4 m.
  const saved = JSON.parse(await page.evaluate(() => localStorage.getItem('dinoSave:solo')));
  expect(saved).toMatchObject({ v: 1, ch: 1 });
  await page.click('#goLocal');
  await expect(page.locator('#mResume')).toBeVisible();
  await expect(page.locator('#mResume')).toContainText('Chơi tiếp');
  await expect(page.locator('#mStart')).toHaveText('Chơi mới (đảo mới)');
  await startLocal(page, { players: 1, resume: true });
  await expect(page.locator('#lvl')).toHaveText('Chương 1 · 1 người');
  // Resuming keeps the save (a new game would delete it) and the next autosave starts from the saved spot.
  await page.waitForFunction(t => { const s = JSON.parse(localStorage.getItem('dinoSave:solo') || 'null'); return s && s.t > t; }, saved.t, { timeout: 30_000 });
  const again = JSON.parse(await page.evaluate(() => localStorage.getItem('dinoSave:solo')));
  expect(Math.hypot(again.pos[0][0] - saved.pos[0][0], again.pos[0][1] - saved.pos[0][1])).toBeLessThan(1);
});
