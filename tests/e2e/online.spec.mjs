// Flow 6: online shared island through the WebSocket relay (local wrangler Worker).
import { test, expect, assertClean } from './fixtures.mjs';
import { openGame, goMode } from './helpers.mjs';

async function toOnline(page) {
  await openGame(page);
  await goMode(page, 'online');
  await expect(page.locator('#scrOnline')).toBeVisible();
}
async function joinPublic(page, ready = false, timeout = 30_000) {
  if (!ready) await toOnline(page);
  await page.click('#mo');
  await expect(page.locator('#start')).toBeHidden({ timeout });
  await expect(page.locator('#lvl')).toHaveText(/Online/);
  await expect(page.locator('#taP')).toBeVisible();
}

test.describe.configure({ mode: 'serial', timeout: process.env.CI ? 3 * 180_000 : 180_000 }); // cùng một đảo công khai: chạy lần lượt // máy CI chậm hơn

test('two players share the public island; host leaves, the other keeps it', async ({ page: a, newPlayer }) => {
  await joinPublic(a);
  await expect(a.locator('#taPn')).toHaveText('1/10');

  const b = await newPlayer();
  await joinPublic(b);
  await expect(b.locator('#taPn')).toHaveText('2/10', { timeout: 30_000 });
  await expect(a.locator('#taPn')).toHaveText('2/10', { timeout: 30_000 });
  // Each sees the other on the leaderboard.
  const nameA = (await a.locator('#taN').textContent()).trim();
  const nameB = (await b.locator('#taN').textContent()).trim();
  await expect(a.locator('#board')).toContainText(nameB);
  await expect(b.locator('#board')).toContainText(nameA);

  // Kỹ năng và biểu cảm (dino/buff.js) đi kèm tin 'me': A thành khổng lồ và buồn, B thấy khủng long của A to ra và buồn
  const slotA = await a.evaluate(() => window.__v2play.P.findIndex(p => !p.off && !p.net));
  await a.evaluate(i => { const p = window.__v2play.P[i], B = window.__dinoBuff; B.give(p, 'big'); p.bf.t = 600; setTimeout(() => B.mood(p, 'sad'), 600); }, slotA);
  await expect.poll(() => b.evaluate(i => { const p = window.__v2play.P[i]; return p && p.bf ? p.bf.k : null; }, slotA), { timeout: 30_000 }).toBe('big');
  await expect.poll(() => b.evaluate(i => window.__v2play.P[i].d.g.scale.x, slotA), { timeout: 30_000 }).toBeGreaterThan(1.5);
  await expect.poll(() => b.evaluate(i => window.__v2play.P[i].moR, slotA), { timeout: 30_000 }).toBe('sad');

  // Host (first one in) leaves.
  await assertClean(a);
  await a.close({ runBeforeUnload: true });
  await expect(b.locator('#taPn')).toHaveText('1/10', { timeout: 30_000 });
  await expect(b.locator('#start')).toBeHidden();
  await expect(b.locator('#busy')).toBeHidden();
  await expect(b.locator('#lvl')).toHaveText(/Online/);

  // The island lives on: a newcomer finds B there.
  const c = await newPlayer();
  await joinPublic(c);
  await expect(c.locator('#taPn')).toHaveText('2/10', { timeout: 30_000 });
  await expect(b.locator('#taPn')).toHaveText('2/10', { timeout: 30_000 });
  await expect(c.locator('#board')).toContainText(nameB);
});

// The bug behind "Mạng hơi chậm, đang thử lại…" looping forever: the island's host is a phone whose tab went to
// sleep (iPhone screen off / app switched). Its WebSocket stays open but nothing answers. A newcomer must still
// get in (the relay retires the silent host after 20 s, the newcomer takes the island over), and the slow join
// is reported through window.__log with a step trail for Sentry.
test('a sleeping host does not trap a newcomer on "Mạng hơi chậm"', async ({ page: a, newPlayer }) => {
  // window.__sleep = true acts like a tab put to sleep by iOS: the socket stays open, but the page sends
  // nothing (no ping, no ack) and hears nothing.
  await a.addInitScript(() => {
    const W = window.WebSocket;
    window.WebSocket = class extends W {
      send(d) { if (!window.__sleep) super.send(d); }
      set onmessage(f) { super.onmessage = e => { if (!window.__sleep) f(e); }; }
      get onmessage() { return super.onmessage; }
      set onclose(f) { super.onclose = e => { if (!window.__sleep) f(e); }; }
      get onclose() { return super.onclose; }
    };
  });
  await joinPublic(a);
  // Chẩn đoán trên CI (job có thể bị huỷ trước khi in báo cáo): in trạng thái ra ngay
  const state = p => p.evaluate(() => ({ online: document.body.classList.contains('online'), n: (document.querySelector('#taPn') || {}).textContent,
    msg: (document.querySelector('#netMsg') || {}).textContent, busy: !(document.querySelector('#busy') || {}).hidden, logs: window.__logs })).catch(e => String(e));
  console.log('[sleep-host] A joined', JSON.stringify(await state(a)));

  // Thứ tự cố định, không phụ thuộc tốc độ máy: A còn thức (vẫn ping) tới lúc B mở kết nối đầu tiên, nên B
  // chắc chắn gặp "đảo đã có chủ"; lời xin vào (conn) của B chỉ được gửi sau khi A đã ngủ.
  const b = await newPlayer();
  await b.exposeBinding('__bFirstWs', async () => {
    await a.evaluate(() => { window.__sleep = true; });
    await b.evaluate(() => window.__aAsleep());
  });
  await b.addInitScript(() => {
    window.__logs = []; window.__log = (lv, msg, at) => window.__logs.push({ lv, msg, at });
    const asleep = new Promise(r => { window.__aAsleep = r; });
    const W = window.WebSocket; let first = true;
    window.WebSocket = class extends W {
      constructor(...x) { super(...x); if (first) { first = false; window.__bFirstWs(); } }
      send(d) { if (String(d).includes('"op":"conn"')) asleep.then(() => super.send(d)); else super.send(d); }
    };
  });
  await toOnline(b);
  // chờ máy chủ cho A nghỉ (20 s) + vài lần thử lại, máy CI chậm
  const t0 = Date.now();
  await joinPublic(b, true, 120_000).catch(async e => { console.log('[sleep-host] B failed', JSON.stringify(await state(b))); throw e; });
  console.log('[sleep-host] B joined after', Date.now() - t0, 'ms', JSON.stringify(await state(b)));
  await expect(b.locator('#taPn')).toHaveText('1/10'); // B now holds the island alone
  const logs = await b.evaluate(() => window.__logs);
  const slow = logs.find(l => l.msg === 'online: vào đảo chậm');
  expect(slow, JSON.stringify(logs)).toBeTruthy();
  expect(slow.at.as).toBe('host');
  expect(slow.at.tries).toBeGreaterThan(1);
  expect(slow.at.trail).toMatch(/join-open\d+/);
  expect(slow.at.trail).toMatch(/noack|nopeer|host-open/);
  // "taken" is the normal path for a guest, never reported as an error
  expect(logs.filter(l => l.lv === 'error'), JSON.stringify(logs)).toEqual([]);
});

// Bé khủng long nở trên đảo chung nhớ đúng mẹ (theo mã). Mẹ chưa vào đảo thì bé đứng chờ, không đi theo bé khác.
test('bé khủng long của bạn khác không đi theo mình khi vào đảo chung', async ({ page }) => {
  const snap = { v: 1, t: Date.now(), ch: 1, sh: 0, eggs: [], players: [],
    babies: [0, 1, 2].map(() => ({ pn: 'Bạn Khác', pc: 'ZZZZ-9999', kind: 'tri', col: 5, s: 0.5 })) };
  await openGame(page, '?ch=1');
  // Bé lưu kiểu cũ (không có pc, loài/màu đã bị ghi sai) mang đúng tên mình: phải bị dọn, không theo mình
  const me = (await page.locator('#kcName').textContent()).replace(/^Chào /, '').replace(/!$/, '');
  snap.babies.push({ pn: me, kind: 'rex', col: 0, s: 0.5 }, { pn: me, kind: 'rex', col: 0, s: 0.5 });
  await page.route(/^https:\/\/sync\.tway\.dev\/island\//, r => r.request().method() === 'GET'
    ? r.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*', 'content-type': 'application/json' }, body: JSON.stringify(snap) })
    : r.fallback());
  await goMode(page, 'online');
  // Đảo riêng mới tạo: không đụng đảo công khai mà test khác đang chạy song song
  await page.click('#optBtn');
  await page.click('#daoSeg button[data-k="pri"]');
  await page.click('#daoNewB');
  await page.selectOption('#daoCh', '1');
  await page.click('#daoMk');
  await expect(page.locator('#daoOut')).toBeVisible();
  await page.click('#mo');
  await expect(page.locator('#start')).toBeHidden({ timeout: 40_000 });
  await expect(page.locator('#board .brow.me')).toBeAttached({ timeout: 30_000 });
  await page.waitForTimeout(3000); // ảnh chụp đảo đã nạp xong
  // Trước đây bé mồ côi bị gán cho người đang chơi: bảng hiện "3 con" cạnh tên mình
  await expect(page.locator('#board .brow.me .kids')).toHaveCount(0);
});

// Mỗi chương một đảo chung: bé ở chương 2 không bị kéo sang chương của chủ đảo chương 1; bản đồ hiện số bạn từng chương.
test('đảo chung theo chương: hai bé khác chương ở hai đảo riêng biệt, bản đồ báo số bạn', async ({ page: a, newPlayer }) => {
  await openGame(a, '?ch=1');
  await goMode(a, 'online');
  await expect(a.locator('#optTxt')).toContainText('Đảo chung chương 1');
  await a.click('#mo');
  await expect(a.locator('#start')).toBeHidden({ timeout: 30_000 });
  await expect(a.locator('#lvl')).toHaveText('Chương 1 · Online');

  const b = await newPlayer();
  await openGame(b, '?ch=2');
  await goMode(b, 'online');
  await expect(b.locator('#optTxt')).toContainText('Đảo chung chương 2');
  await b.click('#mo');
  await expect(b.locator('#start')).toBeHidden({ timeout: 30_000 });
  await b.waitForTimeout(3000);
  await expect(b.locator('#lvl')).toHaveText('Chương 2 · Online'); // không bị kéo sang chương 1
  await expect(b.locator('#taPn')).toHaveText('1/10');
  await expect(a.locator('#taPn')).toHaveText('1/10');

  // Máy chủ đếm đúng số bạn từng đảo chương
  const rooms = await b.evaluate(() => fetch('https://sync.tway.dev/rooms', { cache: 'no-store' }).then(r => r.json()));
  expect(rooms['1']).toBeGreaterThanOrEqual(1);
  expect(rooms['2']).toBeGreaterThanOrEqual(1);
});
