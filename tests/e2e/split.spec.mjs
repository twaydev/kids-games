// Flow 4: two players on one screen: two question panels, separate controls and answer keys.
import { test, expect } from './fixtures.mjs';
import { openGame, startLocal, openQuestion, solve, panel, goMode, finishSpeaking } from './helpers.mjs';

test.describe.configure({ timeout: process.env.CI ? 3 * 150_000 : 150_000 }); // máy CI chậm hơn

test('split screen: each player has a panel and own keys', async ({ page }) => {
  await openGame(page);
  await goMode(page, 'local');
  await page.click('#seg button[data-n="2"]');
  await expect(page.locator('#pl1')).toBeVisible();
  await expect(page.locator('#keys2')).toHaveJSProperty('hidden', false); // inside a collapsed <details>
  await startLocal(page, { players: 2 });
  await expect(page.locator('body')).toHaveClass(/\bsplit\b/);
  await expect(page.locator('#lvl')).toHaveText('Chương 1 · 2 người');
  // Bài nghe chọn hình (30% câu Từ vựng) không có nút phím 7/8/9/0 và test không giải được: ép makeQ không chọn nó
  await page.evaluate(() => { const mr = window.__mr = window.__mr || Math.random; Math.random = () => { const f = (new Error().stack || '').split('\n')[2] || ''; return /makeQ/.test(f) ? 0.99 : mr(); }; });

  // Đi xoắn ốc có thể gặp tổ trứng trước con mồi (no 70 >= 50 nên được ấp): bảng khi đó là bài NÓI, không có 4 đáp án.
  // Làm xong bài nói rồi đi tìm tiếp tới khi mở được câu chọn đáp án.
  const openChoice = async who => {
    for (let i = 0; i < 4; i++) {
      const pn = await openQuestion(page, who);
      if (!(await pn.locator('.micB').count())) return pn;
      await finishSpeaking(pn);
    }
    throw new Error('chỉ gặp bài nói, không mở được câu chọn đáp án');
  };
  const A = await openChoice(0); // WASD + F
  const B = await openChoice(1); // arrows + L
  await expect(A).toBeVisible();
  await expect(B).toBeVisible();
  // Panels sit side by side (or stacked on tall screens), never overlapping.
  const [ra, rb] = [await A.boundingBox(), await B.boundingBox()];
  expect(ra.x + ra.width <= rb.x + 1 || ra.y + ra.height <= rb.y + 1).toBe(true);
  await expect(A.locator('.opts .kb')).toHaveText(['1', '2', '3', '4']);
  await expect(B.locator('.opts .kb')).toHaveText(['7', '8', '9', '0']);

  // Player 2 answers with 7/8/9/0; player 1's panel is not touched.
  const sb = await solve(page, 1);
  expect(sb.idx, JSON.stringify(sb)).toBeGreaterThanOrEqual(0);
  await page.keyboard.press(['Digit7', 'Digit8', 'Digit9', 'Digit0'][sb.idx]);
  await expect(B.locator('.fb')).toHaveClass(/\bok\b/);
  await expect(A.locator('.fb')).not.toHaveClass(/\bok\b|\bno\b/);
  // Player 1 answers with 1..4.
  const sa = await solve(page, 0);
  expect(sa.idx, JSON.stringify(sa)).toBeGreaterThanOrEqual(0);
  await page.keyboard.press(`Digit${sa.idx + 1}`);
  await expect(A.locator('.fb')).toHaveClass(/\bok\b/);
});
