// Phần phụ khi chơi: thanh trên (độ no, mục tiêu, sao), thẻ nhiệm vụ (mở/đóng/thu gọn, nhớ lựa chọn),
// đồng hồ + việc dân làng (chương 4), nút "Nói" (nhớ đã xem), và chơi online khi máy chủ đảo không tới được
// hoặc mạng rớt giữa chừng.
import { test, expect, SYNC_PORT, watchErrors, assertClean } from './fixtures.mjs';
import { openGame, startLocal, quickStartLocal, openQuestion, solve, goMode, backHome } from './helpers.mjs';
// Game v2 vẽ 3D nặng: trên máy CI cho gấp đôi thời gian.
const V2X = process.env.CI ? 2 : 1;
// Máy GitHub vẽ WebGL chậm hơn máy thường vài lần: thời gian chờ đặt riêng trong test được nhân đôi khi chạy CI.
const ciT = ms => (process.env.CI ? 2 * ms * V2X : ms);

const ORIGIN = `http://localhost:${+(process.env.E2E_WEB_PORT || 4173)}`;
const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
/** Mã đảo riêng mới cho mỗi test (4 ký tự ngẫu nhiên + "ABA" = mọi cấp, mọi chương, tối đa 10 bạn): không đụng đảo chung của online.spec. */
const daoCode = () => Array.from({ length: 4 }, () => ABC[Math.floor(Math.random() * 32)]).join('') + 'ABA';
/** Như openSolvable() của helpers nhưng chờ lâu hơn: file này chạy nhiều trang 3D song song. */
async function openSolvable(page, tries = 6) {
  for (let i = 0; i < tries; i++) {
    const pn = await openQuestion(page, 0, { timeout: process.env.CI ? 180_000 : 120_000 });
    const s = await solve(page);
    if (s.idx >= 0) return { pn, s };
    await page.keyboard.press('Digit1');
    await expect(pn.locator('.fb')).toHaveClass(/\b(ok|no)\b/);
    await pn.locator('.next:visible').click({ timeout: 2000 }).catch(() => {}); // bảng có thể đã tự đóng: không bấm F (F lúc bảng đã đóng sẽ mở việc mới)
    await expect(pn).toBeHidden({ timeout: ciT(30_000) });
  }
  throw new Error('no solvable question after ' + tries + ' tries');
}
const pct = async loc => parseFloat(await loc.evaluate(e => e.style.width));

/**
 * Lớp mạng tới sync.tway.dev có công tắc: đăng ký sau fixture nên được dùng trước (Playwright thử route mới nhất trước).
 * up: nối WebSocket tới Worker trên máy như fixture. down: 'close' = máy chủ đóng kết nối ngay (không tới được),
 * 'hang' = không bao giờ trả lời. HTTP (ảnh chụp đảo, hồ sơ) bị chặn khi down.
 */
async function netSwitch(context) {
  const st = { mode: 'up', live: new Set(), tries: 0 };
  await context.route(/^https:\/\/sync\.tway\.dev\//, r => (st.mode === 'up' ? r.fallback() : r.abort('internetdisconnected')));
  await context.routeWebSocket(/^wss:\/\/sync\.tway\.dev\//, ws => {
    st.tries++;
    if (st.mode === 'close') { ws.close({ code: 4001, reason: 'unreachable' }).catch(() => {}); return; }
    if (st.mode === 'hang') return;
    const u = new URL(ws.url());
    const up = new WebSocket(`ws://127.0.0.1:${SYNC_PORT}` + u.pathname + u.search, { headers: { origin: ORIGIN } });
    const queue = [];
    const link = { closed: false, ws, up };
    st.live.add(link);
    const end = code => { if (link.closed) return; link.closed = true; st.live.delete(link); try { up.close(); } catch {} ws.close({ code, reason: 'drop' }).catch(() => {}); };
    link.end = end;
    up.onopen = () => { for (const m of queue.splice(0)) up.send(m); };
    up.onmessage = e => { if (!link.closed) ws.send(typeof e.data === 'string' ? e.data : Buffer.from(e.data)); };
    up.onclose = e => end(e.code >= 3000 && e.code < 5000 ? e.code : 1000);
    up.onerror = () => end(4002);
    ws.onMessage(m => { if (up.readyState === 1) up.send(m); else if (up.readyState === 0) queue.push(m); });
    ws.onClose(() => { link.closed = true; st.live.delete(link); try { up.close(); } catch {} });
  });
  return {
    /** Mất mạng: mọi kết nối đang mở bị cắt, kết nối mới bị từ chối. */
    async down(mode = 'close') { st.mode = mode; await context.setOffline(true); for (const l of [...st.live]) l.end(4003); },
    async up() { st.mode = 'up'; await context.setOffline(false); },
    set(mode) { st.mode = mode; },
    get open() { return st.live.size; },
    get tries() { return st.tries; },
  };
}

async function joinDao(page, code) {
  await page.goto('/dino/?dao=' + code);
  await expect(page.locator('#scrOnline')).toBeVisible({ timeout: ciT(30_000) });
  await page.click('#mo');
  await expect(page.locator('#start')).toBeHidden({ timeout: ciT(40_000) });
  await expect(page.locator('#lvl')).toHaveText(/Online/);
  await expect(page.locator('#taP')).toBeVisible();
}

test.describe.configure({ timeout: V2X * (process.env.CI ? 3 * 180_000 : 180_000) }); // online + máy CI chậm

test('thanh trên khi chơi: độ no giảm dần, trả lời đúng thì no lên và thêm sao, chạm vào độ no thì báo', async ({ page }) => {
  await quickStartLocal(page, 1, 1);
  await expect(page.locator('#taN')).not.toHaveText('');
  await expect(page.locator('#taLv')).toHaveText(/^(Starters|Movers|Flyers)$/);
  await expect(page.locator('#taCh')).toHaveText('Ch.1 ·');
  await expect(page.locator('#taGl')).toHaveText('Trứng nở');
  await expect(page.locator('#taGv')).toHaveText('0/3');
  await expect(page.locator('#taP')).toBeHidden(); // chỉ có khi chơi online
  await expect(page.locator('#socB')).toBeHidden();

  // Trả lời đúng thì được ăn (độ no tăng) và thêm sao. Đang trả lời thì không đói thêm.
  const f = page.locator('#taF');
  expect(await pct(f)).toBeLessThanOrEqual(70); // bắt đầu 70%
  const { pn, s } = await openSolvable(page);
  const before = await pct(f), stars0 = +(await page.locator('#taS').textContent());
  await page.keyboard.press(`Digit${s.idx + 1}`);
  await expect(pn.locator('.fb')).toHaveClass(/\bok\b/);
  await expect(pn).toBeHidden({ timeout: ciT(20_000) });
  await expect.poll(() => pct(f)).toBeGreaterThan(before + 5);
  await expect.poll(async () => +(await page.locator('#taS').textContent())).toBeGreaterThan(stars0);

  // Rồi khủng long đói dần theo thời gian
  const f1 = await pct(f);
  await expect.poll(() => pct(f), { timeout: ciT(30_000) }).toBeLessThan(f1 - 0.5);

  // Chạm vào thanh độ no: lời nhắn cho biết đang no bao nhiêu
  // (Lời nhắn chỉ hiện 2,6 giây; máy CI chậm có thể bỏ lỡ lúc nó hiện, nên kiểm tra nội dung, nội dung còn giữ sau khi ẩn.)
  await page.click('#taFood');
  await expect(page.locator('#toast0')).toHaveText(/ · no \d+%$/);
});

test('thẻ nhiệm vụ: mở các bước, đóng, phím Q, chỉ đường; thu gọn được nhớ sau khi tải lại', async ({ page }) => {
  await quickStartLocal(page, 1, 1);
  const card = page.locator('#misC'), box = page.locator('#misBox'), pop = page.locator('#misP');
  await expect(card).toBeVisible();
  await expect(box).not.toHaveClass(/\bmini\b/); // máy tính: mặc định mở rộng
  await expect(page.locator('#misI')).toHaveText('🥚');
  await expect(page.locator('#misT')).toHaveText('Ấp nở trứng');
  await expect(page.locator('#misB i')).toHaveCount(3);
  await expect(page.locator('#misB i.on')).toHaveCount(0);
  await expect(page.locator('#misB small')).toHaveText('0/3');

  // Chạm thẻ: hiện các bước của chương, bước đầu đang làm
  await card.click();
  await expect(pop).toBeVisible();
  await expect(card).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('#misPT')).toHaveText('Chương 1 · Ấp nở trứng');
  await expect(page.locator('#misSt li')).toHaveCount(3);
  await expect(page.locator('#misSt li').first()).toHaveClass('cur');
  await expect(page.locator('#misSt li').first()).toContainText('Bắt mồi');
  await page.click('#misX');
  await expect(pop).toBeHidden();
  await expect(card).toHaveAttribute('aria-expanded', 'false');

  // Phím Q mở/đóng; chạm ra ngoài cũng đóng
  await page.keyboard.press('KeyQ');
  await expect(pop).toBeVisible();
  await page.keyboard.press('KeyQ');
  await expect(pop).toBeHidden();
  await page.keyboard.press('KeyQ');
  await expect(pop).toBeVisible();
  await page.mouse.click(400, 450);
  await expect(pop).toBeHidden();

  // Chỉ đường: đóng bảng và nhắc đi theo hình nón vàng
  await card.click();
  await page.click('#misGo');
  await expect(pop).toBeHidden();
  await expect(page.locator('#toast0')).toHaveText('Đi theo hình nón vàng nhé!');

  // Chạm biểu tượng: thu gọn, và lựa chọn được nhớ
  await page.click('#misI');
  await expect(box).toHaveClass(/\bmini\b/);
  await expect(page.locator('#misT')).toBeHidden();
  await expect(card).toHaveAttribute('data-n', '0/3'); // số tiến độ vẫn hiện trên biểu tượng
  expect(await page.evaluate(() => localStorage.getItem('dinoMisMini'))).toBe('1');

  await quickStartLocal(page, 1, 1);
  await expect(page.locator('#misC')).toBeVisible();
  await expect(page.locator('#misBox')).toHaveClass(/\bmini\b/);
  await page.click('#misI');
  await expect(page.locator('#misBox')).not.toHaveClass(/\bmini\b/);
  await expect(page.locator('#misT')).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('dinoMisMini'))).toBe('0');

  await quickStartLocal(page, 1, 1);
  await expect(page.locator('#misC')).toBeVisible();
  await expect(page.locator('#misBox')).not.toHaveClass(/\bmini\b/);
});

test('chương 4: đồng hồ làng chạy, việc dân làng nhờ có giờ và nghe được, mục tiêu 0/5', async ({ page }) => {
  await quickStartLocal(page, 4, 1);
  await expect(page.locator('#taCh')).toHaveText('Ch.4 ·');
  await expect(page.locator('#taGl')).toHaveText('Việc làng');
  await expect(page.locator('#taGv')).toHaveText('0/5');
  await expect(page.locator('#misT')).toHaveText('Giúp dân làng làm việc');
  await expect(page.locator('#misB i')).toHaveCount(5);

  const tm = page.locator('#tmap');
  await expect(tm).toBeVisible();
  await expect(page.locator('#misBox #tmap')).toHaveCount(1); // gắn liền dưới thẻ nhiệm vụ
  await expect(page.locator('#tmT')).toHaveText('Việc dân làng nhờ');
  await expect(page.locator('#tmN')).toHaveText('1/5');
  // Đồng hồ: kim phút quay (1 giây thật = 2 phút trong làng)
  const vm = page.locator('#tmClk #vm');
  await expect(vm).toBeVisible();
  const r0 = await vm.getAttribute('transform');
  expect(r0).toMatch(/^rotate\(\d+(\.\d+)? 22 22\)$/);
  await expect.poll(() => vm.getAttribute('transform'), { timeout: ciT(20_000) }).not.toBe(r0);

  // Việc cần làm: câu tiếng Anh có giờ, bấm "Nghe" thì đọc to đúng câu đó.
  // Việc đổi mỗi 2 tiếng trong làng (1 phút thật) nên đọc chữ và bấm cùng một lúc.
  const row = page.locator('#tmL p').first();
  await expect(row.locator('button')).toHaveText('Nghe');
  const job = await row.evaluate(r => { r.querySelector('button').click(); return r.querySelector('span').textContent.trim(); });
  expect(job).toMatch(/(o'clock|half past|quarter (past|to))/);
  await expect.poll(() => page.evaluate(() => window.__said.slice())).toContain(job);
});

test('nút "Nói" trên đảo online: mở bảng câu nói, nhớ đã xem; bạn nói thì nút báo có tin mới', async ({ page: a, context, newPlayer }) => {
  const code = daoCode();
  await joinDao(a, code);
  const soc = a.locator('#socB'), sp = a.locator('#socP');
  await expect(soc).toBeVisible();
  await expect(soc).toHaveClass(/\bnew\b/); // chưa bấm lần nào: nút có vòng sáng gọi
  expect(await a.evaluate(() => localStorage.getItem('dinoSocSeen'))).toBeNull();

  await soc.click();
  await expect(sp).toBeVisible();
  await expect(soc).toHaveAttribute('aria-expanded', 'true');
  await expect(soc).not.toHaveClass(/\bnew\b/);
  expect(await a.evaluate(() => localStorage.getItem('dinoSocSeen'))).toBe('1');
  await expect(a.locator('#socT')).toHaveText('Với cả đảo');
  await expect(a.locator('#socBody .sA')).toHaveCount(6);
  await expect(a.locator('#socBody .sP')).toHaveCount(8);
  await expect(a.locator('#socBody .sP b').first()).toHaveText('Hello!');
  await a.click('#socX');
  await expect(sp).toBeHidden();

  // Nói "Hello!": bảng đóng, máy đọc câu đó; bấm liền câu khác thì bị nhắc đợi
  await soc.click();
  await a.locator('#socBody .sP', { hasText: 'Hello!' }).click();
  await expect(sp).toBeHidden();
  await expect.poll(() => a.evaluate(() => window.__said.slice())).toContain('Hello!');
  // Bấm dồn dập hai câu liền (trong cùng một khoảnh khắc): câu thứ hai bị nhắc đợi, không gửi
  await expect(sp).toBeHidden();
  await a.waitForTimeout(1600);
  const said0 = await a.evaluate(() => window.__said.length);
  await a.evaluate(() => {
    const tap = () => document.querySelector('#socB').click();
    tap(); document.querySelectorAll('#socBody .sP')[1].click(); // "Help me!"
    tap(); document.querySelectorAll('#socBody .sP')[2].click(); // "Wait for me!"
  });
  await expect(a.locator('#toast0')).toHaveText('Đợi một chút rồi bấm tiếp nhé.');
  await expect(sp).toBeVisible(); // câu bị chặn: bảng vẫn mở để bấm lại
  await expect.poll(() => a.evaluate(() => window.__said.slice())).toContain('Help me!');
  expect(await a.evaluate(n => window.__said.slice(n), said0)).not.toContain('Wait for me!');
  await a.click('#socX');

  // Bạn thứ hai (máy khác, chưa từng mở) nói "Hello!": nút của A báo có tin (chấm đỏ)
  const b = await newPlayer();
  await joinDao(b, code);
  await expect(a.locator('#taPn')).toHaveText('2/10', { timeout: ciT(30_000) });
  await expect(b.locator('#socB')).toHaveClass(/\bnew\b/);
  await expect(soc).not.toHaveClass(/\bping\b/);
  await b.click('#socB');
  await b.locator('#socBody .sP', { hasText: 'Hello!' }).click();
  await expect(soc).toHaveClass(/\bping\b/, { timeout: ciT(30_000) });

  // A đóng trang rồi mở lại (cùng máy) và vào đảo: nút không còn vòng sáng "mới"
  await assertClean(a);
  await a.close({ runBeforeUnload: true });
  const a2 = await context.newPage();
  watchErrors(a2);
  await joinDao(a2, code);
  await expect(a2.locator('#socB')).toBeVisible();
  await expect(a2.locator('#socB')).not.toHaveClass(/\bnew\b/);
  await assertClean(a2);
});

test('máy chủ đảo không tới được: báo lỗi rõ, thử lại được, có mạng lại thì vào đảo', async ({ page, context }) => {
  const net = await netSwitch(context);
  const code = daoCode();
  await page.goto('/dino/?dao=' + code);
  await expect(page.locator('#scrOnline')).toBeVisible({ timeout: ciT(30_000) });
  net.set('close');
  await page.click('#mo');
  await expect(page.locator('#netMsg')).toHaveText('Chưa vào được đảo (network). Kiểm tra mạng rồi bấm Vào đảo lần nữa nhé.', { timeout: ciT(30_000) });
  await expect(page.locator('#busy')).toBeHidden();
  await expect(page.locator('#start')).toBeVisible();
  await expect(page.locator('#scrOnline')).toBeVisible();
  await expect(page.locator('#mo')).toBeEnabled();

  // Thử lại khi vẫn mất mạng: vẫn báo, không kẹt
  await page.click('#mo');
  await expect(page.locator('#netMsg')).toHaveText(/^Chưa vào được đảo/, { timeout: ciT(30_000) });
  await expect(page.locator('#busy')).toBeHidden();

  // Có mạng lại: bấm Vào đảo là vào
  net.set('up');
  await page.click('#mo');
  await expect(page.locator('#start')).toBeHidden({ timeout: ciT(40_000) });
  await expect(page.locator('#lvl')).toHaveText(/Online/);
  await expect(page.locator('#taPn')).toHaveText('1/10');
  await expect(page.locator('#netMsg')).toHaveText('');
});

test('máy chủ không trả lời: sau 12 giây màn chờ tự đóng, báo lỗi rõ, vẫn chơi một máy được', async ({ page, context }) => {
  const net = await netSwitch(context);
  net.set('hang');
  await openGame(page);
  await goMode(page, 'online');
  await page.click('#mo');
  await expect(page.locator('#busy')).toBeVisible();
  await expect(page.locator('#busyTxt')).toHaveText('Đang tìm đảo của các bạn…');
  // Kết nối treo quá 12 giây thì game tự bỏ (CFPeer hết giờ), đóng màn chờ và báo lỗi ở màn Online.
  await expect(page.locator('#busy')).toBeHidden({ timeout: ciT(30_000) });
  await expect(page.locator('#netMsg')).toHaveText(/^Chưa vào được đảo .*Kiểm tra mạng rồi bấm Vào đảo lần nữa nhé\.$/);
  await expect(page.locator('#scrOnline')).toBeVisible();
  await expect(page.locator('#mo')).toBeEnabled();
  // Không có mạng vẫn chơi một máy bình thường
  await backHome(page);
  await goMode(page, 'local');
  await startLocal(page, { players: 1 });
  await expect(page.locator('#lvl')).toHaveText('Chương 1 · 1 người');
  await expect(page.locator('#socB')).toBeHidden();
});

test('mất mạng giữa ván online: báo đang nối lại, vẫn ở trong đảo, có thử nối lại', async ({ page: a, context }) => {
  const net = await netSwitch(context);
  await joinDao(a, daoCode());
  await expect(a.locator('#taPn')).toHaveText('1/10');
  await expect.poll(() => net.open).toBeGreaterThan(0);
  const tries0 = net.tries;

  await net.down('close');
  await expect(a.locator('#toast0')).toHaveText('Mạng chập chờn, đang nối lại…', { timeout: ciT(30_000) });
  await expect.poll(() => net.tries, { timeout: ciT(30_000) }).toBeGreaterThan(tries0); // có thử nối lại
  // Vẫn ở trong đảo, không văng ra màn đầu, không màn chờ che game, vẫn đi lại được
  await expect(a.locator('#start')).toBeHidden();
  await expect(a.locator('#busy')).toBeHidden();
  await expect(a.locator('#lvl')).toHaveText(/Online/);
  await net.up();
});

// Chúa đảo mất mạng vài giây: becomeHost thử lại (giãn dần) và nghe sự kiện 'online', nên tự giữ lại đảo.
test('mất mạng giữa ván online rồi có mạng lại: tự nối lại, bạn mới vào thấy chúa đảo', async ({ page: a, context, newPlayer }) => {
  const net = await netSwitch(context);
  const code = daoCode();
  await joinDao(a, code);
  await expect.poll(() => net.open).toBeGreaterThan(0);
  await net.down('close');
  await expect(a.locator('#toast0')).toHaveText('Mạng chập chờn, đang nối lại…', { timeout: ciT(30_000) });
  await a.waitForTimeout(3000); // mất mạng vài giây
  await net.up();
  await expect.poll(() => net.open, { timeout: process.env.CI ? 60_000 : 25_000 }).toBeGreaterThan(0);
  const b = await newPlayer();
  await joinDao(b, code);
  await expect(b.locator('#taPn')).toHaveText('2/10', { timeout: ciT(30_000) });
  await expect(a.locator('#taPn')).toHaveText('2/10', { timeout: ciT(30_000) });
});
