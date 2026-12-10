// Flow 9: pronunciation check on the words page (Kho từ) with a fake microphone and a stubbed /stt.
import { test, expect } from './fixtures.mjs';
import { sttFrom } from './fixtures.mjs';

test('mic button records and shows coloured words', async ({ page, context }) => {
  let sentence = '';
  let posted = null;
  // Later routes win: answer /stt for the sentence picked below (last word "misheard").
  await context.route('https://sync.tway.dev/stt', async route => {
    posted = { type: route.request().headers()['content-type'], size: (route.request().postDataBuffer() || []).length };
    await route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(sttFrom(sentence)) });
  });
  await page.goto('/dino/words');
  const btn = page.locator('.rec[data-rec*=" "]').first();
  await expect(btn).toBeVisible();
  sentence = await btn.getAttribute('data-rec');
  await btn.click();
  await expect(btn).toHaveClass(/\blive\b/);
  await page.waitForTimeout(1200); // recordings shorter than 0.6 s are ignored by the page
  await btn.click();
  const res = page.locator('.recres').first();
  await expect(res.locator('.mw').first()).toBeVisible();
  await expect(res.locator('.mw.ok').first()).toBeVisible();
  await expect(res.locator('.mw.warn, .mw.bad')).not.toHaveCount(0);
  await expect(res.locator('.sc')).toHaveText(/^\d+%$/);
  expect(posted.type).toMatch(/^audio\//);
  expect(posted.size).toBeGreaterThan(800);
});
