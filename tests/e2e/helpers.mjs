// Game-level helpers. The game keeps its state in a block scope, so everything is driven
// through the DOM and keyboard, like a child would.
import { expect } from '@playwright/test';

export const panel = (page, i = 0) => page.locator('body > .qp').nth(i);

/** Open /dino/ (optionally ?ch=N) and wait until the start screen is interactive. */
export async function openGame(page, q = '') {
  await page.goto('/dino/' + q);
  await expect(page.locator('#load')).toHaveCount(0, { timeout: 30_000 });
  await expect(page.locator('#start')).toBeVisible();
}

/** From the home screen: "Một máy" -> choose 1 or 2 players -> start (or resume). */
export async function startLocal(page, { players = 1, resume = false } = {}) {
  if (await page.locator('#scrLocal').isHidden()) await page.click('#goLocal');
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
  while (Date.now() - t0 < timeout) {
    await page.keyboard.press(act);
    if (await pn.isVisible()) break;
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
  return page.evaluate(i => {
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
    const idx = opts.findIndex(o => ans.has(o));
    return { q, opts, idx };
  }, who);
}

/**
 * Open questions until one can be solved from the question banks (player 1 only).
 * Some question types cannot be worked out from the DOM (e.g. "Nghe rồi chọn hình đúng":
 * the word is only spoken). Those are answered with option 1 and dismissed (F), then we try again.
 */
export async function openSolvable(page, tries = 6) {
  for (let i = 0; i < tries; i++) {
    const pn = await openQuestion(page);
    const s = await solve(page);
    if (s.idx >= 0) return { pn, s };
    await page.keyboard.press('Digit1');
    await expect(pn.locator('.fb')).toHaveClass(/\b(ok|no)\b/);
    if (await pn.locator('.next').isVisible()) await page.keyboard.press('KeyF');
    await expect(pn).toBeHidden({ timeout: 30_000 });
  }
  throw new Error('no solvable question after ' + tries + ' tries');
}
