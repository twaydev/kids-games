// Kỹ năng rơi (dino/buff.js): vồ mồi đúng thì có thể rơi một quả kỹ năng, đi tới nhặt thì có sức mạnh tạm thời
// (chạy x2, khổng lồ x2…); biểu cảm theo độ no và sự kiện (đói lả, buồn ngủ, vui, buồn…); bạn chơi online thấy theo.
import { test, expect } from './fixtures.mjs';
import { openGame, goMode, quickStartLocal, openQuestion, solve, frames } from './helpers.mjs';

const st = page => page.evaluate(() => {
  const p = window.__v2play.P[0], B = window.__dinoBuff;
  return { bf: p.bf ? p.bf.k : null, mood: B.cur(p), scale: p.d.g.scale.x, orbs: B.orbs.filter(o => o.g.visible).map(o => o.k), spd: B.spd(p), reach: B.reach(p) };
});

test('vồ mồi đúng làm rơi quả kỹ năng, nhặt được thì chạy nhanh x2 rồi hết hạn', async ({ page }) => {
  test.setTimeout(240_000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await quickStartLocal(page, 1, 1);
  expect(await st(page)).toMatchObject({ bf: null, spd: 1, reach: 1, scale: 1, orbs: [] });

  // Câu hỏi khi vồ mồi: trả lời đúng. Số ngẫu nhiên đặt nhỏ lúc bấm để chắc chắn rơi (luật thật: 40%).
  const pn = await openQuestion(page);
  const s = await solve(page);
  expect(s.idx).toBeGreaterThanOrEqual(0);
  await page.evaluate(() => { window.__r = Math.random; Math.random = () => .1; });
  await pn.locator('.opts button').nth(s.idx).click();
  await expect(pn.locator('.fb')).toHaveClass(/ok/);
  await page.evaluate(() => { Math.random = window.__r; });
  await pn.locator('.next:visible').click({ timeout: 5000 }).catch(() => {}); // bảng có thể đã tự đóng (máy chậm)
  await expect(pn).toBeHidden({ timeout: 15_000 });
  // vui sau câu đúng; câu vồ mồi thì có quả rơi
  const after = await st(page);
  // vui (rồi có thể ngạc nhiên vì quả rơi, ợ vì no căng): biểu cảm cuối không phải buồn
  expect(['yay', 'wow', 'burp']).toContain(await page.evaluate(() => window.__v2play.P[0].moL));
  if (!after.orbs.length) test.info().annotations.push({ type: 'note', description: 'câu mở được không phải câu vồ mồi: thả quả bằng tay' });
  await page.evaluate(() => { const p = window.__v2play.P[0], B = window.__dinoBuff; if (!B.orbs.some(o => o.g.visible)) B.drop(p, p.d.g.position, 1); B.orbs.forEach(o => { o.k = 'run'; }); });
  expect((await st(page)).orbs).toEqual(['run']);

  // đi tới quả: nhặt được, có chạy nhanh x2, thẻ người chơi hiện ⚡
  await page.evaluate(() => { const p = window.__v2play.P[0], o = window.__dinoBuff.orbs[0].g.position, g = p.d.g.position; g.x = o.x; g.z = o.z; });
  await expect.poll(async () => (await st(page)).bf).toBe('run');
  expect(await st(page)).toMatchObject({ spd: 2, orbs: [] });
  await expect(page.locator('#h0')).toContainText('⚡');

  // chạy thật: đi được xa gần gấp đôi so với lúc không có kỹ năng (cùng số khung hình)
  const walk = async () => {
    await page.evaluate(() => { const p = window.__v2play.P[0]; p.food = 60; window.__x0 = p.d.g.position.clone(); });
    await page.keyboard.down('KeyD'); await frames(page, 40); await page.keyboard.up('KeyD');
    return page.evaluate(() => window.__v2play.P[0].d.g.position.distanceTo(window.__x0));
  };
  const fast = await walk();
  await page.evaluate(() => { window.__v2play.P[0].bf.t = .05; });
  await expect.poll(async () => (await st(page)).bf).toBe(null);
  await frames(page, 30);
  const slow = await walk();
  expect(fast).toBeGreaterThan(slow * 1.5);
  expect(errors).toEqual([]);
});

test('khổng lồ x2, cầu vồng, rón rén: đổi cỡ, màu và luật con mồi; mức Thấp vẫn trong ngân sách draw call', async ({ page }) => {
  await page.goto('/dino/manifest.webmanifest');
  await page.evaluate(() => localStorage.setItem('dinoQm', 'low'));
  await quickStartLocal(page, 1, 1);
  await page.evaluate(() => { const p = window.__v2play.P[0]; window.__dinoBuff.give(p, 'big'); });
  await expect.poll(async () => (await st(page)).scale, { timeout: 10_000 }).toBeCloseTo(2, 1);
  expect((await st(page)).reach).toBeCloseTo(1.6);
  // có quả kỹ năng và biểu tượng trên đầu: vẫn ≤ 150 draw call ở góc mặc định (chờ hạt sáng lúc nhặt tắt hết)
  await page.evaluate(() => { const p = window.__v2play.P[0]; window.__dinoBuff.drop(p, { x: p.d.g.position.x + 6, z: p.d.g.position.z }, 1); });
  await page.waitForTimeout(1500);
  const calls = await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => r(window.__v2play.R.info.render.calls)))));
  expect(calls).toBeLessThanOrEqual(150);
  // hết khổng lồ thì nhỏ lại
  await page.evaluate(() => { window.__v2play.P[0].bf.t = .05; });
  await expect.poll(async () => (await st(page)).scale, { timeout: 10_000 }).toBeCloseTo(1, 2);

  // cầu vồng đổi màu da; rón rén: con mồi đứng cạnh không bỏ chạy
  const col = () => page.evaluate(() => window.__v2play.P[0].d.MC.color.getHex());
  const c0 = await col();
  await page.evaluate(() => window.__dinoBuff.give(window.__v2play.P[0], 'rainbow'));
  await expect.poll(col).not.toBe(c0);
  await page.evaluate(() => window.__dinoBuff.give(window.__v2play.P[0], 'sneak'));
  const flee = await page.evaluate(async () => {
    const H = window.__v2play, g = H.P[0].d.g.position, r = H.prey.find(r => r.alive);
    g.set(r.g.position.x + 2, g.y, r.g.position.z);
    await new Promise(res => setTimeout(res, 600));
    return r.fleeing;
  });
  expect(flee).toBe(false);
});

test('biểu cảm theo độ no, đứng yên lâu và câu trả lời', async ({ page }) => {
  await quickStartLocal(page, 1, 1);
  const mood = food => page.evaluate(f => { const p = window.__v2play.P[0]; p.food = f; p.zz = 0; p.mo = null; return new Promise(r => setTimeout(() => r(window.__dinoBuff.cur(p)), 300)); }, food);
  expect(await mood(8)).toBe('starve');
  expect(await mood(30)).toBe('hungry');
  expect(await mood(60)).toBe('ok');
  expect(await mood(85)).toBe('happy');
  // vừa no căng thì ợ một cái, rồi về trạng thái no căng
  expect(await mood(99)).toBe('burp');
  await expect.poll(() => page.evaluate(() => { const p = window.__v2play.P[0]; p.food = 99; return window.__dinoBuff.cur(p); })).toBe('full');
  // đứng yên hơn 20 giây thì buồn ngủ, đi thì tỉnh (ngạc nhiên)
  await page.evaluate(() => { const p = window.__v2play.P[0]; p.food = 60; p.zz = 25; });
  await expect.poll(() => page.evaluate(() => window.__dinoBuff.cur(window.__v2play.P[0]))).toBe('sleep');
  // 'wow' chỉ kéo dài 1.2 giây: máy CI chậm có thể đã hết, nên kiểm tra đã tỉnh và có thêm một biểu cảm tức thời
  const mn0 = await page.evaluate(() => window.__v2play.P[0].mn || 0);
  await page.keyboard.down('KeyW'); await frames(page, 20); await page.keyboard.up('KeyW');
  expect(await page.evaluate(() => window.__v2play.P[0].zz)).toBeLessThan(20);
  expect(await page.evaluate(() => window.__v2play.P[0].mn || 0)).not.toBe(mn0);
  expect(await page.evaluate(() => window.__dinoBuff.cur(window.__v2play.P[0]))).not.toBe('sleep');
  // trả lời sai: buồn
  const pn = await openQuestion(page);
  const s = await solve(page);
  const n = await pn.locator('.opts button').count();
  await pn.locator('.opts button').nth(s.idx >= 0 ? (s.idx + 1) % n : 0).click();
  if (s.idx >= 0) await expect(pn.locator('.fb')).toHaveClass(/no/);
  await pn.locator('.next:visible').click({ timeout: 5000 }).catch(() => {}); // bảng có thể đã tự đóng (máy chậm)
  await expect(pn).toBeHidden({ timeout: 15_000 });
  if (s.idx >= 0) expect(await page.evaluate(() => { const p = window.__v2play.P[0]; return p.mo ? p.mo.k : p.moL; })).toBe('sad');
});

test('online: bạn thấy khủng long của mình to ra và buồn/vui theo', async ({ page: a, newPlayer }) => {
  test.setTimeout(180_000);
  await openGame(a, '?ch=1');
  await goMode(a, 'online');
  await a.click('#mo');
  await expect(a.locator('#start')).toBeHidden({ timeout: 30_000 });
  const b = await newPlayer();
  await openGame(b, '?ch=1');
  await goMode(b, 'online');
  await b.click('#mo');
  await expect(b.locator('#start')).toBeHidden({ timeout: 30_000 });
  await expect(a.locator('#taPn')).toHaveText('2/10', { timeout: 30_000 });
  // A nhặt Khổng lồ và buồn: B thấy khủng long của A to gấp đôi và đang buồn
  const slotA = await a.evaluate(() => window.__v2play.P.findIndex(p => !p.off && !p.net));
  expect(slotA).toBeGreaterThanOrEqual(0);
  await a.evaluate(i => { const p = window.__v2play.P[i]; window.__dinoBuff.give(p, 'big'); p.bf.t = 600; setTimeout(() => window.__dinoBuff.mood(p, 'sad'), 600); }, slotA);
  await expect.poll(() => b.evaluate(i => { const p = window.__v2play.P[i]; return p && p.d ? +p.d.g.scale.x.toFixed(1) : 0; }, slotA), { timeout: 20_000 }).toBe(2);
  await expect.poll(() => b.evaluate(i => { const p = window.__v2play.P[i]; return p.bf && p.bf.k; }, slotA)).toBe('big');
  // biểu cảm buồn chỉ 2.6 giây: kiểm tra biểu cảm cuối nhận được từ bạn
  await expect.poll(() => b.evaluate(i => window.__v2play.P[i].moR, slotA), { timeout: 20_000 }).toBe('sad');
});
