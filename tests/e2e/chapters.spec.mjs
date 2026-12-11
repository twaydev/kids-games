// Flow 2: every chapter starts in local single-player mode and renders without errors.
import { test, expect } from './fixtures.mjs';
import { quickStartLocal, frames, goMode, MAXCH } from './helpers.mjs';

for (let ch = 1; ch <= MAXCH; ch++) {
  test(`chapter ${ch} starts (1 player)`, async ({ page }) => {
    // ?ch=N opened directly (not via in-game navigation) is allowed even when the chapter is not unlocked yet.
    await quickStartLocal(page, ch, 1);
    await expect(page.locator('#lvl')).toHaveText(`Chương ${ch} · 1 người`);
    await expect(page.locator('#taCh')).toHaveText(`Ch.${ch} ·`);
    // The game loop keeps running: the goal counter is filled in and the canvas covers the view.
    await expect(page.locator('#taGv')).not.toHaveText('');
    const box = await page.locator('#view canvas').first().boundingBox();
    expect(box.width).toBeGreaterThan(300);
    // Let a few more frames run so per-frame chapter logic is exercised.
    await frames(page, 5);
  });
}

test('locked chapter cannot be picked from the chapter strip', async ({ page }) => {
  await page.goto('/dino/');
  await expect(page.locator('#load')).toHaveCount(0, { timeout: 30_000 });
  await goMode(page, 'local');
  // Fresh player: only chapter 1 is unlocked.
  await expect(page.locator('#chPick .chRow button').nth(0)).toBeEnabled();
  await expect(page.locator('#chPick .chRow button').nth(1)).toBeDisabled();
  await expect(page.locator('#chPick .chRow button').nth(1)).toHaveAttribute('aria-label', /chưa mở/);
});
