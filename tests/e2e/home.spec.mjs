// Tổ riêng (?home=1, dino/ch/home.js; máy chủ: HomeStore trong cloud/worker.js).
// Kiểm tra: vào Tổ từ menu trong màn chơi và quay lại chương, Tổ không có con mồi/bụi quả/tổ trứng, nối được máy chủ; khủng long con trong
// hàng chờ (ghi khi xong chương) về Tổ và được lưu lên máy chủ; lên cấp vườn quả bằng sao và một câu hỏi; thu hoạch;
// xong chương 1 thì khủng long con của bé vào hàng chờ; mức Thấp giữ ngân sách 3D (hiện 4 bé, 2 bé gần nhất vẽ đủ khớp).
import { test, expect, SYNC_PORT } from './fixtures.mjs';
import { quickStartLocal, openGame, goMode, panel, solve } from './helpers.mjs';

const dbg = page => page.evaluate(() => window.__v2play.CHM.dbg());
// Mặc định tắt việc Tổ tự mở lại khi cấp Tổ đổi (máy chủ thử dùng chung giữa các test, cấp Tổ có thể đổi giữa chừng); test 'đất đổi cỡ' bật lại bằng dinoGrow = 'on'
test.beforeEach(async ({ page }) => { await page.addInitScript(() => { try { if (!sessionStorage.getItem('dinoGrow')) sessionStorage.setItem('dinoGrow', 'off'); } catch (e) { } }); });
async function openHome(page, low) {
  await page.goto('/dino/manifest.webmanifest');
  await page.evaluate(l => { sessionStorage.setItem('dinoAuto', JSON.stringify({ m: 'local', n: 1, home: 1 })); if (l) localStorage.setItem('dinoQm', 'low'); }, low);
  await page.goto('/dino/?home=1&event=none');
  await expect(page.locator('#start')).toBeHidden({ timeout: 30_000 });
  await expect.poll(() => dbg(page).then(d => d.online), { timeout: process.env.CI ? 60_000 : 20_000 }).toBe(true);
}
async function answer(page) {
  const pn = panel(page);
  await expect(pn).toBeVisible();
  const s = await solve(page);
  await page.keyboard.press('Digit' + (s.idx >= 0 ? s.idx + 1 : 1));
  await expect(pn.locator('.fb')).toHaveClass(/\b(ok|no)\b/);
  const ok = await pn.locator('.fb').evaluate(e => e.classList.contains('ok'));
  if (await pn.locator('.next').isVisible()) await page.keyboard.press('KeyF');
  await expect(pn).toBeHidden({ timeout: 30_000 });
  return ok;
}
const goTo = (page, k) => page.evaluate(k => { const H = window.__v2play, a = H.CHM.dbg().at[k], g = H.P[0].d.g.position; g.set(a[0], g.y, a[1] - a[2] - 1.2); }, k);

test('từ màn chơi về Tổ bằng nút tròn trên màn chơi, Tổ không có con mồi, nối máy chủ; từ Tổ quay lại đúng chương đang chơi', async ({ page }) => {
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  // Màn hình chính không còn nút Tổ: vào Tổ từ trong màn chơi
  await page.goto('/dino/');
  await expect(page.locator('#scrHome #goNest, #scrHome .nestGo')).toHaveCount(0);
  await quickStartLocal(page, 2);
  await expect(page.locator('#goNest')).toHaveAttribute('aria-label', 'Về Tổ của tôi');
  await expect(page.locator('#goNest')).toBeVisible();
  await page.click('#goNest');
  await expect(page.locator('#cfmOk')).toHaveText('Về Tổ');
  await page.click('#cfmOk');
  await page.waitForURL(/[?&]home=1/);
  await expect(page.locator('#start')).toBeHidden({ timeout: 30_000 });
  await expect.poll(() => dbg(page).then(d => d.online), { timeout: process.env.CI ? 60_000 : 20_000 }).toBe(true);
  expect(await page.evaluate(() => window.__v2play.prey.length)).toBe(0);
  await expect(page.locator('#misT')).toContainText('Tổ của');
  await expect(page.locator('#eggs')).toContainText('Tổ cấp 1 · 0/30 khủng long con');
  // Tổ không ghi đè chương đang chơi
  expect(JSON.parse(await page.evaluate(() => localStorage.getItem('dinoLast')))).toMatchObject({ ch: 2 });
  // Từ Tổ: nút tròn "Quay lại chơi" -> mở lại chương 2, một máy
  await expect(page.locator('#goNest')).toHaveAttribute('aria-label', 'Quay lại chơi');
  await page.click('#goNest');
  await page.click('#cfmOk');
  await page.waitForURL(u => /[?&]ch=2\b/.test(u.search) && !/home=1/.test(u.search));
  await expect(page.locator('#start')).toBeHidden({ timeout: 30_000 });
  await expect(page.locator('#lvl')).toHaveText(/Chương 2/);
  expect(errors).toEqual([]);
});

test('đang chơi đảo online riêng: về Tổ rồi bấm "Quay lại chơi" thì vào lại đúng đảo online, nút Nói vẫn còn', async ({ page }) => {
  test.setTimeout(180_000);
  const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const code = Array.from({ length: 4 }, () => ABC[Math.floor(Math.random() * 32)]).join('') + 'ABA';
  await page.goto('/dino/?dao=' + code);
  await expect(page.locator('#scrOnline')).toBeVisible({ timeout: 30_000 });
  await page.click('#mo');
  await expect(page.locator('#start')).toBeHidden({ timeout: 40_000 });
  await expect(page.locator('#socB')).toBeVisible();
  await page.click('#goNest');
  await page.click('#cfmOk');
  await page.waitForURL(/[?&]home=1/);
  await expect(page.locator('#start')).toBeHidden({ timeout: 30_000 });
  await expect(page.locator('#goNest')).toHaveAttribute('aria-label', 'Quay lại chơi');
  await page.click('#goNest');
  await expect(page.locator('#cfmM')).toContainText('đảo online');
  await page.click('#cfmOk');
  await page.waitForURL(u => !/home=1/.test(u.search) && new RegExp('dao=' + code).test(u.search));
  await expect(page.locator('#start')).toBeHidden({ timeout: 40_000 });
  await expect(page.locator('#lvl')).toHaveText(/Online/);
  await expect(page.locator('#socB')).toBeVisible();
});

test('Tổ nối lại máy chủ khi lần đầu hỏng (mạng yếu): thử lại rồi nối được, không kẹt "chưa nối"', async ({ page }) => {
  test.setTimeout(process.env.CI ? 240_000 : 120_000);
  // hai lần đọc Tổ đầu tiên bị cắt như mạng điện thoại yếu
  let cut = 0;
  await page.route(/^https:\/\/sync\.tway\.dev\/home\/me\//, r => (r.request().method() === 'GET' && cut++ < 2 ? r.abort() : r.fallback()));
  await page.goto('/dino/manifest.webmanifest');
  await page.evaluate(() => sessionStorage.setItem('dinoAuto', JSON.stringify({ m: 'local', n: 1, home: 1 })));
  await page.goto('/dino/?home=1&event=none');
  await expect(page.locator('#start')).toBeHidden({ timeout: 30_000 });
  await expect.poll(() => cut, { timeout: process.env.CI ? 90_000 : 30_000 }).toBeGreaterThanOrEqual(1);
  // thử lại sau 3 s, 6 s: nối được mà không cần vào lại
  await expect.poll(() => dbg(page).then(d => d.online), { timeout: process.env.CI ? 90_000 : 45_000 }).toBe(true);
  expect(cut).toBeGreaterThanOrEqual(3);
});

test('khủng long con trong hàng chờ về Tổ và được lưu lên máy chủ', async ({ page }) => {
  await openHome(page);
  const code = await page.evaluate(() => window.__v2play.P[0].code);
  await page.evaluate(c => localStorage.setItem('dinoNestQ:' + c, JSON.stringify([{ kind: 'tri', col: 3, s: .5 }, { kind: 'rex', col: 0, s: .35 }])), code);
  await openHome(page);
  await expect.poll(() => dbg(page).then(d => [d.H.babies.length, d.q, d.kids])).toEqual([2, 0, 2]);
  await expect(page.locator('#eggs')).toContainText('Tổ cấp 1 · 2/30 khủng long con');
  // máy chủ giữ đúng 2 bé (đọc thẳng, không qua bản lưu trên máy)
  const srv = await page.evaluate(c => fetch('https://sync.tway.dev/home/me/' + c, { cache: 'no-store' }).then(r => r.json()), code);
  expect(srv.babies).toEqual([{ kind: 'tri', col: 3, s: .5 }, { kind: 'rex', col: 0, s: .35 }]);
  // bản công khai không có két và không lộ mã bé
  const pub = await page.evaluate(id => fetch('https://sync.tway.dev/home/' + id, { cache: 'no-store' }).then(r => r.text()), srv.id);
  expect(pub).not.toContain(code);
  expect(JSON.parse(pub).bank).toBeUndefined();
  // Cho ăn: bé nhỏ nhất (rex 0.35) lớn thêm 0.1, két (quà mở tổ 30 quả) trừ 5 quả; máy chủ giữ độ lớn
  test.setTimeout(180_000);
  expect(srv.bank).toEqual({ fruit: 30, gem: 10 });
  for (let i = 0; i < 6; i++) {
    await page.evaluate(() => { const H = window.__v2play, a = H.CHM.dbg().at.pen, g = H.P[0].d.g.position; g.set(a[0], g.y, a[1] + 1.5); });
    await expect(page.locator('#actHint')).toContainText('Cho ăn (5 🍎)');
    await page.keyboard.press('KeyF');
    if (await answer(page)) break;
  }
  await expect.poll(() => dbg(page).then(d => [d.H.babies[1].s, d.H.bank.fruit])).toEqual([.45, 25]);
  await expect(page.locator('body')).toContainText('lớn thêm một chút');
  const srv2 = await page.evaluate(c => fetch('https://sync.tway.dev/home/me/' + c, { cache: 'no-store' }).then(r => r.json()), code);
  expect(srv2.babies.map(b => b.s)).toEqual([.5, .45]);
});

test('quầy trang trí: mua đèn lồng và sơn mái đỏ bằng của trong két, qua một câu hỏi', async ({ page }) => {
  test.setTimeout(process.env.CI ? 480_000 : 240_000); // máy CI chậm hơn 4–5 lần máy thường
  await openHome(page);
  const buy = async (sel, check) => {
    for (let i = 0; i < 6; i++) {
      await goTo(page, 'shop');
      await expect(page.locator('#actHint')).toContainText('Quầy trang trí');
      await page.keyboard.press('KeyF');
      await expect(page.locator('#homeShop')).toBeVisible();
      await page.click(sel);
      await expect(page.locator('#homeShop')).toHaveCount(0);
      if (await answer(page)) break;
    }
    await expect.poll(() => dbg(page).then(check), { timeout: 15_000 }).toBe(true);
    await page.waitForTimeout(2100);   // máy chủ cho mua cách nhau 2 giây
  };
  await goTo(page, 'shop');
  await expect(page.locator('#actHint')).toContainText('Quầy trang trí');   // chờ nút F đổi sang quầy rồi mới bấm
  await page.keyboard.press('KeyF');
  await expect(page.locator('#homeShop .shBank')).toHaveText('Két: 30 🍎 · 10 💎');
  await expect(page.locator('#homeShop .shBuy-flag')).toBeEnabled();
  await page.click('#homeShop .shX');
  await expect(page.locator('#homeShop')).toHaveCount(0);
  await buy('#homeShop .shBuy-lamp', d => d.H.deco.lamp === 1 && d.H.bank.gem === 4);
  await buy('#homeShop .shRoof-red', d => d.H.deco.roof === 'red' && d.H.bank.fruit === 15);
  // mở lại: đèn đã có, cờ không đủ đá quý, mái đang đỏ
  await goTo(page, 'shop');
  await expect(page.locator('#actHint')).toContainText('Quầy trang trí');
  await page.keyboard.press('KeyF');
  await expect(page.locator('#homeShop .shBuy-lamp')).toHaveText('Đã có');
  await expect(page.locator('#homeShop .shBuy-flag')).toBeDisabled();
  await expect(page.locator('#homeShop .shRoof-red')).toBeDisabled();
  await page.keyboard.press('Escape');
  await expect(page.locator('#homeShop')).toHaveCount(0);
  // người khác xem tổ thấy trang trí; vào lại tổ vẫn còn
  const pub = await page.evaluate(id => fetch('https://sync.tway.dev/home/' + id, { cache: 'no-store' }).then(r => r.json()), (await dbg(page)).H.id);
  expect(pub.deco).toEqual({ fence: 0, lamp: 1, flag: 0, roof: 'red' });
  await openHome(page);
  expect((await dbg(page)).H.deco).toMatchObject({ lamp: 1, roof: 'red' });
});

test('xây vườn quả bằng sao và một câu hỏi; thu hoạch khi kho ngoài trống', async ({ page }) => {
  test.setTimeout(180_000);
  await openHome(page);
  await page.evaluate(() => { window.__v2play.P[0].stars = 100; });
  await goTo(page, 'yard');
  await expect(page.locator('#actHint')).toContainText('Thu hoạch');
  await page.keyboard.press('KeyF');
  await expect(page.locator('body')).toContainText('Kho ngoài chưa có gì');
  await goTo(page, 'orchard');
  await expect(page.locator('#actHint')).toContainText('Xây Vườn quả (30 sao)');
  for (let i = 0; i < 6; i++) {
    await page.keyboard.press('KeyF');
    if (await answer(page)) break;
    await goTo(page, 'orchard');
  }
  await expect.poll(() => dbg(page).then(d => [d.H.bld.orchard, d.H.rate.fruit])).toEqual([1, 4]);
  expect(await page.evaluate(() => window.__v2play.P[0].stars)).toBe(70);
  await expect.poll(() => dbg(page).then(d => d.H.nest && [d.H.nest.lv, d.H.nest.pts, d.H.nest.next])).toEqual([1, 1, 3]);   // máy chủ tính điểm Tổ: 1 điểm, cấp 1, cấp 2 cần 3
  await expect(page.locator('#eggs')).toContainText('Tổ cấp 1');
  await goTo(page, 'orchard');   // lúc trả lời khủng long có thể nhích đi
  await expect(page.locator('#actHint')).toContainText('Nâng Vườn quả (60 sao)');
});

test('xong chương 1: khủng long con của bé vào hàng chờ về Tổ', async ({ page }) => {
  await quickStartLocal(page, 1, 1);
  const code = await page.evaluate(() => { const H = window.__v2play; H.hatch(3); H.babies.forEach(b => { b.s = 1; }); return H.P[0].code; });
  await expect(page.locator('#endH')).toBeVisible({ timeout: 20_000 });
  const q = await page.evaluate(c => JSON.parse(localStorage.getItem('dinoNestQ:' + c) || '[]'), code);
  expect(q).toHaveLength(3);
  await expect(page.locator('body')).toContainText('đã về Tổ riêng');
});

test('bé vừa nở theo mình (chưa xong chương) về Tổ ngay khi vào Tổ từ màn chơi; quay lại chơi, xong chương không gửi trùng', async ({ page }) => {
  test.setTimeout(180_000);
  await quickStartLocal(page, 1);
  const code = await page.evaluate(() => { const H = window.__v2play; H.hatch(2); return H.P[0].code; });
  await page.click('#goNest');
  await page.click('#cfmOk');
  await page.waitForURL(/[?&]home=1/);
  await expect(page.locator('#start')).toBeHidden({ timeout: 30_000 });
  // 2 bé hiện trong Tổ (hàng chờ gửi lên máy chủ khi vào Tổ)
  await expect.poll(() => dbg(page).then(d => d.H.babies.length + d.q), { timeout: 20_000 }).toBe(2);
  await expect(page.locator('#eggs')).toContainText('Tổ cấp 1 · 2/30 khủng long con');
  expect(await page.evaluate(c => JSON.parse(localStorage.getItem('dinoNestSent:' + c)), code)).toEqual({ '1|local1': 2 });
  await expect.poll(() => page.evaluate(c => JSON.parse(localStorage.getItem('dinoNestQ:' + c) || '[]').length, code), { timeout: 20_000 }).toBe(0);
  // quay lại chơi: 2 bé vẫn theo mẹ trên đảo; nở thêm 1 bé, xong chương thì chỉ bé mới về Tổ
  await page.click('#goNest');
  await page.click('#cfmOk');
  await page.waitForURL(u => !/home=1/.test(u.search));
  await expect(page.locator('#start')).toBeHidden({ timeout: 30_000 });
  await expect.poll(() => page.evaluate(() => window.__v2play.babies.length), { timeout: 15_000 }).toBe(2);
  await page.evaluate(() => { const H = window.__v2play; H.hatch(1); H.babies.forEach(b => { b.s = 1; }); });
  await expect(page.locator('#endH')).toBeVisible({ timeout: 20_000 });
  expect(await page.evaluate(c => JSON.parse(localStorage.getItem('dinoNestQ:' + c) || '[]').length, code)).toBe(1);
  await expect(page.locator('body')).toContainText('1 khủng long con của');
  expect(await page.evaluate(c => JSON.parse(localStorage.getItem('dinoNestSent:' + c)), code)).toEqual({ '1|local1': 3 });   // xong chương vẫn giữ số đã gửi: Chơi tiếp rồi Về Tổ không gửi trùng
  // Chơi tiếp rồi Về Tổ: các bé đã gửi lúc xong chương không gửi lại (trước đây Tổ nhận gấp đôi)
  await page.click('#keep');
  await page.click('#goNest');
  await page.click('#cfmOk');
  await page.waitForURL(/[?&]home=1/);
  await expect(page.locator('#start')).toBeHidden({ timeout: 30_000 });
  await expect.poll(() => dbg(page).then(d => d.H.babies.length + d.q), { timeout: 20_000 }).toBe(3);
});

// Lỗi 19/12: đảo chung online giữ bé nhiều ngày, bộ đếm "đã gửi" cũ (lớn hơn số bé hiện có) làm 2 bé vừa nở không về Tổ.
test('đảo chung online: bộ đếm gửi cũ không làm mất bé vừa nở; vào Tổ thì bé vừa về hiện trong chuồng dù Tổ đã đông', async ({ page }) => {
  test.setTimeout(240_000);
  await openGame(page);
  const code = await page.evaluate(() => JSON.parse(localStorage.getItem('dinoPl'))[0].code);
  await page.evaluate(c => localStorage.setItem('dinoNestSent:' + c, JSON.stringify({ '1|pub': 5 })), code);
  await goMode(page, 'online');
  await page.click('#mo');
  await expect(page.locator('#start')).toBeHidden({ timeout: 60_000 });
  await page.evaluate(() => window.__v2play.hatch(2));
  await page.click('#goNest');
  await page.click('#cfmOk');
  await page.waitForURL(/[?&]home=1/);
  await expect(page.locator('#start')).toBeHidden({ timeout: 30_000 });
  await expect.poll(() => dbg(page).then(d => d.H.babies.length + d.q), { timeout: 20_000 }).toBe(2);
  // Tổ đông (12 bé đã ở sẵn trên máy chủ), 2 bé mới về: hai bé đó luôn hiện, đi từ nhà ấp vào chuồng
  await page.evaluate(c => localStorage.setItem('dinoNestQ:' + c, JSON.stringify(Array.from({ length: 10 }, (_, i) => ({ kind: 'rex', col: i % 8, s: .5 })))), code);
  await openHome(page, true);
  await expect.poll(() => dbg(page).then(d => d.H.babies.length), { timeout: 20_000 }).toBe(12);
  await page.evaluate(c => localStorage.setItem('dinoNestQ:' + c, JSON.stringify([{ kind: 'tri', col: 3, s: .35 }, { kind: 'long', col: 5, s: .35 }])), code);
  await openHome(page, true);
  await expect.poll(() => dbg(page).then(d => d.arrived), { timeout: 20_000 }).toBe(2);
  expect((await dbg(page)).kids).toBe(4);
});

for (const R of [26, 40, 58]) test(`Tổ ở mức Thấp giữ ngân sách 3D khi có nhiều khủng long con (4 bé, 2 bé vẽ đủ), đủ trang trí, đất ${R} m`, async ({ page }) => {
  test.setTimeout(180_000);
  await page.goto('/dino/manifest.webmanifest');
  await page.evaluate(r => localStorage.setItem('dinoNestR', JSON.stringify({ '': r })), R);
  await openHome(page, true);
  expect((await dbg(page)).R0).toBe(R);
  const code = await page.evaluate(() => window.__v2play.P[0].code);
  await page.evaluate(c => localStorage.setItem('dinoNestQ:' + c, JSON.stringify(Array.from({ length: 9 }, (_, i) => ({ kind: ['rex', 'tri', 'long'][i % 3], col: i % 8, s: .6 })))), code);
  await openHome(page, true);
  await expect.poll(() => dbg(page).then(d => d.kids)).toBe(4);
  // chặn đồng bộ máy chủ để bản Tổ dựng trên máy (mọi nhà, huy hiệu) không bị ghi đè giữa lúc đo; máy CI chậm hay bị đua chỗ này
  await page.route(/\/home\/me\//, r => r.abort());
  // đủ mọi trang trí, mọi nhà cấp 3 và 40 huy hiệu trưng ở bảo tàng (các ô vòng ngoài chỉ hiện khi đất đủ rộng); chỉ vẽ trên máy, không gửi máy chủ
  // một phản hồi máy chủ bay dở có thể ghi đè giữa chừng nên đặt lại tới khi các nhà vòng ngoài hiện đúng số // mỗi ô mở khi đất đủ rộng
  await expect.poll(async () => { await page.evaluate(() => { const d = window.__v2play.CHM.dbg(); Object.assign(d.H.deco, { fence: 1, lamp: 1, flag: 1, roof: 'purple' }); Object.keys(d.H.bld).forEach(k => { d.H.bld[k] = 3; }); d.H.badges = Array.from({ length: 40 }, (_, i) => i + 1); d.redraw(); }); return (await dbg(page)).blds.filter(k => ['kitchen', 'tower', 'store', 'museum'].includes(k)).length; }, { timeout: 30_000 }).toBe(R >= 58 ? 4 : R >= 48 ? 3 : R >= 40 ? 2 : R >= 32 ? 1 : 0);
  // đứng ngay trước cửa chuồng khủng long con: các bé ở gần nhất, 2 bé vẽ đủ khớp
  await page.evaluate(() => { const H = window.__v2play, a = H.CHM.dbg().at.pen, g = H.P[0].d.g.position; g.set(a[0], g.y, a[1] + 6.5); H.P[0].d.g.rotation.y = Math.PI; });
  await expect.poll(() => dbg(page).then(d => d.full)).toBe(2);
  await page.waitForTimeout(800);
  const s = await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => { const i = window.__v2play.R.info.render; r({ calls: i.calls, tris: i.triangles }); }))));
  console.log('Tổ mức Thấp, 4 bé, đất ' + R + ' m', JSON.stringify(s));
  expect(s.calls).toBeLessThanOrEqual(150);
  expect(s.tris).toBeLessThanOrEqual(150_000);
  // zoom-out (xem cả Tổ) trên đất rộng nhất: vẫn trong ngân sách
  await page.evaluate(() => window.__v2play.zoom(5));
  await page.keyboard.press('KeyV');
  await page.waitForTimeout(1500);
  const z = await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => { const i = window.__v2play.R.info.render; r({ calls: i.calls, tris: i.triangles }); }))));
  console.log('Tổ mức Thấp zoom-out, đất ' + R + ' m', JSON.stringify(z));
  expect(z.calls).toBeLessThanOrEqual(150);
  expect(z.tris).toBeLessThanOrEqual(150_000);
});

test('đất đổi cỡ khi máy chủ báo cấp Tổ khác bản đã dựng: báo "Tổ đang rộng ra" rồi mở lại Tổ với cỡ mới', async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto('/dino/manifest.webmanifest');
  await page.evaluate(() => { localStorage.setItem('dinoNestR', JSON.stringify({ '': 40 })); sessionStorage.setItem('dinoGrow', 'on'); });   // máy nhớ 40 m nhưng Tổ mới tinh ở cấp 1 (26 m)
  await page.evaluate(() => sessionStorage.setItem('dinoAuto', JSON.stringify({ m: 'local', n: 1, home: 1 })));
  await page.goto('/dino/?home=1&event=none');
  // máy chủ trả cấp 1 (26 m): máy ghi lại cỡ mới, báo "Tổ đang rộng ra" rồi mở lại Tổ (đường mở lại là chỗ dễ vỡ nên chờ cho tới khi dựng xong đất 26 m)
  await expect.poll(() => page.evaluate(() => Object.values(JSON.parse(localStorage.getItem('dinoNestR') || '{}'))), { timeout: 60_000 }).toContain(26);
  await expect.poll(() => dbg(page).then(d => [d.R0, d.online]).catch(() => null), { timeout: 60_000 }).toEqual([26, true]);
});

test('đi cướp đồ: lính gác hỏi 3 câu do máy chủ chấm; thắng thì vào kho, thua thì bị đuổi ra; tổ bạn có nhật ký', async ({ page }) => {
  test.setTimeout(process.env.CI ? 480_000 : 240_000); // máy CI chậm hơn 4–5 lần máy thường
  await openHome(page);
  // hai tổ của bạn khác (tạo thẳng qua máy chủ, như bạn ấy đã vào tổ)
  const mk = name => page.evaluate(async n => {
    const c = Array.from({ length: 4 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.random() * 32 | 0]).join(''), code = 'BBBB-' + c;
    const r = await fetch('https://sync.tway.dev/home/me/' + code, { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ v: 1, ep: window.DINO_EPOCH, name: n, kind: 'tri', col: 2, lv: 'starters', babies: [], shelf: [], bld: { orchard: 0, mine: 0, safe: 0, gate: 0 } }) });
    return { code, id: (await r.json()).id };
  }, name);
  const tag = String(Date.now() % 1000), B = 'Bông ' + tag, C = 'Cốm ' + tag;   // tên riêng mỗi lần chạy (máy chủ thử giữ tổ cũ)
  const b = await mk(B), c = await mk(C);
  // máy chủ thử dùng chung cho mọi test chạy song song: "find" chỉ gợi ý 3 tổ vừa có chủ ghé, nên chèn thêm
  // hai tổ của test này vào kết quả thật (cách find chọn tổ đã có test ở tests/worker/raid.test.mjs)
  await page.route('**/raid/find/**', async route => {
    const r = await route.fetch({ url: route.request().url().replace('https://sync.tway.dev', 'http://127.0.0.1:' + SYNC_PORT) }), f = await r.json();
    if (f.list) for (const t of [b, c]) if (!f.list.some(x => x.hid === t.id)) {
      const p = await (await fetch('http://127.0.0.1:' + SYNC_PORT + '/home/' + t.id)).json().catch(() => null);
      if (p && !p.shield && !p.full) f.list.push({ hid: t.id, name: p.name, kind: p.kind, col: p.col, yard: p.yard, gate: p.bld.gate, lv: p.lv });
    }
    await route.fulfill({ response: r, json: f });
  });
  const me = page.evaluate.bind(page, code => fetch('https://sync.tway.dev/home/me/' + code, { cache: 'no-store' }).then(r => r.json()));
  const raid = async (name, right) => {
    await goTo(page, 'raid');
    await expect(page.locator('#actHint')).toContainText('Đi cướp đồ');
    await page.keyboard.press('KeyF');
    await expect(page.locator('#homeRaid')).toBeVisible();
    const row = page.locator('#homeRaid .rdRow', { hasText: 'Tổ của ' + name });
    await expect(row).toBeVisible({ timeout: 15_000 });
    await row.locator('.rdGo').click();
    await expect(page.locator('#homeRaid')).toHaveCount(0);
    for (let n = 0; n < 3; n++) {
      const pn = page.locator('body > .qp', { has: page.locator('.kind', { hasText: 'Lính gác ' + (n + 1) + '/3' }) });
      await expect(pn).toBeVisible({ timeout: 15_000 });
      const s = await solve(page);
      expect(s.idx).toBeGreaterThanOrEqual(0);               // câu lính gác là từ vựng trong ngân hàng câu
      await page.keyboard.press('Digit' + ((n < right ? s.idx : (s.idx + 1) % 4) + 1));
      await expect(pn.locator('.fb')).toHaveClass(n < right ? /\bok\b/ : /\bno\b/);
      if (n < right) await pn.locator('.next:visible').click({ timeout: 2000 }).catch(() => {});   // câu sai: bảng tự đóng, bấm thêm dễ mở việc khác
      await expect(pn).toBeHidden({ timeout: 30_000 });
    }
  };
  await raid(B, 3);
  await expect(page.locator('body')).toContainText('Vào được kho tổ của ' + B);
  const bm = await me(b.code);
  expect(bm.raid.log[0]).toMatchObject({ name: (await dbg(page)).H.name, got: { fruit: 0, gem: 0 } });
  await raid(C, 0);
  await expect(page.locator('body')).toContainText('Lính gác đuổi bạn ra rồi (đúng 0/3)');
  const cm = await me(c.code);
  expect(cm.raid.log[0].got).toBeNull();
  expect(cm.bank.gem).toBe(11);                              // lính gác giỏi: +1 đá quý cho chủ tổ
  // còn 1 lượt; không cướp lại tổ vừa ghé
  await expect(page.locator('body > .qp:visible')).toHaveCount(0);
  await goTo(page, 'raid');
  await expect(page.locator('#actHint')).toContainText('Đi cướp đồ');
  await page.keyboard.press('KeyF');
  await expect(page.locator('#homeRaid .rdLeft')).toHaveText('Hôm nay còn 1 lượt.');
  await page.keyboard.press('Escape');
});

test('thăm tổ bạn online: thấy nhau đi lại, chủ nghe báo, tặng quà ở cổng, đột kích ngay tại tổ bạn', async ({ page, newPlayer }) => {
  test.setTimeout(process.env.CI ? 480_000 : 240_000); // máy CI chậm hơn 4–5 lần máy thường
  // chủ tổ (máy khác) đang ở trong tổ của mình
  const own = await newPlayer();
  await openHome(own);
  await expect.poll(() => dbg(own).then(d => d.net.on), { timeout: 15_000 }).toBe(true);
  const O = await dbg(own), hid = O.H.id, oname = O.H.name;
  // khách: vào tổ mình, bảng đi cướp có nút Ghé thăm
  await openHome(page);
  await goTo(page, 'raid');
  await expect(page.locator('#actHint')).toContainText('Đi cướp đồ');
  await page.keyboard.press('KeyF');
  await expect(page.locator('#homeRaid .rdVisit').first()).toBeVisible({ timeout: 15_000 });
  await page.keyboard.press('Escape');
  // sang thăm tổ của chủ (như bấm Ghé thăm)
  await page.evaluate(h => window.__v2play.CHM.dbg && sessionStorage.setItem('dinoAuto', JSON.stringify({ m: 'local', n: 1, home: 1, visit: h })), hid);
  // Thông báo "Bạn đang thăm..." chỉ hiện vài giây rồi mất; máy CI chậm thì lúc test kiểm đã hết: ghi lại mọi thông báo
  await page.addInitScript(() => {
    window.__toasts = [];
    addEventListener('DOMContentLoaded', () => new MutationObserver(ms => ms.forEach(m => { const t = m.target.textContent; if (t && m.target.nodeType === 1) window.__toasts.push(t); }))
      .observe(document.body, { childList: true, subtree: true }));
  });
  await page.goto('/dino/?home=1&visit=' + hid + '&event=none');
  await expect(page.locator('#start')).toBeHidden({ timeout: 30_000 });
  await expect.poll(() => dbg(page).then(d => d.online), { timeout: process.env.CI ? 60_000 : 20_000 }).toBe(true);
  await expect(page.locator('#misT')).toContainText('Tổ của ' + oname);
  await expect.poll(() => page.evaluate(n => window.__toasts.some(t => t.includes('Bạn đang thăm Tổ của ' + n)), oname)).toBe(true);
  // gặp nhau: khách biết chủ ở nhà, chủ nghe báo có bạn đến; hai bên thấy khủng long của nhau
  const vname = (await page.evaluate(() => window.__v2play.P[0].name));
  await expect.poll(() => dbg(page).then(d => d.net.owner), { timeout: 20_000 }).toBe(1);
  await expect(own.locator('body')).toContainText(vname + ' đến thăm tổ của bạn', { timeout: 15_000 });
  await expect.poll(() => dbg(own).then(d => d.net.n)).toBe(1);
  await expect.poll(() => dbg(page).then(d => d.net.n)).toBe(1);
  // tặng quà ở cổng: két chủ +3 quả, chủ nghe báo
  await goTo(page, 'gate');
  await expect(page.locator('#actHint')).toContainText('Tặng quà');
  await page.keyboard.press('KeyF');
  await expect(page.locator('body')).toContainText('Đã tặng 3 quả cho ' + oname);
  await expect(own.locator('body')).toContainText(vname + ' tặng bạn 3', { timeout: 15_000 });
  await expect.poll(() => dbg(own).then(d => d.H.bank.fruit), { timeout: 15_000 }).toBe(33);
  // tặng lần nữa trong ngày: không được
  await page.keyboard.press('KeyF');
  await expect(page.locator('body')).toContainText('đã tặng quà cho tổ này rồi');
  // đột kích ngay tại tổ bạn: chủ nghe báo lúc bắt đầu và kết quả
  await goTo(page, 'raid');
  await expect(page.locator('#actHint')).toContainText('Đột kích tổ này');
  await page.keyboard.press('KeyF');
  await expect(own.locator('body')).toContainText(vname + ' đang đột kích tổ bạn', { timeout: 15_000 });
  for (let n = 0; n < 3; n++) {
    const pn = page.locator('body > .qp', { has: page.locator('.kind', { hasText: 'Lính gác ' + (n + 1) + '/3' }) });
    await expect(pn).toBeVisible({ timeout: 15_000 });
    const s = await solve(page);
    await page.keyboard.press('Digit' + ((s.idx + 1) % 4 + 1));
    await expect(pn.locator('.fb')).toHaveClass(/\bno\b/);
    await expect(pn).toBeHidden({ timeout: 30_000 });
  }
  await expect(page.locator('body')).toContainText('Lính gác đuổi bạn ra rồi');
  await expect(own.locator('body')).toContainText(vname + ' bị lính gác đuổi ra', { timeout: 15_000 });
  // rời tổ bạn bằng nút tròn: về Tổ của mình
  await expect(page.locator('#goNest')).toHaveAttribute('aria-label', 'Về Tổ của tôi');
  await expect(page.locator('#goNest')).toBeVisible();
  await page.click('#goNest');
  await page.click('#cfmOk');
  await page.waitForURL(u => /[?&]home=1/.test(u.search) && !/visit=/.test(u.search));
  await expect.poll(() => dbg(own).then(d => d.net.n), { timeout: 20_000 }).toBe(0);
});

test('Nhà bếp: chọn bé và món (món cần bếp đủ cấp), bé lớn hẳn ra vườn làm việc, bé vừa ăn thì vui', async ({ page }) => {
  test.setTimeout(process.env.CI ? 300_000 : 150_000);
  await page.goto('/dino/manifest.webmanifest');
  await page.evaluate(() => localStorage.setItem('dinoNestR', JSON.stringify({ '': 40 })));
  await openHome(page, true);
  const code = await page.evaluate(() => window.__v2play.P[0].code);
  await page.evaluate(c => localStorage.setItem('dinoNestQ:' + c, JSON.stringify([{ kind: 'rex', col: 0, s: .5 }, { kind: 'tri', col: 1, s: .5 }, { kind: 'long', col: 2, s: .5 }])), code);
  await openHome(page, true);
  await expect.poll(() => dbg(page).then(d => d.kids)).toBe(3);
  // chặn đồng bộ máy chủ để bản dựng trên máy (bếp cấp 1, một bé lớn hẳn, một bé vui) không bị ghi đè; phần máy chủ do test Worker kiểm
  await page.route(/\/home\/me\//, r => r.abort());
  await expect.poll(async () => {
    await page.evaluate(c => { localStorage.removeItem('dinoNestQ:' + c); const d = window.__v2play.CHM.dbg(); Object.keys(d.H.bld).forEach(k => { d.H.bld[k] = 1; }); d.H.bank = { fruit: 40, gem: 2 };
      d.H.babies = [{ kind: 'rex', col: 0, s: 1 }, { kind: 'tri', col: 1, s: .5, hp: Date.now() + 3_600_000 }, { kind: 'long', col: 2, s: .3 }]; d.H.work = 1; d.redraw(); }, code);
    const d = await dbg(page); return [d.workers, d.joyful, d.blds.includes('kitchen')];
  }, { timeout: 30_000 }).toEqual([1, 1, true]);
  await goTo(page, 'kitchen');
  await expect(page.locator('#actHint')).toContainText('Vào Nhà bếp cấp 1');
  await page.keyboard.press('KeyF');                                          // vào phòng bếp, tới bếp lò để nấu
  await expect.poll(() => dbg(page).then(d => d.inside)).toBe('kitchen');
  await page.evaluate(() => { const H = window.__v2play, R = H.CHM.dbg().room.kitchen, g = H.P[0].d.g.position; g.set(R.c[0] - .4, g.y, R.c[1] - 1.6); });
  await expect(page.locator('#actHint')).toContainText('Nấu cho bé');
  await page.keyboard.press('KeyF');
  await expect(page.locator('#homeKitchen')).toBeVisible();
  await expect(page.locator('.kitKid')).toHaveCount(2);                     // bé lớn hẳn không còn trong danh sách ăn
  await expect(page.locator('.kitDish-berry')).toBeEnabled();
  await expect(page.locator('.kitDish-stew')).toBeEnabled();                // bếp cấp 1 nấu được súp
  await expect(page.locator('.kitDish-cake')).toBeDisabled();               // bánh cần bếp cấp 2
  await page.locator('.kitKid').nth(1).click();
  await page.locator('.kitDish-stew').click();
  await expect(page.locator('#homeKitchen')).toHaveCount(0);
  await expect(page.locator('.qp:visible')).toBeVisible({ timeout: 20_000 });   // cho ăn phải trả lời đúng một câu hỏi trước
});

for (const room of [{ n: 'kitchen', vi: 'Nhà bếp', hint: 'Nấu cho bé', R: 40 }, { n: 'store', vi: 'Kho đồ', hint: 'Xem đồ trong kho', R: 48 }]) test(`vào nhà: ${room.vi} là phòng đi lại được, làm việc bên trong, bước ra cửa là ra, trong ngân sách`, async ({ page }) => {
  test.setTimeout(process.env.CI ? 300_000 : 150_000);
  await page.goto('/dino/manifest.webmanifest');
  await page.evaluate(r => localStorage.setItem('dinoNestR', JSON.stringify({ '': r })), room.R);
  await openHome(page, true);
  await page.route(/\/home\/me\//, r => r.abort());       // dựng trên máy; phần máy chủ do test Worker kiểm
  await expect.poll(async () => {
    await page.evaluate(() => { const d = window.__v2play.CHM.dbg(); Object.keys(d.H.bld).forEach(k => { d.H.bld[k] = 3; }); d.H.shelf = ['a', 'b', 'c', 'd']; d.redraw(); });
    return (await dbg(page)).blds.includes(room.n);
  }, { timeout: 30_000 }).toBe(true);
  // một phản hồi máy chủ bay dở có thể ghi đè giữa chừng nên đặt lại trạng thái cùng lúc đứng trước cửa
  await expect.poll(async () => {
    await page.evaluate(() => { const d = window.__v2play.CHM.dbg(); Object.keys(d.H.bld).forEach(k => { d.H.bld[k] = 3; }); d.redraw(); });
    await goTo(page, room.n); await page.waitForTimeout(300);
    return page.locator('#actHint').textContent();
  }, { timeout: 30_000 }).toContain('Vào ' + room.vi);
  await page.keyboard.press('KeyF');
  await expect.poll(() => dbg(page).then(d => d.inside)).toBe(room.n);
  // đứng trong phòng: có thể đi tới đồ trong phòng (không bị vật cản nhà cũ chặn) và dùng nó
  const to = (dx, dz) => page.evaluate(([n, dx, dz]) => { const H = window.__v2play, g = H.P[0].d.g.position, R = H.CHM.dbg().room[n]; g.set(R.c[0] + dx, g.y, R.c[1] + dz); }, [room.n, dx, dz]);
  await to(room.n === 'kitchen' ? -.4 : 0, room.n === 'kitchen' ? -1.6 : -.4);
  await expect(page.locator('#actHint')).toContainText(room.hint);
  // ngân sách draw call khi đang ở trong phòng
  await page.waitForTimeout(800);
  const s = await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => { const i = window.__v2play.R.info.render; r({ calls: i.calls, tris: i.triangles }); }))));
  console.log('Trong ' + room.vi, JSON.stringify(s));
  expect(s.calls).toBeLessThanOrEqual(150);
  expect(s.tris).toBeLessThanOrEqual(150_000);
  // bước qua cửa: tự ra ngoài
  await to(0, 4.6);
  await expect.poll(() => dbg(page).then(d => d.inside)).toBe(null);
});
