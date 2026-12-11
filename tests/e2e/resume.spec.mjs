// Flow 5: the local island is autosaved; after a reload "Chơi tiếp" resumes it.
import { test, expect } from './fixtures.mjs';
import { openGame, startLocal, frames, goMode } from './helpers.mjs';

test('autosave then reload offers and resumes "Chơi tiếp"', async ({ page }) => {
  await openGame(page);
  await goMode(page, 'local');
  await expect(page.locator('#mResume')).toBeHidden();
  await expect(page.locator('#mStart')).toHaveText('Bắt đầu');
  await startLocal(page, { players: 1 });
  // Walk a bit so the saved position differs from the spawn point.
  await page.keyboard.down('KeyD'); await frames(page, 10); await page.keyboard.up('KeyD');
  // First autosave happens ~3 game-seconds after start, then every 10.
  const handle = await page.waitForFunction(() => localStorage.getItem('dinoSave:solo'), null, { timeout: 30_000 });
  const saved = JSON.parse(await handle.jsonValue());
  expect(saved).toMatchObject({ v: 1, ch: 1 });

  await page.reload();
  await expect(page.locator('#load')).toHaveCount(0, { timeout: 30_000 });
  // The game also saves on pagehide, so on a slow machine the file can be newer than the first autosave
  // (the dino may still have been sliding). "Chơi tiếp" resumes whatever is stored now: compare against that.
  const stored = JSON.parse(await page.evaluate(() => localStorage.getItem('dinoSave:solo')));
  expect(stored.t).toBeGreaterThanOrEqual(saved.t);
  await goMode(page, 'local');
  await expect(page.locator('#mResume')).toBeVisible();
  await expect(page.locator('#mResume')).toContainText('Chơi tiếp');
  await expect(page.locator('#mStart')).toHaveText('Chơi mới (đảo mới)');
  await startLocal(page, { players: 1, resume: true });
  await expect(page.locator('#lvl')).toHaveText('Chương 1 · 1 người');
  // Resuming keeps the save (a new game would delete it) and the next autosave starts from the saved spot.
  await page.waitForFunction(t => { const s = JSON.parse(localStorage.getItem('dinoSave:solo') || 'null'); return s && s.t > t; }, stored.t, { timeout: 30_000 });
  const again = JSON.parse(await page.evaluate(() => localStorage.getItem('dinoSave:solo')));
  expect(Math.hypot(again.pos[0][0] - stored.pos[0][0], again.pos[0][1] - stored.pos[0][1])).toBeLessThan(1);
});
