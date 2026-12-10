// Bản thử 3D v2 (dino/v2-lab): three 0.180 qua import map, không build.
// Kiểm tra trang dựng được cảnh, không lỗi, giữ ngân sách draw call ở mức Thấp, và nút phản ứng chạy.
import { test, expect } from './fixtures.mjs';

test('v2-lab: cảnh 3D dựng được và giữ ngân sách mức Thấp', async ({ page }) => {
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto('/dino/v2-lab/?q=low');
  await page.waitForFunction(() => window.__lab?.ready && window.__lab.stats().frames > 3);
  const s = await page.evaluate(() => window.__lab.stats());
  expect(s.quality).toBe('low');
  expect(s.calls).toBeLessThan(150);          // ngân sách đề xuất cho điện thoại
  expect(s.triangles).toBeLessThan(150_000);
  await page.click('#happy');
  await expect.poll(() => page.evaluate(() => window.__lab.dinos().some(d => d.busy))).toBe(true);
  expect(errors).toEqual([]);
});
