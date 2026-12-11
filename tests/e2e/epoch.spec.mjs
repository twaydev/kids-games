// Reset toàn bộ dữ liệu game (dino/epoch.js): máy mở game lần đầu sau mốc mới thì xoá sạch dữ liệu cũ trong trình duyệt.
import { test, expect } from './fixtures.mjs';
import { openGame } from './helpers.mjs';

test('máy còn dữ liệu trước lần reset: xoá sạch tên, mã, hồ sơ; dữ liệu sau reset giữ nguyên ở lần mở sau', async ({ page }) => {
  await openGame(page);
  const E = await page.evaluate(() => window.DINO_EPOCH);
  expect(E).toBeTruthy();
  // Giả lập máy còn dữ liệu cũ
  await page.evaluate(() => {
    localStorage.setItem('dinoEpoch', 'cu');
    localStorage.setItem('dinoPl', JSON.stringify([{ name: 'Bé Cũ', code: 'OLDD-1234', lv: 'flyers', kind: 'tri', col: 3 }, { name: '', lv: 'starters', kind: 'rex', col: 1 }]));
    localStorage.setItem('dinoProf:OLDD-1234', JSON.stringify({ v: 1, t: 1, code: 'OLDD-1234', stars: 99, items: ['hat'] }));
    localStorage.setItem('dinoKids', JSON.stringify([{ code: 'OLDD-1234', name: 'Bé Cũ' }]));
    localStorage.setItem('khac', 'giu');
  });
  await openGame(page);
  const ls = await page.evaluate(() => Object.fromEntries(Object.keys(localStorage).map(k => [k, localStorage.getItem(k)])));
  expect(ls.dinoEpoch).toBe(E);
  expect(ls['dinoProf:OLDD-1234']).toBeUndefined();
  expect(JSON.stringify(ls)).not.toContain('OLDD-1234');
  expect(JSON.stringify(ls)).not.toContain('Bé Cũ');
  expect(ls.khac).toBe('giu'); // khoá không phải của game thì không đụng
  // Lần mở sau (cùng mốc): không xoá nữa
  await page.evaluate(() => localStorage.setItem('dinoQa', 'x'));
  await openGame(page);
  expect(await page.evaluate(() => localStorage.getItem('dinoQa'))).toBe('x');
});
