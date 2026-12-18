// Kỹ năng rơi (dino/buff.js): vồ mồi đúng thì có thể rơi một quả kỹ năng, đi tới nhặt thì có sức mạnh tạm thời
// (chạy x2, khổng lồ x2…); biểu cảm theo độ no và sự kiện (đói lả, buồn ngủ, vui, buồn…).
// Phần online (bạn thấy khủng long mình to ra, buồn) nằm trong online.spec.mjs: đảo công khai phải chạy lần lượt.
// Một test duy nhất, một lần mở game: máy CI vẽ rất chậm (có lúc 1–2 khung/giây), nên không chờ hiệu ứng chạy xong
// mà kiểm tra trạng thái và hướng thay đổi.
import { test, expect } from './fixtures.mjs';
import { quickStartLocal, solve, frames, panel } from './helpers.mjs';

const st = page => page.evaluate(() => {
  const p = window.__v2play.P[0], B = window.__dinoBuff;
  return { bf: p.bf ? p.bf.k : null, mood: B.cur(p), last: p.moL, scale: p.d.g.scale.x, orbs: B.orbs.filter(o => o.g.visible).map(o => o.k), spd: B.spd(p), reach: B.reach(p) };
});
// Đứng cạnh con mồi gần nhất rồi bấm F (đi qua act()/findCand() như khi chơi thật)
async function askPrey(page) {
  const pn = panel(page);
  for (let i = 0; i < 40 && !(await pn.isVisible()); i++) {
    await page.evaluate(() => {
      const H = window.__v2play, g = H.P[0].d.g.position;
      const r = H.prey.filter(r => r.alive).sort((a, b) => Math.hypot(a.g.position.x - g.x, a.g.position.z - g.z) - Math.hypot(b.g.position.x - g.x, b.g.position.z - g.z))[0];
      if (r) { g.x = r.g.position.x + 1.2; g.z = r.g.position.z; }
    });
    await page.keyboard.press('KeyF');
    await frames(page, 2);
  }
  await expect(pn).toBeVisible();
  return pn;
}
async function answer(page, pn, right) {
  const s = await solve(page);
  expect(s.idx).toBeGreaterThanOrEqual(0);
  const n = await pn.locator('.opts button').count();
  await pn.locator('.opts button').nth(right ? s.idx : (s.idx + 1) % n).click();
  await expect(pn.locator('.fb')).toHaveClass(right ? /ok/ : /no/);
  await pn.locator('.next:visible').click({ timeout: 5000 }).catch(() => {}); // bảng có thể đã tự đóng (máy chậm)
  await expect(pn).toBeHidden({ timeout: 30_000 });
}

test('kỹ năng rơi và biểu cảm của khủng long', async ({ page }) => {
  test.setTimeout(process.env.CI ? 480_000 : 180_000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto('/dino/manifest.webmanifest');
  await page.evaluate(() => localStorage.setItem('dinoQm', 'low'));
  await quickStartLocal(page, 1, 1);
  expect(await st(page)).toMatchObject({ bf: null, spd: 1, reach: 1, scale: 1, orbs: [] });

  // 1. Vồ mồi trả lời đúng: vui, rơi quả kỹ năng (số ngẫu nhiên đặt nhỏ lúc bấm để chắc rơi; luật thật 40%)
  let pn = await askPrey(page);
  await page.evaluate(() => { window.__r = Math.random; Math.random = () => .1; });
  await answer(page, pn, true);
  await page.evaluate(() => { Math.random = window.__r; });
  expect(['yay', 'wow', 'burp']).toContain((await st(page)).last);
  expect((await st(page)).orbs.length).toBe(1);

  // 2. Đi tới quả: nhặt được ⚡ chạy nhanh x2, thẻ người chơi hiện ⚡; hết giờ thì mất
  await page.evaluate(() => { const B = window.__dinoBuff, o = B.orbs[0], g = window.__v2play.P[0].d.g.position; o.k = 'run'; g.x = o.g.position.x; g.z = o.g.position.z; });
  await expect.poll(async () => (await st(page)).bf).toBe('run');
  expect(await st(page)).toMatchObject({ spd: 2, orbs: [] });
  await expect(page.locator('#h0')).toContainText('⚡');
  await page.evaluate(() => { window.__v2play.P[0].bf.t = .05; });
  await expect.poll(async () => (await st(page)).spd).toBe(1);

  // 3. Khổng lồ: to dần lên, với xa hơn; có quả kỹ năng và biểu tượng mà mức Thấp vẫn ≤ 150 draw call
  await page.evaluate(() => { const p = window.__v2play.P[0]; window.__dinoBuff.give(p, 'big'); p.bf.t = 600; });
  expect((await st(page)).reach).toBeCloseTo(1.6);
  await expect.poll(async () => (await st(page)).scale, { timeout: 60_000 }).toBeGreaterThan(1.5);
  await page.evaluate(() => { const p = window.__v2play.P[0]; window.__dinoBuff.drop(p, { x: p.d.g.position.x + 6, z: p.d.g.position.z }, 1); });
  await frames(page, 30);
  const calls = await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => r(window.__v2play.R.info.render.calls)))));
  expect(calls).toBeLessThanOrEqual(150);
  await page.evaluate(() => { const B = window.__dinoBuff; B.orbs.forEach(o => { o.g.visible = false; }); window.__v2play.P[0].bf.t = .05; });
  await expect.poll(async () => (await st(page)).scale, { timeout: 60_000 }).toBeLessThan(1.2);

  // 4. Cầu vồng đổi màu da; rón rén: con mồi đứng cạnh không bỏ chạy
  const col = () => page.evaluate(() => window.__v2play.P[0].d.MC.color.getHex());
  const c0 = await col();
  await page.evaluate(() => window.__dinoBuff.give(window.__v2play.P[0], 'rainbow'));
  await expect.poll(col).not.toBe(c0);
  await page.evaluate(() => { const p = window.__v2play.P[0]; window.__dinoBuff.give(p, 'sneak'); p.bf.t = 600; });
  await page.evaluate(() => { const H = window.__v2play, g = H.P[0].d.g.position, r = H.prey.find(r => r.alive); window.__sr = r; g.set(r.g.position.x + 2, g.y, r.g.position.z); });
  await frames(page, 6);
  expect(await page.evaluate(() => window.__sr.fleeing)).toBe(false);
  await page.evaluate(() => { window.__v2play.P[0].bf = null; });

  // 5. Biểu cảm theo độ no (đói thì vẫn chậm như cũ)
  const mood = food => page.evaluate(f => { const p = window.__v2play.P[0]; p.food = f; p.zz = 0; p.mo = null; return window.__dinoBuff.cur(p); }, food);
  expect(await mood(8)).toBe('starve');
  expect(await mood(30)).toBe('hungry');
  expect(await mood(60)).toBe('ok');
  expect(await mood(85)).toBe('happy');
  expect(await mood(99)).toBe('full');

  // 6. Đứng yên lâu thì buồn ngủ; đi thì tỉnh (có thêm một biểu cảm tức thời: ngạc nhiên)
  await page.evaluate(() => { const p = window.__v2play.P[0]; p.food = 60; p.zz = 25; });
  await expect.poll(() => page.evaluate(() => window.__dinoBuff.cur(window.__v2play.P[0]))).toBe('sleep');
  const mn0 = await page.evaluate(() => window.__v2play.P[0].mn || 0);
  await page.keyboard.down('KeyW'); await frames(page, 12); await page.keyboard.up('KeyW');
  expect(await page.evaluate(() => window.__v2play.P[0].mn || 0)).not.toBe(mn0);
  expect(await page.evaluate(() => window.__dinoBuff.cur(window.__v2play.P[0]))).not.toBe('sleep');

  // 7. Trả lời sai: buồn
  pn = await askPrey(page);
  await answer(page, pn, false);
  expect((await st(page)).last).toBe('sad');
  expect(errors).toEqual([]);
});
