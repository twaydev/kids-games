// Flow 3: answering questions (mouse + keyboard), feedback and score.
import { test, expect } from './fixtures.mjs';
import { quickStartLocal, openQuestion, solve } from './helpers.mjs';

const stats = page => page.evaluate(() => {
  const code = JSON.parse(localStorage.getItem('dinoPl'))[0].code;
  return JSON.parse(localStorage.getItem('dinoStat:' + code) || '{"n":0,"ok":0}');
});

test('correct answer (keyboard) and wrong answer (mouse) give feedback and update score', async ({ page }) => {
  await quickStartLocal(page, 1, 1);
  const stars0 = +(await page.locator('#taS').textContent());

  // --- correct answer with the number key ---
  let pn = await openQuestion(page);
  await expect(pn.locator('.opts button')).toHaveCount(4);
  await expect(pn.locator('.opts .kb')).toHaveText(['1', '2', '3', '4']);
  let s = await solve(page);
  expect(s.idx, `answer for "${s.q}" among ${s.opts}`).toBeGreaterThanOrEqual(0);
  await page.keyboard.press(`Digit${s.idx + 1}`);
  await expect(pn.locator('.fb')).toHaveClass(/\bok\b/);
  await expect(pn.locator('.opts button').nth(s.idx)).toHaveClass('ok');
  await expect(pn.locator('.opts button:disabled')).toHaveCount(4);
  // Correct answers close the panel by themselves and add stars.
  await expect(pn).toBeHidden({ timeout: 20_000 });
  await expect.poll(async () => +(await page.locator('#taS').textContent())).toBeGreaterThan(stars0);
  const stars1 = +(await page.locator('#taS').textContent());
  expect(await stats(page)).toMatchObject({ n: 1, ok: 1 });

  // --- wrong answer with the mouse ---
  pn = await openQuestion(page);
  s = await solve(page);
  expect(s.idx).toBeGreaterThanOrEqual(0);
  const wrong = (s.idx + 1) % 4;
  await pn.locator('.opts button').nth(wrong).click();
  await expect(pn.locator('.fb')).toHaveClass(/\bno\b/);
  await expect(pn.locator('.fb')).toContainText('Đáp án là: ' + s.opts[s.idx]);
  await expect(pn.locator('.opts button').nth(wrong)).toHaveClass('no');
  await expect(pn.locator('.opts button').nth(s.idx)).toHaveClass('ok');
  // A wrong answer waits for "Tiếp tục" (F also works).
  await expect(pn.locator('.next')).toBeVisible();
  await page.keyboard.press('KeyF');
  await expect(pn).toBeHidden();
  expect(+(await page.locator('#taS').textContent())).toBe(stars1);
  expect(await stats(page)).toMatchObject({ n: 2, ok: 1 });
});
