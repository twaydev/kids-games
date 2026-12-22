// Game-level helpers. The game keeps its state in a block scope, so everything is driven
// through the DOM and keyboard, like a child would.
import { expect } from '@playwright/test';
import fs from 'node:fs';
import vm from 'node:vm';

// Bảng từ -> hình của bài nghe có hình (nằm trong block scope của game.js nên đọc thẳng từ file)
const HTML = fs.readFileSync(new URL('../../dino/game.js', import.meta.url), 'utf8');
// Số chương lấy từ dino/chapters.js: thêm chương thì các test theo chương tự chạy thêm
export const MAXCH = (() => { const c = { location: { search: '' } }; vm.runInNewContext(fs.readFileSync(new URL('../../dino/chapters.js', import.meta.url), 'utf8'), c); return c.DINO_MAXCH; })();
export const PICE = vm.runInNewContext('(' + HTML.match(/const PICE=(\{[\s\S]*?\});\n/)[1] + ')');

export const panel = (page, i = 0) => page.locator('body > .qp').nth(i);

/** Open /dino/ (optionally ?ch=N) and wait until the start screen is interactive. */
export async function openGame(page, q = '') {
  await page.goto('/dino/' + q);
  await expect(page.locator('#load')).toHaveCount(0, { timeout: 30_000 });
  await expect(page.locator('#start')).toBeVisible();
}

/** Màn đầu -> Bản đồ -> thẻ chương đang mở (chương hiện tại) -> "Một máy" (local) hoặc "Nhiều máy" (online).
 *  Hai nút chế độ chỉ có trong thẻ chương, không còn ở màn đầu. */
export async function goMode(page, mode = 'local') {
  await page.click('#goMap');
  await expect(page.locator('#scrMap')).toBeVisible();
  await page.locator('#mapSvg g.mnode.cur').click();
  await expect(page.locator('#chSheet')).toBeVisible();
  await page.click(mode === 'online' ? '#shOnline' : '#shLocal');
  await expect(page.locator(mode === 'online' ? '#scrOnline' : '#scrLocal')).toBeVisible();
}

/** Từ màn Một máy / Nhiều máy (hoặc bản đồ) quay về màn đầu: Quay lại -> thẻ chương -> bản đồ -> màn đầu. */
export async function backHome(page) {
  for (let i = 0; i < 4 && await page.locator('#scrHome').isHidden(); i++) {
    if (await page.locator('#chSheet').isVisible()) await page.click('#shClose');
    else await page.locator('#start .back:visible').first().click();
  }
  await expect(page.locator('#scrHome')).toBeVisible();
}

/** From the home screen: "Một máy" -> choose 1 or 2 players -> start (or resume). */
export async function startLocal(page, { players = 1, resume = false } = {}) {
  if (await page.locator('#scrLocal').isHidden()) await goMode(page, 'local');
  await page.click(`#seg button[data-n="${players}"]`);
  await page.click(resume ? '#mResume' : '#mStart');
  await expect(page.locator('#start')).toBeHidden();
  // A few rendered frames: the HUD hint is written every frame by the game loop.
  await expect(page.locator('#h0')).not.toHaveText('');
}

/**
 * Fast path straight into a local game of chapter `ch`, using the game's own "reload into the
 * current game" mechanism (sessionStorage.dinoAuto = {m:'local', n}) instead of three menu clicks.
 * The menu path itself is covered by startLocal() in the other specs.
 */
export async function quickStartLocal(page, ch = 1, players = 1) {
  await page.goto('/dino/manifest.webmanifest'); // any same-origin page, to reach sessionStorage
  await page.evaluate(n => sessionStorage.setItem('dinoAuto', JSON.stringify({ m: 'local', n })), players);
  await page.goto('/dino/' + (ch > 1 ? `?ch=${ch}` : ''));
  await expect(page.locator('#start')).toBeHidden({ timeout: 30_000 });
  await expect(page.locator('#h0')).not.toHaveText('');
}

/**
 * Walk the dinosaur around (keyboard) and press the action key until a question panel opens.
 * Player 1: WASD + F; player 2 (split screen): arrows + L.
 */
export async function openQuestion(page, who = 0, { timeout = process.env.CI ? 150_000 : 60_000 } = {}) {
  const pn = panel(page, who);
  const [act, dirs] = who === 0 ? ['KeyF', ['KeyW', 'KeyD', 'KeyS', 'KeyA']] : ['KeyL', ['ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowLeft']];
  const t0 = Date.now();
  let step = 0;
  let near = t0;
  while (Date.now() - t0 < timeout) {
    await page.keyboard.press(act);
    if (await pn.isVisible()) break;
    if (Date.now() - near > 20_000) {
      // Máy CI chậm: đi xoắn ốc 20 s mà chưa gặp gì (khủng long kẹt ở mép đảo, con mồi chạy xa).
      // Đặt khủng long cạnh con mồi gần nhất rồi bấm tiếp: vẫn đi qua luật act()/findCand() như thật.
      near = Date.now();
      const info = await page.evaluate(i => {
        const H = window.__v2play, g = H.P[i].d.g.position, out = { x: +g.x.toFixed(1), z: +g.z.toFixed(1), paused: H.paused, busy: !!H.P[i].busy };
        const r = H.prey.filter(r => r.alive).sort((a, b) => Math.hypot(a.g.position.x - g.x, a.g.position.z - g.z) - Math.hypot(b.g.position.x - g.x, b.g.position.z - g.z))[0];
        if (r) { g.x = r.g.position.x + 1.2; g.z = r.g.position.z; }
        return out;
      }, who).catch(e => String(e));
      console.log('openQuestion: đi xoắn ốc chưa mở được câu hỏi, đặt cạnh con mồi', JSON.stringify(info));
    }
    const k = dirs[Math.floor(step / 2) % 4];
    // Outward square spiral. Hold the key for a number of rendered frames, not milliseconds:
    // the game caps each frame at 50 ms of game time, so under CPU load real time walks less.
    await page.keyboard.down(k);
    await frames(page, 4 + 2 * Math.floor(step / 4));
    await page.keyboard.up(k);
    step++;
  }
  await expect(pn).toBeVisible({ timeout: 1000 });
  return pn;
}

/** Wait until the page has rendered `n` more animation frames. */
export function frames(page, n) {
  return page.evaluate(n => new Promise(r => { let i = 0; const f = () => (++i >= n ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); }), n);
}

/**
 * Work out the correct option index for the open question from the game's question banks
 * (bank.js/questions.js are classic scripts: their top-level consts are reachable by name).
 */
export async function solve(page, who = 0) {
  const pics = await page.locator('body > .qp').nth(who).locator('.opts.pics').count();
  if (pics) {
    // Bài nghe có hình: câu gợi ý chỉ được đọc to. Chờ tới khi câu ĐÚNG của bảng này vào window.__said rồi mới giải.
    // (Chỉ chờ "__said có gì đó" thì bảng thứ hai của màn chia đôi giải vội bằng câu đọc của bảng kia, ra idx -1 rồi chọn đại.)
    await page.waitForFunction(solveInPage, [who, PICE, false], { timeout: 20_000, polling: 250 }).catch(() => {});
  }
  return page.evaluate(solveInPage, [who, PICE, true]);
}

/** Chạy trong trang: trả { q, opts, idx, said? } khi giải được (idx >= 0), hoặc với bài nghe có hình chưa nghe được gợi ý thì trả null/idx -1. */
function solveInPage([i, PICE, final]) {
  const pn = document.querySelectorAll('body > .qp')[i];
  const q = pn.querySelector('.qtext').textContent.trim();
  const pas = (pn.querySelector('.passage').textContent || '').trim();
  const opts = [...pn.querySelectorAll('.opts button')].map(b => b.lastChild.textContent.trim());
  const ans = new Set();
  const lvls = [LV.starters, LV.movers, LV.flyers];
  const th = (window.QBANK && QBANK.THEME) || {};
  for (const c of Object.values(th)) for (const l of Object.values(c)) lvls.push({ VOC: l });
  for (const L of lvls) {
    for (const [w, d] of L.VOC || []) if (d === q) ans.add(w);
    for (const [s, a] of L.GRA || []) if (s === q) ans.add(a);
    for (const [t, qq, a] of L.REA || []) if (qq === q && (!pas || t === pas)) ans.add(a);
  }
  if (pn.querySelector('.opts.pics')) {
    // gợi ý đã đọc -> từ (theo VOC/THEME) -> hình; lấy câu đọc gần nhất có hình nằm trong các phương án
    for (const said of [...(window.__said || [])].reverse()) {
      for (const L of lvls) for (const [w, d] of L.VOC || []) {
        const e = PICE[String(w).toLowerCase()];
        if (e && d === said.trim() && opts.includes(e)) return { q, opts, idx: opts.indexOf(e), said };
      }
    }
    return final ? { q, opts, idx: -1, said: (window.__said || []).slice(-3) } : null;
  }
  const idx = opts.findIndex(o => ans.has(o));
  return { q, opts, idx };
}

/**
 * Bài nói (ví dụ khi đứng cạnh tổ trứng): test không có micro, nên chọn "Không dùng micro", đọc xong,
 * rồi xếp lại các từ theo đúng câu mẫu. Xong thì đóng bảng.
 */
export async function finishSpeaking(pn) {
  const text = (await pn.locator('.qtext').textContent()).trim();
  if (await pn.locator('.swap').count()) await pn.locator('.swap').click(); // máy không có micro thì bảng mở sẵn ở chế độ đọc
  await pn.locator('.rd').click();
  for (const w of text.split(' ')) await pn.locator('.pool .chip').filter({ hasText: new RegExp('^' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$') }).first().click();
  // Xếp đúng: pháo hoa rồi bảng tự đóng; bấm "Tiếp tục" nếu bảng còn mở
  await expect(pn.locator('.fb')).toHaveClass(/\bok\b/, { timeout: 15_000 });
  await pn.locator('.next:visible').click({ timeout: 2000 }).catch(() => {});
  await expect(pn).toBeHidden({ timeout: 30_000 });
}

/**
 * Open questions until one can be solved (player 1 only). solve() covers the question banks and the
 * picture listening questions; anything else (e.g. a new question type) is answered with option 1,
 * dismissed (F), and we try again.
 */
export async function openSolvable(page, tries = 6) {
  for (let i = 0; i < tries; i++) {
    const pn = await openQuestion(page);
    if (await pn.locator('.micB').count()) { await finishSpeaking(pn); continue; }
    const s = await solve(page);
    if (s.idx >= 0) return { pn, s };
    await page.keyboard.press('Digit1');
    await expect(pn.locator('.fb')).toHaveClass(/\b(ok|no)\b/);
    await pn.locator('.next:visible').click({ timeout: 2000 }).catch(() => {}); // bảng có thể đã tự đóng: không bấm F (F lúc bảng đã đóng sẽ mở việc mới)
    await expect(pn).toBeHidden({ timeout: 30_000 });
  }
  throw new Error('no solvable question after ' + tries + ' tries');
}

/* Đổi chương / về màn hình chính: game đổi tại chỗ (dino/soft.js) hoặc tải lại trang (khi không đổi tại chỗ được).
   Chờ tới khi game mới đã dựng xong theo cả hai cách: trang mới (mất biến __reo) hoặc thêm một mốc dino-ge. */
export async function reopen(page, act, timeout) {
  await page.evaluate(() => { window.__reo = performance.getEntriesByName('dino-ge').length; });
  await act();
  await page.waitForFunction(() => window.__reo === undefined || performance.getEntriesByName('dino-ge').length > window.__reo, null, { timeout });
}
