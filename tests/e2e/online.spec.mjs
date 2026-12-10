// Flow 6: online shared island through the WebSocket relay (local wrangler Worker).
import { test, expect, assertClean } from './fixtures.mjs';
import { openGame } from './helpers.mjs';

async function joinPublic(page) {
  await openGame(page);
  await page.click('#goOnline');
  await expect(page.locator('#scrOnline')).toBeVisible();
  await page.click('#mo');
  await expect(page.locator('#start')).toBeHidden({ timeout: 30_000 });
  await expect(page.locator('#lvl')).toHaveText(/Online/);
  await expect(page.locator('#taP')).toBeVisible();
}

test.describe.configure({ timeout: process.env.CI ? 3 * 180_000 : 180_000 }); // máy CI chậm hơn

test('two players share the public island; host leaves, the other keeps it', async ({ page: a, newPlayer }) => {
  await joinPublic(a);
  await expect(a.locator('#taPn')).toHaveText('1/10');

  const b = await newPlayer();
  await joinPublic(b);
  await expect(b.locator('#taPn')).toHaveText('2/10', { timeout: 30_000 });
  await expect(a.locator('#taPn')).toHaveText('2/10', { timeout: 30_000 });
  // Each sees the other on the leaderboard.
  const nameA = (await a.locator('#taN').textContent()).trim();
  const nameB = (await b.locator('#taN').textContent()).trim();
  await expect(a.locator('#board')).toContainText(nameB);
  await expect(b.locator('#board')).toContainText(nameA);

  // Host (first one in) leaves.
  await assertClean(a);
  await a.close({ runBeforeUnload: true });
  await expect(b.locator('#taPn')).toHaveText('1/10', { timeout: 30_000 });
  await expect(b.locator('#start')).toBeHidden();
  await expect(b.locator('#busy')).toBeHidden();
  await expect(b.locator('#lvl')).toHaveText(/Online/);

  // The island lives on: a newcomer finds B there.
  const c = await newPlayer();
  await joinPublic(c);
  await expect(c.locator('#taPn')).toHaveText('2/10', { timeout: 30_000 });
  await expect(b.locator('#taPn')).toHaveText('2/10', { timeout: 30_000 });
  await expect(c.locator('#board')).toContainText(nameB);
});
