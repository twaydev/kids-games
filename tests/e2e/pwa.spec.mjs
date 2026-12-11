// Flow 8: PWA service worker installs and the game opens again while offline.
import { test, expect } from './fixtures.mjs';
import { goMode } from './helpers.mjs';

test.use({ serviceWorkers: 'allow' });

test('service worker caches the game; reload offline still opens it', async ({ page, context }) => {
  await page.goto('/dino/');
  await expect(page.locator('#load')).toHaveCount(0, { timeout: 30_000 });
  // Installed + activated, with the page, game code, data scripts, three.js 0.180 and the 3D modules in the cache.
  await page.waitForFunction(async () => {
    const r = await navigator.serviceWorker.getRegistration();
    if (!r || !r.active || r.active.state !== 'activated') return false;
    const keys = await caches.keys();
    const v = keys.find(k => k.startsWith('dino-'));
    if (!v) return false;
    const c = await caches.open(v);
    const need = [location.origin + '/dino/', '/dino/game.js', '/dino/questions.js', '/dino/bank.js', '/dino/3d/vendor/three.module.min.js', '/dino/3d/src/v1bridge.js', '/dino/3d/lib/skill/nature/tree-round.js'];
    for (const u of need) if (!(await c.match(u))) return false;
    return true;
  }, null, { timeout: 30_000, polling: 500 });

  // Drop the test's CDN stubs too, so the offline load can only come from the SW cache.
  await context.unrouteAll({ behavior: 'ignoreErrors' });
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator('#load')).toHaveCount(0, { timeout: 30_000 });
  await expect(page.locator('#scrHome')).toBeVisible();
  expect(await page.evaluate(() => typeof THREE === 'object' && THREE.REVISION)).toBe('180');
  await expect.poll(() => page.evaluate(() => !!window.V2)).toBe(true);
  // The game itself starts offline.
  await goMode(page, 'local');
  await page.click('#mStart');
  await expect(page.locator('#start')).toBeHidden();
  await expect(page.locator('#lvl')).toHaveText('Chương 1 · 1 người');
  await context.setOffline(false);
});
