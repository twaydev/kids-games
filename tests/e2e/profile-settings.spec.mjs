// Flow: thẻ bé ở trang đầu (lời chào có tên, nút hồ sơ mở mã khôi phục và ô đổi bé), lấy lại hồ sơ bằng mã qua Worker /player,
// và các cài đặt: đồ họa, âm thanh, cấp độ, cách kết nối, hộp xác nhận của menu ⋯.
import { test, expect, SYNC_PORT } from './fixtures.mjs';
import { openGame, startLocal, quickStartLocal, openSolvable, frames, goMode, backHome } from './helpers.mjs';
// Game v2 vẽ 3D nặng: trên máy CI cho gấp đôi thời gian.
const V2X = process.env.CI ? 2 : 1;
// Máy GitHub vẽ WebGL chậm hơn máy thường vài lần: thời gian chờ đặt riêng trong test được nhân đôi khi chạy CI.
const ciT = ms => (process.env.CI ? 2 * ms * V2X : ms);

const SLOW = !!process.env.CI;
// Mỗi cú bấm trong game 3D (vẽ WebGL bằng CPU) mất vài giây khi máy bận; máy CI còn chậm hơn.
test.describe.configure({ timeout: V2X * (SLOW ? 3 * 180_000 : 180_000) });
// Mã bé: 8 ký tự trong bảng CODE_AB của game (không có I, L, O, 0, 1), gạch sau 4 ký tự.
const CODE_RE = /^[A-HJKMNP-Z2-9]{4}-[A-HJKMNP-Z2-9]{4}$/;

const kidCode = async page => (await page.locator('#kcCode').textContent()).trim();
const savedPl = page => page.evaluate(() => JSON.parse(localStorage.getItem('dinoPl')));

/** Hồ sơ bé đang nằm trên Worker (đọc thẳng từ wrangler trên máy, không qua trang). */
async function cloudProf(code) {
  const r = await fetch(`http://127.0.0.1:${SYNC_PORT}/player/${encodeURIComponent(code)}`, { cache: 'no-store' });
  return r.ok ? r.json() : null;
}

/** Menu ⋯ -> một mục; trả về hộp xác nhận nếu mục đó mở hộp. */
async function menu(page, id) {
  await page.click('#more');
  await expect(page.locator('#menu')).toBeVisible();
  await page.click('#' + id);
}

/** Menu ⋯ -> "Về màn hình chính" -> "Về ngay": game lưu (cả lên mạng) rồi mở lại trang đầu. */
async function goHomeConfirmed(page) {
  await menu(page, 'goHome');
  await expect(page.locator('#cfmOv')).toBeVisible();
  await page.click('#cfmOk');
  await expect(page.locator('#start')).toBeVisible({ timeout: ciT(40_000) });
  await expect(page.locator('#scrHome')).toBeVisible();
  await expect(page.locator('#load')).toHaveCount(0, { timeout: ciT(30_000) });
}

/** Nút hồ sơ -> nhập mã -> Enter. */
async function claim(page, raw) {
  if (await page.locator('#kcIn').isHidden()) await page.click('#kcSw');
  await expect(page.locator('#kcInp')).toBeFocused();
  await page.fill('#kcInp', '');
  await page.locator('#kcInp').pressSequentially(raw);
  await page.keyboard.press('Enter');
}

test('kid card: auto name and code, rename + level + look persist across reload and show in game', async ({ page }) => {
  await openGame(page);
  // Bé mới: có tên tự động (tối đa 10 ký tự), mã khôi phục đúng dạng; thẻ chào bé bằng tên.
  const name0 = (await page.locator('#kcWho').textContent()).trim();
  expect([...name0].length).toBeGreaterThan(0);
  expect([...name0].length).toBeLessThanOrEqual(10);
  const code = await kidCode(page);
  expect(code).toMatch(CODE_RE);
  await expect(page.locator('#kcName')).toHaveText(`Chào ${name0}!`);
  expect((await savedPl(page))[0]).toMatchObject({ code, name: name0 });

  // Đổi tên ở màn "Một máy": tên dài bị cắt còn 10 ký tự, thẻ bé ở trang đầu đổi theo.
  await goMode(page, 'local');
  const nm = page.locator('#pl0 input.nm');
  await nm.fill('Bánh Bao Nhỏ Xinh');
  await expect(nm).toHaveValue('Bánh Bao N');
  await nm.fill('Na Na');
  // Xoá trắng tên rồi rời ô: game tự đặt lại một tên, không để bé không tên.
  await nm.fill('');
  await page.locator('#pl0 .lv button[data-l="movers"]').click();
  await expect(nm).not.toHaveValue('');
  await nm.fill('Na Na');
  await page.locator('#pl0 .kinds button[data-k="tri"]').click();
  await page.locator('#pl0 .sw button[data-c="2"]').click();
  await expect(page.locator('#pl0 .lv button[data-l="movers"]')).toHaveClass(/\bon\b/);
  await backHome(page);
  await expect(page.locator('#kcName')).toHaveText('Chào Na Na!');

  // Tải lại: cùng bé, cùng mã, cùng tên/cấp/loài/màu.
  await page.reload();
  await expect(page.locator('#load')).toHaveCount(0, { timeout: ciT(30_000) });
  await expect(page.locator('#kcName')).toHaveText('Chào Na Na!');
  await expect(page.locator('#kcCode')).toHaveText(code);
  await goMode(page, 'local');
  await expect(nm).toHaveValue('Na Na');
  await expect(page.locator('#pl0 .lv button.on')).toHaveAttribute('data-l', 'movers');
  await expect(page.locator('#pl0 .kinds button.on')).toHaveAttribute('data-k', 'tri');
  await expect(page.locator('#pl0 .sw button.on')).toHaveAttribute('data-c', '2');
  expect((await savedPl(page))[0]).toMatchObject({ code, name: 'Na Na', lv: 'movers', kind: 'tri', col: 2 });

  // Vào chơi: thanh trên cùng hiện đúng tên và cấp độ của bé.
  await startLocal(page, { players: 1 });
  await expect(page.locator('#taN')).toHaveText('Na Na');
  await expect(page.locator('#taLv')).toHaveText('Movers');
});

test('profile button: short, malformed and unknown codes show an error and keep the current kid', async ({ page }) => {
  await openGame(page);
  const code = await kidCode(page);
  const name = (await page.locator('#kcWho').textContent()).trim();

  await expect(page.locator('#kcIn')).toBeHidden();
  await page.click('#kcSw');
  await expect(page.locator('#kcIn')).toBeVisible();
  await expect(page.locator('#kcSw')).toHaveAttribute('aria-expanded', 'true');

  // Quá ngắn: báo ngay, không hỏi mạng.
  await claim(page, 'ab12');
  await expect(page.locator('#kcInp')).toHaveValue('AB12');
  await expect(page.locator('#kcMsg')).toHaveText('Mã cần đủ 8 chữ hoặc số, ví dụ 7F3A-K9QD.');
  await expect(page.locator('#kcMsg')).toHaveClass(/\bbad\b/);

  // Ký tự lạ bị bỏ, chữ thường thành chữ hoa, tự thêm gạch. Mã đúng dạng nhưng không có trên Worker.
  const unknown = 'ZZZZ-ZZZ9';
  const reqs = [];
  page.on('request', r => { if (r.url().includes('/player/')) reqs.push(r.method() + ' ' + r.url()); });
  await claim(page, unknown.toLowerCase().replace('-', ' .'));
  await expect(page.locator('#kcInp')).toHaveValue(unknown);
  await expect(page.locator('#kcMsg')).toHaveText(`Không tìm thấy mã ${unknown}. Kiểm tra lại từng chữ nhé.`);
  await expect(page.locator('#kcMsg')).toHaveClass(/\bbad\b/);
  expect(reqs).toEqual([`GET https://sync.tway.dev/player/${unknown}`]);
  // Bé hiện tại không đổi, ô nhập vẫn mở để sửa mã.
  await expect(page.locator('#kcWho')).toHaveText(name);
  await expect(page.locator('#kcCode')).toHaveText(code);
  await expect(page.locator('#kcIn')).toBeVisible();
  expect((await savedPl(page))[0].code).toBe(code);

  // Bấm nút hồ sơ lần nữa thu ô nhập lại.
  await page.click('#kcSw');
  await expect(page.locator('#kcIn')).toBeHidden();
  await expect(page.locator('#kcSw')).toHaveAttribute('aria-expanded', 'false');
});

test('kid code round-trip: stars earned on one device come back on another device', async ({ page: a, newPlayer }) => {
  test.setTimeout(V2X * (SLOW ? 600_000 : 360_000));
  // --- Máy A: bé "Tí Đô" (Ba sừng) trả lời đúng một câu, rồi về trang đầu (game lưu hồ sơ lên mạng).
  await openGame(a);
  const codeA = await kidCode(a);
  await goMode(a, 'local');
  await a.locator('#pl0 input.nm').fill('Tí Đô');
  await a.locator('#pl0 .kinds button[data-k="tri"]').click();
  await startLocal(a, { players: 1 });
  await expect(a.locator('#taS')).toHaveText('0');
  const { pn, s } = await openSolvable(a);
  await a.keyboard.press(`Digit${s.idx + 1}`);
  await expect(pn.locator('.fb')).toHaveClass(/\bok\b/);
  await expect(pn).toBeHidden({ timeout: ciT(20_000) });
  await expect.poll(async () => +(await a.locator('#taS').textContent())).toBeGreaterThan(0);
  const starsA = +(await a.locator('#taS').textContent());
  await goHomeConfirmed(a);
  await expect.poll(async () => (await cloudProf(codeA))?.stars, { timeout: ciT(20_000) }).toBe(starsA);
  expect(await cloudProf(codeA)).toMatchObject({ v: 1, code: codeA, name: 'Tí Đô', kind: 'tri' });

  // --- Máy B (trình duyệt khác, localStorage trống): nhập mã của Tí Đô (chữ thường, không gạch).
  const b = await newPlayer();
  await openGame(b);
  const codeB = await kidCode(b);
  expect(codeB).not.toBe(codeA);
  // Ô nhập tự viết hoa và thêm gạch; kiểm tra trước khi bấm Enter (lấy lại xong thì ô bị xoá).
  await b.click('#kcSw');
  await b.locator('#kcInp').pressSequentially(codeA.replace('-', '').toLowerCase());
  await expect(b.locator('#kcInp')).toHaveValue(codeA);
  await b.keyboard.press('Enter');
  await expect(b.locator('#kcMsg')).toHaveText(`Đã lấy lại hồ sơ của Tí Đô (${starsA} sao).`);
  await expect(b.locator('#kcMsg')).not.toHaveClass(/\bbad\b/);
  await expect(b.locator('#kcName')).toHaveText('Chào Tí Đô!');
  await expect(b.locator('#kcCode')).toHaveText(codeA);
  await expect(b.locator('#kcIn')).toBeHidden(); // tự thu lại sau ~1,6 giây
  await expect(b.locator('#kcSw')).toHaveAttribute('aria-expanded', 'false');
  expect((await savedPl(b))[0]).toMatchObject({ code: codeA, name: 'Tí Đô', kind: 'tri' });
  // Vào chơi ở máy B: vẫn là Ba sừng, sao cũ còn nguyên, game chào đúng tên.
  await goMode(b, 'local');
  await expect(b.locator('#pl0 .kinds button.on')).toHaveAttribute('data-k', 'tri');
  await startLocal(b, { players: 1 });
  await expect(b.locator('#taN')).toHaveText('Tí Đô');
  await expect(b.locator('#taS')).toHaveText(String(starsA));
  await expect(b.locator('#toast0')).toContainText('Chào Tí Đô! Sao và túi đồ của bạn vẫn còn nguyên.');
});

test('switching between two kids by code: each kid keeps their own name, level and dinosaur', async ({ page: a, newPlayer }) => {
  test.setTimeout(V2X * (SLOW ? 600_000 : 360_000));
  // Hai bé, mỗi bé chơi ở một máy rồi về trang đầu (hồ sơ được lưu lên mạng).
  const setUp = async (p, name, lv, kind) => {
    await openGame(p);
    const code = await kidCode(p);
    await goMode(p, 'local');
    await p.locator('#pl0 input.nm').fill(name);
    await p.locator(`#pl0 .lv button[data-l="${lv}"]`).click();
    await p.locator(`#pl0 .kinds button[data-k="${kind}"]`).click();
    await startLocal(p, { players: 1 });
    await expect(p.locator('#taN')).toHaveText(name);
    await goHomeConfirmed(p);
    await expect.poll(async () => (await cloudProf(code))?.name, { timeout: ciT(20_000) }).toBe(name);
    return code;
  };
  const b = await newPlayer();
  const [codeA, codeB] = await Promise.all([setUp(a, 'Su Su', 'starters', 'long'), setUp(b, 'Bin', 'flyers', 'raptor')]);

  // Máy A đổi sang bé Bin.
  await claim(a, codeB);
  await expect(a.locator('#kcMsg')).toHaveText('Đã lấy lại hồ sơ của Bin.');
  await expect(a.locator('#kcName')).toHaveText('Chào Bin!');
  await expect(a.locator('#kcCode')).toHaveText(codeB);
  await expect(a.locator('#kcIn')).toBeHidden();
  await goMode(a, 'local');
  await expect(a.locator('#pl0 input.nm')).toHaveValue('Bin');
  await expect(a.locator('#pl0 .lv button.on')).toHaveAttribute('data-l', 'flyers');
  await expect(a.locator('#pl0 .kinds button.on')).toHaveAttribute('data-k', 'raptor');

  // Rồi đổi lại bé Su Su: mọi thứ của Su Su quay về, không lẫn với Bin.
  await backHome(a);
  await claim(a, codeA);
  await expect(a.locator('#kcMsg')).toHaveText('Đã lấy lại hồ sơ của Su Su.');
  await expect(a.locator('#kcName')).toHaveText('Chào Su Su!');
  await expect(a.locator('#kcCode')).toHaveText(codeA);
  await goMode(a, 'local');
  await expect(a.locator('#pl0 input.nm')).toHaveValue('Su Su');
  await expect(a.locator('#pl0 .lv button.on')).toHaveAttribute('data-l', 'starters');
  await expect(a.locator('#pl0 .kinds button.on')).toHaveAttribute('data-k', 'long');
  expect((await savedPl(a))[0]).toMatchObject({ code: codeA, name: 'Su Su', lv: 'starters', kind: 'long' });
  // Cả hai hồ sơ vẫn nằm riêng trong máy A.
  const profs = await a.evaluate(cs => cs.map(c => JSON.parse(localStorage.getItem('dinoProf:' + c))), [codeA, codeB]);
  expect(profs[0]).toMatchObject({ code: codeA, name: 'Su Su', lv: 'starters', kind: 'long' });
  expect(profs[1]).toMatchObject({ code: codeB, name: 'Bin', lv: 'flyers', kind: 'raptor' });
});

test('menu confirm dialog: "Quay lại", Escape and the backdrop cancel; "Về ngay" saves and goes home', async ({ page }) => {
  await quickStartLocal(page, 1, 1);
  const dlg = page.locator('#cfmOv');

  await menu(page, 'goHome');
  await expect(dlg).toBeVisible();
  await expect(page.locator('#menu')).toBeHidden();
  await expect(page.locator('#cfmT')).toHaveText('Về màn hình chính?');
  await expect(page.locator('#cfmM')).toHaveText('Tiến độ đã được lưu. Lúc nào cũng chơi tiếp được.');
  await expect(page.locator('#cfmOk')).toHaveText('Về ngay');
  await expect(page.locator('#cfmNo')).toBeFocused();

  // 1) "Quay lại": hộp đóng, vẫn đang chơi.
  await page.click('#cfmNo');
  await expect(dlg).toBeHidden();
  await frames(page, 3);
  await expect(page.locator('#start')).toBeHidden();
  await expect(page.locator('#busy')).toBeHidden();

  // 2) Escape.
  await menu(page, 'goHome');
  await expect(dlg).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dlg).toBeHidden();

  // 3) Chạm ra ngoài hộp (nền mờ).
  await menu(page, 'goHome');
  await expect(dlg).toBeVisible();
  await dlg.click({ position: { x: 8, y: 8 } });
  await expect(dlg).toBeHidden();
  await frames(page, 3);
  await expect(page.locator('#start')).toBeHidden();

  // 4) "Về ngay": về trang đầu, đảo đã được lưu nên có "Chơi tiếp".
  await goHomeConfirmed(page);
  expect(await page.evaluate(() => !!localStorage.getItem((k=>k+':'+(p=>k.startsWith('dinoSave:duo')?p[0].code+'+'+p[1].code:p[0].code)(JSON.parse(localStorage.getItem('dinoPl'))))('dinoSave:solo')))).toBe(true);
  await goMode(page, 'local');
  await page.click('#seg button[data-n="1"]');
  await expect(page.locator('#mResume')).toBeVisible();
  await expect(page.locator('#mResume')).toContainText('Chơi tiếp');
});

test('menu: graphics quality persists across "Tải lại màn chơi", sound toggles on and off', async ({ page }) => {
  await quickStartLocal(page, 1, 1);
  // Fixture chọn sẵn "Thấp" (dinoQm=low).
  await page.click('#more');
  await expect(page.locator('#qlt .lb')).toHaveText('Đồ họa: Thấp');
  await page.click('#qlt');
  await expect(page.locator('#qlt .lb')).toHaveText('Đồ họa: Cao');
  expect(await page.evaluate(() => localStorage.getItem('dinoQm'))).toBe('high');

  await expect(page.locator('#snd .lb')).toHaveText('Âm thanh: Bật');
  await expect(page.locator('#snd')).toHaveClass(/\bon\b/);
  await page.click('#snd');
  await expect(page.locator('#snd .lb')).toHaveText('Âm thanh: Tắt');
  await expect(page.locator('#snd')).not.toHaveClass(/\bon\b/);
  await page.click('#snd');
  await expect(page.locator('#snd .lb')).toHaveText('Âm thanh: Bật');

  // "Tải lại màn chơi" cũng hỏi lại; "Tải lại" mở lại đúng chương, đồ họa vẫn là "Cao".
  await page.click('#reGame');
  await expect(page.locator('#cfmOv')).toBeVisible();
  await expect(page.locator('#cfmT')).toHaveText('Tải lại màn chơi?');
  await expect(page.locator('#cfmOk')).toHaveText('Tải lại');
  await page.click('#cfmOk');
  await expect(page.locator('#busy')).toBeVisible();
  await page.waitForURL(/\/dino\//);
  await expect(page.locator('#load')).toHaveCount(0, { timeout: ciT(30_000) });
  await expect(page.locator('#start')).toBeHidden({ timeout: ciT(30_000) });
  await expect(page.locator('#lvl')).toHaveText('Chương 1 · 1 người');
  await page.click('#more');
  await expect(page.locator('#qlt .lb')).toHaveText('Đồ họa: Cao');
  // Thấp → Cao → Rất cao → Thấp (về "Thấp" cho máy CI đỡ nặng) và vẫn lưu đúng.
  await page.click('#qlt');
  await expect(page.locator('#qlt .lb')).toHaveText('Đồ họa: Rất cao');
  expect(await page.evaluate(() => localStorage.getItem('dinoQm'))).toBe('ultra');
  await page.click('#qlt');
  await expect(page.locator('#qlt .lb')).toHaveText('Đồ họa: Thấp');
  expect(await page.evaluate(() => localStorage.getItem('dinoQm'))).toBe('low');
});

test('online options: connection mode (Internet / cùng wifi) persists across reload', async ({ page }) => {
  await openGame(page);
  await goMode(page, 'online');
  await expect(page.locator('#optTxt')).toHaveText('Đảo chung chương 1 · qua Internet');
  await expect(page.locator('#optBox')).toBeHidden();
  await page.click('#optBtn');
  await expect(page.locator('#optBox')).toBeVisible();
  await expect(page.locator('#optBtn')).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('#netSeg button.on')).toHaveAttribute('data-n', 'cf');
  await expect(page.locator('#netNote')).toContainText('Chạy được với mọi mạng');

  // Đổi sang "Cùng wifi": game tải lại thẳng vào màn chơi nhiều máy, tuỳ chọn mở sẵn.
  await page.click('#netSeg button[data-n="lan"]');
  await expect(page.locator('#scrOnline')).toBeVisible({ timeout: ciT(30_000) });
  await expect(page.locator('#load')).toHaveCount(0, { timeout: ciT(30_000) });
  await expect(page.locator('#optTxt')).toHaveText('Đảo chung chương 1 · cùng wifi');
  await expect(page.locator('#optBox')).toBeVisible();
  await expect(page.locator('#netSeg button.on')).toHaveAttribute('data-n', 'lan');
  await expect(page.locator('#netNote')).toContainText('chung một mạng wifi');
  expect(await page.evaluate(() => localStorage.getItem('dinoNet'))).toBe('lan');

  // Mở lại game từ đầu: vẫn nhớ "cùng wifi".
  await openGame(page);
  await goMode(page, 'online');
  await expect(page.locator('#optTxt')).toHaveText('Đảo chung chương 1 · cùng wifi');
  await expect(page.locator('#optBox')).toBeVisible();

  // Đổi về Internet.
  await page.click('#netSeg button[data-n="cf"]');
  await expect(page.locator('#scrOnline')).toBeVisible({ timeout: ciT(30_000) });
  await expect(page.locator('#load')).toHaveCount(0, { timeout: ciT(30_000) });
  await expect(page.locator('#optTxt')).toHaveText('Đảo chung chương 1 · qua Internet');
  expect(await page.evaluate(() => localStorage.getItem('dinoNet'))).toBe('cf');
});

test('profile upload refused (429: server allows one write per 10 s): the game sends it again after reload, stars reach the cloud', async ({ page }) => {
  test.setTimeout(V2X * (SLOW ? 600_000 : 240_000));
  let blocking = true, refused = 0;
  // Máy chủ thật trả 429 khi hai lần ghi hồ sơ cách nhau dưới 10 giây. Ở đây từ chối mọi lần ghi cho tới khi về trang đầu.
  await page.route(/\/player\/[\w%-]+$/, route => {
    if (route.request().method() === 'PUT' && blocking) { refused++; return route.fulfill({ status: 429, body: 'slow down' }); }
    return route.fallback();
  });
  await openGame(page);
  const code = await kidCode(page);
  await goMode(page, 'local');
  await startLocal(page, { players: 1 });
  const { pn, s } = await openSolvable(page);
  await page.keyboard.press(`Digit${s.idx + 1}`);
  await expect(pn.locator('.fb')).toHaveClass(/\bok\b/);
  await expect.poll(async () => +(await page.locator('#taS').textContent())).toBeGreaterThan(0);
  const stars = +(await page.locator('#taS').textContent());
  await goHomeConfirmed(page); // game lưu và gửi hồ sơ, bị từ chối
  expect(refused).toBeGreaterThan(0);
  expect(await cloudProf(code)).toBeNull();
  blocking = false;
  // Mở lại trang đầu: hồ sơ chưa gửi được (cờ dinoProfDirty) được gửi lại.
  await expect.poll(async () => (await cloudProf(code))?.stars, { timeout: ciT(45_000) }).toBe(stars);
  await expect.poll(() => page.evaluate(c => localStorage.getItem('dinoProfDirty:' + c), code)).toBeNull();
});
