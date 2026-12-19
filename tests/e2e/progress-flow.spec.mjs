// Hoàn thành chương: màn kết thúc (tiêu đề, sao, huy hiệu, câu cần ôn), mở khoá chương sau, "Sang chương",
// "Về bản đồ", "Chơi tiếp" + về màn hình chính, giấy khen chương 10 (in/đóng), thống kê trên /dino/progress.
//
// Thắng một chương thật trong Chromium vẽ bằng CPU mất rất lâu, nên test dựng sẵn đảo đã lưu đúng như game tự lưu
// (localStorage dinoSave:solo|duo[:cN], xem localWorld/restoreLocal) rồi bấm "Chơi tiếp":
// - chương 1: khủng long con gần lớn (s 0.75). Trả lời đúng một câu cho ăn (+0.06, tối đa 0.8) là đủ lớn -> thắng thật.
// - các test khác: con đã lớn hẳn (0.8) / Rồng lửa đã thua 3 vòng, nên màn kết thúc hiện ngay khi vào lại đảo.
import { test, expect } from './fixtures.mjs';
import { openGame, startLocal, openQuestion, solve, panel, frames, goMode, MAXCH } from './helpers.mjs';
// Game v2 vẽ 3D nặng: trên máy CI cho gấp đôi thời gian.
const V2X = process.env.CI ? 2 : 1;

// Đảo một máy lưu theo mã bé: khoá dinoSave:solo|duo[:cN] thêm ':<mã bé>' (hai người: '<mã 1>+<mã 2>')
const ls = (page, k) => page.evaluate(k => JSON.parse(localStorage.getItem(k.startsWith('dinoSave:') ? (k=>k+':'+(p=>k.startsWith('dinoSave:duo')?p[0].code+'+'+p[1].code:p[0].code)(JSON.parse(localStorage.getItem('dinoPl'))))(k) : k) || 'null'), k);
const players = page => ls(page, 'dinoPl');
// Mở lại trang (đổi chương, về bản đồ/màn hình chính) trên máy CI chậm lâu hơn nhiều.
const RELOAD = process.env.CI ? 90_000 : 30_000;
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Đảo đã lưu của chế độ một máy, đúng dạng localWorld(). babies: [[người, độ lớn], ...] (trứng 0,1,2… ở tổ đầu tiên). */
function seedSave(page, { key = 'dinoSave:solo', ch = 1, babies = [], dr, sh = 0 } = {}) {
  const save = {
    v: 1, t: Date.now(), ch, sh, won: false,
    babies: babies.map(([pi, s], ei) => ({ ei, pi, kind: 'rex', col: pi, s })),
    ...(dr ? { dr } : {}),
  };
  return page.evaluate(([k, v]) => localStorage.setItem((k=>k+':'+(p=>k.startsWith('dinoSave:duo')?p[0].code+'+'+p[1].code:p[0].code)(JSON.parse(localStorage.getItem('dinoPl'))))(k), JSON.stringify(v)), [key, save]);
}

/**
 * Bé trả lời câu đang mở. wrong: cố tình chọn sai. Câu nói (Mầm) thì chuyển sang "Không dùng micro" và xếp câu đúng.
 * Trả về 'ok' | 'no'.
 */
async function answer(page, pn, wrong) {
  if (!(await pn.locator('.opts button').first().isVisible().catch(() => false))) {
    const text = (await pn.locator('.qtext').textContent()).trim();
    if (await pn.locator('.swap').isVisible()) await pn.locator('.swap').click();
    await pn.locator('.rd').click();
    for (const w of text.split(' ')) await pn.locator('.pool .chip', { hasText: w }).filter({ hasText: new RegExp('^' + esc(w) + '$') }).first().click();
    await expect(pn.locator('.fb')).toHaveClass(/\bok\b/);
    await pn.locator('.next:visible').click({ timeout: 2000 }).catch(() => {}); // bảng tự đóng sau pháo hoa
    return 'ok';
  }
  const s = await solve(page);
  const n = s.opts.length;
  const pickIdx = s.idx < 0 ? 0 : wrong ? (s.idx + 1) % n : s.idx;
  await page.keyboard.press(`Digit${pickIdx + 1}`);
  await expect(pn.locator('.fb')).toHaveClass(/\b(ok|no)\b/);
  const res = /\bok\b/.test(await pn.locator('.fb').getAttribute('class')) ? 'ok' : 'no';
  await pn.locator('.next:visible').click({ timeout: 2000 }).catch(() => {}); // bảng có thể đã tự đóng: không bấm F (F lúc bảng đã đóng sẽ mở việc mới)
  return res;
}

/** Chơi (đi tìm việc, trả lời) cho tới khi màn kết thúc chương hiện. wrongFirst: câu đầu tiên cố tình trả lời sai. */
async function playToEnd(page, { wrongFirst = false } = {}) {
  const end = page.locator('#end'), pn = panel(page);
  let wrongLeft = wrongFirst ? 1 : 0;
  for (let i = 0; i < 12; i++) {
    if (await end.isVisible()) return;
    if (!(await pn.isVisible())) {
      // Câu đúng tự đóng bảng rồi mới cho ăn; chờ vài khung hình để vòng lặp game kịp xét thắng.
      await frames(page, 4);
      if (await end.isVisible()) return;
      await openQuestion(page);
    }
    const cls = (await pn.locator('.fb').getAttribute('class')) || '';
    if (/\b(ok|no)\b/.test(cls)) { // đang hiện kết quả câu trước
      await pn.locator('.next:visible').click({ timeout: 2000 }).catch(() => {}); // bảng có thể đã tự đóng: không bấm F (F lúc bảng đã đóng sẽ mở việc mới)
      await expect(pn.or(end).first()).toBeVisible();
      await frames(page, 2);
      continue;
    }
    const r = await answer(page, pn, wrongLeft > 0);
    if (wrongLeft && r === 'no') wrongLeft--;
    await expect.poll(async () => (await end.isVisible()) || !(await pn.isVisible()) || !/\b(ok|no)\b/.test((await pn.locator('.fb').getAttribute('class')) || ''), { timeout: RELOAD }).toBe(true);
  }
  await expect(end).toBeVisible();
}

test('chương 1 chơi thật: sai một câu, đúng một câu cho con lớn -> màn kết thúc đúng, mở chương 2, thống kê lên trang tiến độ', async ({ page }) => {
  // Chơi thật (đi tìm việc, ít nhất 2 câu) rồi mở thêm trang tiến độ.
  test.slow();
  await openGame(page);
  const [me] = await players(page);
  await seedSave(page, { babies: [[0, 0.75], [0, 0.75], [0, 0.75]] });
  await startLocal(page, { players: 1, resume: true });
  await expect(page.locator('#end')).toBeHidden();
  await playToEnd(page, { wrongFirst: true });

  const end = page.locator('#end');
  await expect(page.locator('#endH')).toHaveText('Cả nhà khủng long đã lớn!');
  // Một người: tổng sao của đội = sao của bé; câu đúng vừa rồi có thưởng sao
  const re = new RegExp(`^Cả đội được (\\d+) sao \\(${esc(me.name)} (\\d+)\\)\\.$`);
  await expect(page.locator('#endTxt')).toHaveText(re);
  const [, tot, mine] = (await page.locator('#endTxt').textContent()).match(re);
  expect(+mine).toBe(+tot);
  expect(+tot).toBeGreaterThan(0);
  await expect(page.locator('#endBadge')).toContainText('Huy hiệu: Người nuôi khủng long');
  await expect(page.locator('#endBadge')).toContainText('Mới cho ' + me.name);
  await expect(page.locator('#cert')).toBeHidden(); // giấy khen chỉ có ở chương 10
  await expect(page.locator('#nextCh')).toHaveText('Sang chương 2: Bãi biển San hô');
  await expect(page.locator('#nextMsg')).toBeHidden();

  // Câu cần ôn = đúng những câu lần cuối trả lời sai (theo thống kê bé), ít nhất là câu cố tình sai.
  const st = await ls(page, 'dinoStat:' + me.code);
  const wrongNow = Object.values(st.it).filter(v => v[3] === 0).map(v => v[0]);
  expect(wrongNow.length).toBeGreaterThan(0);
  await expect(end.locator('#endMiss b')).toHaveText('Cần ôn lại:');
  const li = (await end.locator('#endMiss li').allTextContents()).map(t => t.slice(0, 140));
  expect(li.sort()).toEqual([...wrongNow].sort());

  // Lưu tiến độ: mở chương 2, huy hiệu 1, đảo đã thắng, thống kê theo chương 1
  expect(await ls(page, 'dinoUnl')).toBe(2);
  expect(await ls(page, 'dinoBadges:' + me.code)).toEqual([1]);
  expect(await ls(page, 'dinoSave:solo')).toMatchObject({ ch: 1, won: true });
  expect(st.n).toBeGreaterThanOrEqual(2);
  expect(st.ok).toBeGreaterThanOrEqual(1);
  expect(st.ok).toBeLessThan(st.n);
  expect(st.ch['1']).toEqual([st.n, st.ok]);

  // Trang tiến độ đọc đúng số đó
  await page.goto('/dino/progress');
  const B = page.locator('#pgBody');
  await expect(B.locator('.pgName b')).toHaveText(me.name);
  await expect(B.locator('.pgName small')).toContainText('mã ' + me.code);
  await expect(B.locator('.pgHead .bdg span')).toHaveText(`1/${MAXCH} huy hiệu`);
  await expect(B.locator('.pgHead .bdg i.on')).toHaveText(['1']);
  await expect(B.locator('.pgKpi b')).toHaveText([String(st.n), Math.round(st.ok / st.n * 100) + '%', /^\d+$/]);
  const c1 = B.locator('.pgChs > div', { hasText: 'Chương 1' });
  await expect(c1).toHaveClass(/\bdone\b/);
  await expect(c1.locator('small')).toHaveText(`${st.n} câu · ${Math.round(st.ok / st.n * 100)}% đúng`);
  for (const w of wrongNow) await expect(B.locator('.pgWeak span', { hasText: w }).first()).toBeVisible();
});

test('không sai câu nào: lời khen, "Sang chương 2" mở đảo mới của chương 2', async ({ page }) => {
  await openGame(page);
  const [me] = await players(page);
  await seedSave(page, { babies: [[0, 0.8], [0, 0.8], [0, 0.8]] });
  await startLocal(page, { players: 1, resume: true });
  await expect(page.locator('#end')).toBeVisible();
  await expect(page.locator('#endMiss')).toHaveText('Không sai câu nào. Quá giỏi!');
  await expect(page.locator('#endBadge')).toContainText('Mới cho ' + me.name);
  expect(await ls(page, 'dinoUnl')).toBe(2);

  await page.locator('#nextCh').click();
  await expect(page.locator('#start')).toBeHidden({ timeout: RELOAD });
  await expect(page.locator('#lvl')).toHaveText('Chương 2 · 1 người');
  await expect(page.locator('#taCh')).toHaveText('Ch.2 ·');
  await expect(page.locator('#end')).toBeHidden();
  await expect(page.locator('#goalL')).toHaveText('Vỏ sò');
  expect(new URL(page.url()).searchParams.get('ch')).toBe('2');
  // Đảo mới của chương 2: chưa nhặt vỏ sò nào
  await expect(page.locator('#eggs')).toHaveText('0/10');
});

test('chơi lại chương đã có huy hiệu: "Đã có từ trước", không hạ chương đã mở; "Về bản đồ" mở bản đồ', async ({ page }) => {
  await openGame(page);
  const [me] = await players(page);
  await page.evaluate(c => { localStorage.setItem('dinoUnl', '5'); localStorage.setItem('dinoBadges:' + c, '[1,2,3,4]'); }, me.code);
  await seedSave(page, { babies: [[0, 0.8], [0, 0.8], [0, 0.8]] });
  await startLocal(page, { players: 1, resume: true });
  await expect(page.locator('#end')).toBeVisible();
  await expect(page.locator('#endBadge')).toContainText('Đã có từ trước');
  await expect(page.locator('#endBadge')).not.toContainText('Mới cho');
  await expect(page.locator('#nextCh')).toHaveText('Sang chương 2: Bãi biển San hô');
  expect(await ls(page, 'dinoUnl')).toBe(5);
  expect(await ls(page, 'dinoBadges:' + me.code)).toEqual([1, 2, 3, 4]);

  await expect(page.locator('#again')).toHaveText('Về bản đồ');
  await Promise.all([page.waitForEvent('load', { timeout: RELOAD }), page.locator('#again').click()]); // trang được mở lại
  await expect(page.locator('#load')).toHaveCount(0, { timeout: RELOAD });
  await expect(page.locator('#start')).toBeVisible();
  await expect(page.locator('#scrMap')).toBeVisible();
  await expect(page.locator('#mapSum')).toHaveText(`4/${MAXCH} huy hiệu · đang mở tới chương 5`);
});

test('"Chơi tiếp" đóng màn kết thúc, game chạy tiếp; menu "Về màn hình chính"; đảo lưu là đã thắng', async ({ page }) => {
  // Hai lần nạp cả game (vào đảo, rồi về màn hình chính) và đi bộ trong đảo 3D: lâu nhất trong file.
  test.slow();
  await openGame(page);
  await seedSave(page, { babies: [[0, 0.8], [0, 0.8], [0, 0.8]] });
  await startLocal(page, { players: 1, resume: true });
  await expect(page.locator('#end')).toBeVisible();
  const pos = async () => (await ls(page, 'dinoSave:solo')).pos[0];
  const atEnd = await pos(); // màn kết thúc lưu đảo ngay lúc thắng
  await page.locator('#keep').click();
  await expect(page.locator('#end')).toBeHidden();
  // Game chạy lại (không còn tạm dừng): khủng long đi được
  await page.keyboard.down('KeyW'); await frames(page, 10); await page.keyboard.up('KeyW');
  await frames(page, 3);
  await expect(page.locator('#end')).toBeHidden(); // đã thắng rồi thì không hiện lại

  await page.locator('#more').click();
  await page.locator('#goHome').click();
  await expect(page.locator('#cfmOv')).toBeVisible();
  await expect(page.locator('#cfmT')).toHaveText('Về màn hình chính?');
  await Promise.all([page.waitForEvent('load', { timeout: RELOAD }), page.locator('#cfmOk').click()]); // trang được mở lại
  await expect(page.locator('#load')).toHaveCount(0, { timeout: RELOAD });
  await expect(page.locator('#start')).toBeVisible();
  await expect(page.locator('#scrHome')).toBeVisible();
  await expect(page.locator('#mapSum')).toHaveText(`1/${MAXCH} huy hiệu · đang mở tới chương 2`);
  const saved = await ls(page, 'dinoSave:solo');
  expect(saved.won).toBe(true);
  const p0 = await pos(); // rời đảo thì lưu lại chỗ mới: khủng long đã đi sau khi bấm "Chơi tiếp"
  expect(Math.hypot(p0[0] - atEnd[0], p0[1] - atEnd[1])).toBeGreaterThan(0.5);
});

test('chương 10: thắng Rồng lửa -> phần thưởng, mở chương 11, giấy khen mở/in/đóng', async ({ page }) => {
  await openGame(page, '?ch=10');
  const [me] = await players(page);
  await page.evaluate(c => localStorage.setItem('dinoBadges:' + c, '[1,2,3,4,5,6,7,8,9]'), me.code);
  await page.evaluate(() => { window.__printed = 0; window.print = () => { window.__printed++; }; });
  await seedSave(page, { key: 'dinoSave:solo:c10', ch: 10, sh: 6, dr: [3, 0] });
  await startLocal(page, { players: 1, resume: true });
  await expect(page.locator('#end')).toBeVisible();
  await expect(page.locator('#endH')).toHaveText('Cả đội đã thắng Rồng lửa!');
  await expect(page.locator('#endTxt')).toContainText('Phần thưởng: Vương miện lửa cho mỗi khủng long!');
  await expect(page.locator('#endBadge')).toContainText('Huy hiệu: Người hùng Đảo Khủng Long');
  // Hành trình dài hơn 10 chặng: chương 10 không còn là chương cuối
  await expect(page.locator('#nextCh')).toHaveText('Sang chương 11: Nông trại Bình minh');
  expect(await ls(page, 'dinoBadges:' + me.code)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  // Phần thưởng vào túi và được lưu theo mã bé
  await expect.poll(async () => (await page.evaluate(c => JSON.stringify(localStorage), me.code)).includes('fcrown')).toBe(true);

  const stars = +(await page.locator('#taS').textContent());
  await expect(page.locator('#cert')).toBeVisible();
  await page.locator('#cert').click();
  const ov = page.locator('#certOv');
  await expect(ov).toBeVisible();
  const c = ov.locator('#certBox .cert');
  await expect(c).toHaveCount(1);
  await expect(c.locator('h2')).toHaveText('GIẤY KHEN');
  await expect(c.locator('.nm')).toHaveText(me.name);
  await expect(c.locator('.st')).toHaveText(String(stars));
  await expect(c.locator('.bd')).toHaveText(`10/${MAXCH}`);
  await expect(c.locator('.bdg i.on')).toHaveCount(10);
  await expect(c.locator('.clv')).toHaveText(/^(Starters|Movers|Flyers)$/);
  await ov.locator('#certPrint').click();
  expect(await page.evaluate(() => window.__printed)).toBe(1);
  await ov.locator('#certX').click();
  await expect(ov).toBeHidden();
  await expect(page.locator('#end')).toBeVisible();
});

test('hai người một máy: màn kết thúc ghi sao và huy hiệu mới cho cả hai bé', async ({ page }) => {
  await openGame(page);
  await goMode(page, 'local');
  await page.click('#seg button[data-n="2"]');
  // 2 người một máy cần 4 khủng long con lớn
  await seedSave(page, { key: 'dinoSave:duo', babies: [[0, 0.8], [1, 0.8], [0, 0.8], [1, 0.8]] });
  await startLocal(page, { players: 2, resume: true });
  await expect(page.locator('#end')).toBeVisible();
  await expect(page.locator('#lvl')).toHaveText('Chương 1 · 2 người');
  const pl = await players(page);
  await expect(page.locator('#endTxt')).toHaveText(new RegExp(`^Cả đội được (\\d+) sao \\(${esc(pl[0].name)} \\d+, ${esc(pl[1].name)} \\d+\\)\\.$`));
  await expect(page.locator('#endBadge')).toContainText(`Mới cho ${pl[0].name}, ${pl[1].name}`);
  for (const p of pl) expect(await ls(page, 'dinoBadges:' + p.code)).toEqual([1]);
  expect(await ls(page, 'dinoUnl')).toBe(2);

  // "Sang chương 2" giữ chế độ 2 người
  await page.locator('#nextCh').click();
  await expect(page.locator('#start')).toBeHidden({ timeout: RELOAD });
  await expect(page.locator('#lvl')).toHaveText('Chương 2 · 2 người');
});
