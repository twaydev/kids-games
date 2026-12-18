// Chạm (hoặc bấm chuột) vào mặt đất: khủng long tự đi tới chỗ đó. Kéo để xoay camera thì không đi.
// Hai người một máy: chạm nửa màn hình của bé nào thì khủng long của bé đó đi.
import { test, expect } from './fixtures.mjs';
import { quickStartLocal } from './helpers.mjs';
const V2X = process.env.CI ? 2 : 1;

/** Toạ độ màn hình (px) của khủng long i, nhìn qua camera v (v=1: nửa phải khi chia đôi màn hình). */
const screenOf = (page, i, v = 0) => page.evaluate(([i, v]) => {
  const G = window.__v2play, p = G.P[i].d.g.position.clone(), w = window.innerWidth, h = window.innerHeight;
  p.project(G.cams[v]);
  // rectOf của game: một màn hình là cả cửa sổ; chia đôi theo chiều ngang thì bé thứ hai ở nửa phải
  const rx = v ? w / 2 : 0, rw = v ? w / 2 : w;
  return { x: rx + (p.x * .5 + .5) * rw, y: (-p.y * .5 + .5) * h, w, h };
}, [i, v]);
const posOf = (page, i) => page.evaluate(i => { const q = window.__v2play.P[i].d.g.position; return { x: q.x, z: q.z } }, i);
const far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

test('bấm chuột vào mặt đất thì khủng long đi tới đó, kéo xoay camera thì không đi', async ({ page }) => {
  test.setTimeout(120_000 * V2X);
  await quickStartLocal(page, 1, 1);
  await page.waitForFunction(() => !window.__v2play.paused);
  const s = await screenOf(page, 0), a = await posOf(page, 0);
  // Kéo (xoay camera): khủng long đứng yên
  await page.mouse.move(s.x + 160, s.y + 30);
  await page.mouse.down();
  await page.mouse.move(s.x + 260, s.y + 60, { steps: 6 });
  await page.mouse.up();
  await page.waitForTimeout(800);
  expect(far(await posOf(page, 0), a)).toBeLessThan(.5);
  // Bấm nhanh vào mặt đất bên phải khủng long: nó đi sang đó
  const s2 = await screenOf(page, 0);
  await page.mouse.click(s2.x + 170, s2.y + 40);
  await expect.poll(async () => far(await posOf(page, 0), a), { timeout: 30_000 * V2X }).toBeGreaterThan(1.5);
  // Bấm phím di chuyển thì thôi đi tới đích (bé tự điều khiển lại)
  const s3 = await screenOf(page, 0);
  await page.mouse.click(s3.x - 200, s3.y + 60);
  await page.keyboard.down('KeyS'); await page.waitForTimeout(300); await page.keyboard.up('KeyS');
  const b = await posOf(page, 0);
  await page.waitForTimeout(1200);
  expect(far(await posOf(page, 0), b)).toBeLessThan(.8);
});

test('hai người một máy: chạm nửa phải thì khủng long của bé thứ hai đi', async ({ page }) => {
  test.setTimeout(120_000 * V2X);
  await page.setViewportSize({ width: 1280, height: 720 });
  await quickStartLocal(page, 1, 2);
  await page.waitForFunction(() => !window.__v2play.paused);
  const a0 = await posOf(page, 0), a1 = await posOf(page, 1), s = await screenOf(page, 1, 1);
  await page.mouse.click(Math.min(s.w - 40, s.x + 120), s.y + 40);
  await expect.poll(async () => far(await posOf(page, 1), a1), { timeout: 30_000 * V2X }).toBeGreaterThan(1.5);
  expect(far(await posOf(page, 0), a0)).toBeLessThan(.5);
});
