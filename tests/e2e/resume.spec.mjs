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
  const handle = await page.waitForFunction(() => localStorage.getItem((k=>k+':'+(p=>k.startsWith('dinoSave:duo')?p[0].code+'+'+p[1].code:p[0].code)(JSON.parse(localStorage.getItem('dinoPl'))))('dinoSave:solo')), null, { timeout: 30_000 });
  const saved = JSON.parse(await handle.jsonValue());
  expect(saved).toMatchObject({ v: 1, ch: 1 });

  await page.reload();
  await expect(page.locator('#load')).toHaveCount(0, { timeout: 30_000 });
  // The game also saves on pagehide, so on a slow machine the file can be newer than the first autosave
  // (the dino may still have been sliding). "Chơi tiếp" resumes whatever is stored now: compare against that.
  const stored = JSON.parse(await page.evaluate(() => localStorage.getItem((k=>k+':'+(p=>k.startsWith('dinoSave:duo')?p[0].code+'+'+p[1].code:p[0].code)(JSON.parse(localStorage.getItem('dinoPl'))))('dinoSave:solo'))));
  expect(stored.t).toBeGreaterThanOrEqual(saved.t);
  await goMode(page, 'local');
  await expect(page.locator('#mResume')).toBeVisible();
  await expect(page.locator('#mResume')).toContainText('Chơi tiếp');
  await expect(page.locator('#mStart')).toHaveText('Chơi mới (đảo mới)');
  await startLocal(page, { players: 1, resume: true });
  await expect(page.locator('#lvl')).toHaveText('Chương 1 · 1 người');
  // Resuming keeps the save (a new game would delete it) and the next autosave starts from the saved spot.
  await page.waitForFunction(t => { const s = JSON.parse(localStorage.getItem((k=>k+':'+(p=>k.startsWith('dinoSave:duo')?p[0].code+'+'+p[1].code:p[0].code)(JSON.parse(localStorage.getItem('dinoPl'))))('dinoSave:solo')) || 'null'); return s && s.t > t; }, stored.t, { timeout: 30_000 });
  const again = JSON.parse(await page.evaluate(() => localStorage.getItem((k=>k+':'+(p=>k.startsWith('dinoSave:duo')?p[0].code+'+'+p[1].code:p[0].code)(JSON.parse(localStorage.getItem('dinoPl'))))('dinoSave:solo'))));
  expect(Math.hypot(again.pos[0][0] - stored.pos[0][0], again.pos[0][1] - stored.pos[0][1])).toBeLessThan(1);
});

// Đảo một máy lưu riêng theo từng bé (18/12): đổi bé trên cùng máy thì không thấy đảo của bé kia.
// Đảo lưu theo khoá cũ (chưa có mã bé) được chuyển cho bé đang chọn lúc mở game.
test('một máy: mỗi bé một đảo lưu riêng; đảo lưu kiểu cũ chuyển cho bé đang chọn', async ({ page }) => {
  test.setTimeout(process.env.CI ? 480_000 : 90_000); // mở game 4 lần (3 lần tải lại): ~1 phút ở máy 1 nhân, CI chậm gấp 4–5
  await openGame(page);
  const pl = () => page.evaluate(() => JSON.parse(localStorage.getItem('dinoPl')));
  const A = (await pl())[0].code, B = 'BBBB-2222';
  // Đảo lưu kiểu cũ: 1 bé khủng long đã nở
  await page.evaluate(() => localStorage.setItem('dinoSave:solo', JSON.stringify({ v: 1, t: Date.now(), ch: 1, sh: 0, won: false, babies: [{ ei: 0, pi: 0, kind: 'rex', col: 0, s: 0.4 }] })));
  await page.reload();
  await expect(page.locator('#load')).toHaveCount(0, { timeout: 30_000 });
  expect(await page.evaluate(() => localStorage.getItem('dinoSave:solo'))).toBeNull();
  expect(await page.evaluate(k => JSON.parse(localStorage.getItem(k)).babies.length, 'dinoSave:solo:' + A)).toBe(1);

  // Đổi sang bé B: không có "Chơi tiếp"
  await page.evaluate(B => { const p = JSON.parse(localStorage.getItem('dinoPl')); p[0] = { ...p[0], code: B, name: 'Bé B' }; localStorage.setItem('dinoPl', JSON.stringify(p)); }, B);
  await page.reload();
  await expect(page.locator('#load')).toHaveCount(0, { timeout: 30_000 });
  await goMode(page, 'local');
  await page.click('#seg button[data-n="1"]');
  await expect(page.locator('#mResume')).toBeHidden();

  // Quay lại bé A: "Chơi tiếp" mở đúng đảo của A (1 bé khủng long)
  await page.evaluate(A => { const p = JSON.parse(localStorage.getItem('dinoPl')); p[0] = { ...p[0], code: A }; localStorage.setItem('dinoPl', JSON.stringify(p)); }, A);
  await page.reload();
  await expect(page.locator('#load')).toHaveCount(0, { timeout: 30_000 });
  await startLocal(page, { players: 1, resume: true });
  await expect.poll(() => page.evaluate(() => window.__v2play.babies.length)).toBe(1);
  await expect(page.locator('#misC')).toHaveAttribute('data-n', '1/3');
});
