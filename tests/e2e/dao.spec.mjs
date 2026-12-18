// Flow 7: private island (đảo riêng): create a code, join by link, level/chapter lock, wrong code rejected.
import { test, expect, SYNC_PORT } from './fixtures.mjs';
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

// Lỗi 18/12: chơi online một mình trên đảo, xong 1 việc (nở 1 trứng) rồi "Về màn hình chính", vào lại thì đảo về như cũ.
// Chúa đảo chỉ gửi ảnh chụp cuối khi có bạn khác trên đảo; ảnh chụp định kỳ 30 giây một lần nên việc vừa làm bị mất.
// Giờ: luôn gửi lúc rời đảo, và giữ bản sao trong máy cho lúc cú gửi không tới (máy chủ báo 429, mất mạng).
test('chơi online một mình: rời đảo rồi vào lại vẫn giữ việc vừa làm (kể cả khi cú gửi cuối không tới)', async ({ page }) => {
  const T = process.env.CI ? 80_000 : 40_000;
  const eggs = () => page.evaluate(() => window.__v2play.babies.length);
  // Đảo riêng chương 1 cho riêng test này (đảo chung chương 1 có test khác dùng cùng lúc)
  await openGame(page);
  await goMode(page, 'online');
  await page.click('#optBtn');
  await page.click('#daoSeg button[data-k="pri"]');
  await page.click('#daoNewB');
  await page.selectOption('#daoCh', '1');
  await page.click('#daoMk');
  const code = (await page.locator('#daoCode').textContent()).trim().replace('-', '');
  const enter = async () => {
    await page.goto('/dino/?ch=1&dao=' + code);
    await expect(page.locator('#scrOnline')).toBeVisible({ timeout: T });
    await page.click('#mo');
    await expect(page.locator('#start')).toBeHidden({ timeout: T });
    await expect(page.locator('#lvl')).toHaveText('Chương 1 · Online');
  };
  const leaveHome = async () => {
    await page.click('#more');
    await page.click('#goHome');
    await page.click('#cfmOk');
    await expect(page.locator('#scrHome')).toBeVisible({ timeout: T });
  };
  await page.click('#mo');
  await expect(page.locator('#start')).toBeHidden({ timeout: T });
  await expect(page.locator('#misC')).toHaveAttribute('data-n', '0/6');

  // Nở 1 trứng rồi về màn hình chính ngay (chưa tới lượt gửi định kỳ), vào lại: vẫn 1/6
  await page.evaluate(() => window.__v2play.hatch(1));
  await expect(page.locator('#misC')).toHaveAttribute('data-n', '1/6');
  await leaveHome(page);
  await enter();
  await expect(page.locator('#misC')).toHaveAttribute('data-n', '1/6', { timeout: T });
  expect(await eggs()).toBe(1);

  // Cú gửi lúc rời đảo không tới máy chủ: vào lại vẫn thấy 2/6 nhờ bản sao trong máy, rồi bản đó được gửi lên
  await page.evaluate(() => window.__v2play.hatch(1));
  await expect(page.locator('#misC')).toHaveAttribute('data-n', '2/6');
  await page.route('**/island/**', r => (r.request().method() === 'PUT' ? r.abort() : r.fallback()));
  await leaveHome(page);
  await page.unroute('**/island/**');
  await enter();
  await expect(page.locator('#misC')).toHaveAttribute('data-n', '2/6', { timeout: T });
  await expect.poll(async () => {
    const r = await fetch(`http://127.0.0.1:${SYNC_PORT}/island/kidstway-dinoisland-v2-p-${code}`, { cache: 'no-store' });
    const s = r.ok ? await r.json() : null;
    return s ? s.eggs.filter(Boolean).length : -1;
  }, { timeout: T }).toBe(2);
});
