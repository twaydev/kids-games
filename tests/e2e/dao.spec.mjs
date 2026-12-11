// Flow 7: private island (đảo riêng): create a code, join by link, level/chapter lock, wrong code rejected.
import { test, expect } from './fixtures.mjs';
import { openGame, goMode } from './helpers.mjs';

test.describe.configure({ timeout: process.env.CI ? 3 * 180_000 : 180_000 }); // máy CI chậm hơn

test('private island: create, join by link, locks, wrong code', async ({ page: a, newPlayer }) => {
  await openGame(a);
  await goMode(a, 'online');
  await a.click('#optBtn');
  await expect(a.locator('#optBox')).toBeVisible();
  await a.click('#daoSeg button[data-k="pri"]');
  await expect(a.locator('#daoPri')).toBeVisible();

  // Wrong code: shown as invalid and "Vào đảo" refuses it.
  await a.fill('#daoIn', 'AAAA999');
  await expect(a.locator('#daoIn')).toHaveValue('AAAA-999');
  await expect(a.locator('#daoInfo')).toHaveClass(/\bbad\b/);
  await expect(a.locator('#daoInfo')).toHaveText(/Mã chưa đúng/);
  await a.click('#mo');
  await expect(a.locator('#daoInfo')).toHaveText(/Hãy nhập mã đảo riêng/);
  await expect(a.locator('#scrOnline')).toBeVisible();
  await expect(a.locator('#busy')).toBeHidden();

  // Create: Starters only, chapter 2 only, max 3 players.
  await a.fill('#daoIn', '');
  await a.click('#daoNewB');
  await a.click('#daoLv button[data-l="starters"]');
  await a.selectOption('#daoCh', '2');
  await a.selectOption('#daoMax', '3');
  await a.click('#daoMk');
  await expect(a.locator('#daoOut')).toBeVisible();
  const code = (await a.locator('#daoCode').textContent()).trim();
  expect(code).toMatch(/^[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{3}$/);
  await expect(a.locator('#daoOutD')).toHaveText('chỉ Starters · chỉ chương 2 · tối đa 3 bạn');
  // Level lock applies to the player card right away.
  await expect(a.locator('#pl0 .lv button[data-l="starters"]')).toBeEnabled();
  await expect(a.locator('#pl0 .lv button[data-l="movers"]')).toBeDisabled();
  await expect(a.locator('#pl0 .lv button[data-l="flyers"]')).toBeDisabled();

  // Host enters: page reloads into chapter 2 of the private island.
  await a.click('#mo');
  await expect(a).toHaveURL(new RegExp(`[?&]ch=2&dao=${code.replace('-', '')}$`), { timeout: 30_000 });
  await expect(a.locator('#start')).toBeHidden({ timeout: 40_000 });
  await expect(a.locator('#lvl')).toHaveText('Chương 2 · Online');
  await expect(a.locator('#taPn')).toHaveText('1/3');
  await expect(a.locator('#taLv')).toHaveText('Starters');

  // Second player opens the shared link (?dao=CODE, no chapter): it is forced to chapter 2.
  const b = await newPlayer();
  await b.goto('/dino/?dao=' + code.replace('-', ''));
  await expect(b).toHaveURL(/[?&]ch=2&dao=/, { timeout: 30_000 });
  await expect(b.locator('#scrOnline')).toBeVisible({ timeout: 30_000 });
  await expect(b.locator('#daoInfo')).toHaveText('Đảo riêng: chỉ Starters · chỉ chương 2 · tối đa 3 bạn');
  await expect(b.locator('#pl0 .lv button[data-l="flyers"]')).toBeDisabled();
  await b.click('#mo');
  await expect(b.locator('#start')).toBeHidden({ timeout: 40_000 });
  await expect(b.locator('#lvl')).toHaveText('Chương 2 · Online');
  await expect(b.locator('#taLv')).toHaveText('Starters');
  await expect(b.locator('#taPn')).toHaveText('2/3', { timeout: 30_000 });
  await expect(a.locator('#taPn')).toHaveText('2/3', { timeout: 30_000 });
});
