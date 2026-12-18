// Bản đồ phiêu lưu (map screen + chapter sheet), phone/touch play, and the PWA install tip.
// Everything is driven like a child would: taps/clicks on what is on screen, progress read from the screen.
import { test, expect } from './fixtures.mjs';
import { devices } from '@playwright/test';
import { openGame, solve, finishSpeaking, frames, panel, MAXCH } from './helpers.mjs';
// Game v2 vẽ 3D nặng: trên máy CI cho gấp đôi thời gian.
const V2X = process.env.CI ? 2 : 1;
// Máy GitHub vẽ WebGL chậm hơn máy thường vài lần: thời gian chờ đặt riêng trong test được nhân đôi khi chạy CI.
const ciT = ms => (process.env.CI ? 2 * ms * V2X : ms);

const CI = !!process.env.CI;

/** A phone profile usable with Chromium (no defaultBrowserType: that would force a new worker per describe). */
function phone(name, extra = {}) {
  const { defaultBrowserType, deviceScaleFactor, ...d } = devices[name];
  // deviceScaleFactor 1: SwiftShader renders on the CPU, layout is the same in CSS pixels.
  return { ...d, deviceScaleFactor: 1, ...extra };
}

/**
 * Mouse click at the centre of an element, after scrolling it into view, in one round trip.
 * Real input events like page.click(), but without its actionability waits (each needs a couple of
 * rendered frames, which take seconds while the 3D island renders behind the menus on a busy CPU).
 */
async function tapAt(page, target) {
  const loc = typeof target === 'string' ? page.locator(target) : target;
  const c = await loc.evaluate(e => { e.scrollIntoView({ block: 'nearest' }); const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width }; });
  expect(c.w, 'element has a size (is shown)').toBeGreaterThan(0);
  await page.mouse.click(c.x, c.y);
}

/** Write localStorage before the game boots (same origin, without running the game). */
async function seedStorage(page, kv) {
  await page.goto('/dino/manifest.webmanifest');
  await page.evaluate(kv => { for (const [k, v] of Object.entries(kv)) localStorage.setItem(k, v); }, kv);
}

/** Everything the chapter sheet shows, in one round trip. Buttons: true = enabled; lock: null when hidden. */
const sheet = page => page.evaluate(() => {
  const $ = s => document.querySelector(s), vis = s => !$(s).hidden;
  return {
    num: $('#shNum').textContent, name: $('#shName').textContent, img: $('#shImg').getAttribute('src').split('/').pop(),
    how: $('#shHow').textContent, lock: vis('#shLock') ? $('#shLock').textContent : null, done: vis('#shDone'),
    local: !$('#shLocal').disabled, online: !$('#shOnline').disabled, prev: !$('#shPrev').disabled, next: !$('#shNext').disabled,
  };
});

const node = (page, n) => page.locator('#mapSvg g.mnode').nth(n - 1);

async function openMap(page) {
  await tapAt(page, '#goMap');
  await expect(page.locator('#scrMap')).toBeVisible();
  await expect(page.locator('#mapSvg g.mnode')).toHaveCount(MAXCH);
}

/** Open chapter n's sheet from the map (the node may be scrolled out of the map frame: Playwright scrolls it in). */
async function openSheet(page, n) {
  await tapAt(page, node(page, n));
  await expect(page.locator('#chSheet')).toBeVisible();
  await expect(page.locator('#shNum')).toHaveText(`Chương ${n}`);
}

/** Chapter names as the map labels them ("Chương 3: Rừng rậm" -> "Rừng rậm"). */
async function chapterNames(page) {
  return (await page.locator('#mapSvg g.mnode').evaluateAll(gs => gs.map(g => g.getAttribute('aria-label'))))
    .map(l => l.replace(/^Chương \d+: /, ''));
}

test.describe('map screen', () => {
  test.describe.configure({ timeout: V2X * (CI ? 300_000 : 180_000) }); // the 3D island keeps rendering behind the menus
  test('fresh player: only chapter 1 is open; sheet shows the chapter, prev/next walk all chapters, locked ones cannot start', async ({ page }) => {
    await openGame(page);
    await expect(page.locator('#mapSum')).toHaveText(`0/${MAXCH} huy hiệu · đang mở tới chương 1`);
    await openMap(page);
    const names = await chapterNames(page);
    expect(new Set(names).size).toBe(MAXCH);
    await expect(page.locator('#mapSvg g.mnode.lock')).toHaveCount(MAXCH - 1);
    await expect(node(page, 1)).not.toHaveClass(/\block\b/);
    await expect(node(page, 1)).toHaveClass(/\bcur\b/); // the little dinosaur stands on the current chapter

    await openSheet(page, 1);
    // The map itself is hidden while the sheet is open.
    await expect(page.locator('#mapWrap')).toBeHidden();
    await expect(page.locator('#shName')).toHaveText(names[0]);
    await expect(page.locator('#shImg')).toHaveAttribute('src', /img\/ch1\.jpg$/);
    await expect(page.locator('#shHow li').first()).not.toBeEmpty();
    await expect(page.locator('#shSkill')).not.toBeEmpty();
    await expect(page.locator('#shRw')).not.toBeEmpty();
    await expect(page.locator('#shLock')).toBeHidden();
    await expect(page.locator('#shDone')).toBeHidden();
    await expect(page.locator('#shLocal')).toBeEnabled();
    await expect(page.locator('#shOnline')).toBeEnabled();
    await expect(page.locator('#shPrev')).toBeDisabled();

    // › walks chapter by chapter; 2.. are locked with the "finish the previous chapter" note.
    // (One read of the whole sheet per step: every round trip is slow while the 3D island renders behind.)
    const seen = [(await sheet(page)).how];
    const expectSheet = async n => {
      await expect.poll(async () => (await sheet(page)).num).toBe(`Chương ${n}`);
      const s = await sheet(page);
      expect(s, `sheet of chapter ${n}`).toMatchObject({
        name: names[n - 1], img: `ch${n}.jpg`, lock: `Hoàn thành Chương ${n - 1} để mở chương này.`,
        local: false, online: false, prev: true, next: n < MAXCH, done: false,
      });
      seen.push(s.how);
    };
    for (let n = 2; n <= 4; n++) {
      await tapAt(page, '#shNext');
      await expectSheet(n);
    }
    // Back to the map; the last chapter: › is disabled there, ‹ goes to the one before.
    await tapAt(page, '#shClose');
    await expect(page.locator('#chSheet')).toBeHidden();
    await expect(page.locator('#mapWrap')).toBeVisible();
    await tapAt(page, node(page, MAXCH));
    await expectSheet(MAXCH);
    await tapAt(page, '#shPrev');
    await expectSheet(MAXCH - 1);
    expect(new Set(seen).size, 'each chapter has its own "how to play"').toBe(seen.length);

    // A locked chapter cannot be started: tapping its (disabled) buttons does nothing.
    const url = page.url();
    await tapAt(page, '#shLocal');
    await tapAt(page, '#shOnline');
    await frames(page, 3);
    expect(page.url()).toBe(url);
    await expect(page.locator('#busy')).toBeHidden();
    await expect(page.locator('#chSheet')).toBeVisible();

    await tapAt(page, '#shClose');
    // Keyboard: a map node is a button (Enter opens it).
    await node(page, 2).focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('#shNum')).toHaveText('Chương 2');
    await expect(page.locator('#shLock')).toBeVisible();
    // "← Quay lại" goes home.
    await tapAt(page, '#shClose');
    await tapAt(page, '#scrMap .scrTop .back');
    await expect(page.locator('#scrHome')).toBeVisible();
    await expect(page.locator('#scrMap')).toBeHidden();
  });

  test('progress (badges + unlocked chapter) is reflected on the map, sheet and home summary', async ({ page }) => {
    await openGame(page);
    const code = (await page.locator('#kcCode').textContent()).trim();
    // Kid finished chapters 1..3 (badges) and chapter 4 is unlocked.
    await page.evaluate(code => { localStorage.setItem('dinoUnl', '4'); localStorage.setItem('dinoBadges:' + code, '[1,2,3]'); }, code);
    await openGame(page);
    await expect(page.locator('#kcCode')).toHaveText(code); // same kid after reload
    await expect(page.locator('#mapSum')).toHaveText(`3/${MAXCH} huy hiệu · đang mở tới chương 4`);
    await openMap(page);
    const locked = await page.locator('#mapSvg g.mnode').evaluateAll(gs => gs.map(g => g.classList.contains('lock')));
    expect(locked).toEqual([false, false, false, false, ...Array(MAXCH - 4).fill(true)]);
    await openSheet(page, 2);
    expect(await sheet(page)).toMatchObject({ done: true, lock: null, local: true }); // "Đã có huy hiệu"
    await tapAt(page, '#shNext');
    await expect.poll(async () => (await sheet(page)).num).toBe('Chương 3');
    expect(await sheet(page)).toMatchObject({ done: true, lock: null, local: true });
    await tapAt(page, '#shNext');
    await expect.poll(async () => (await sheet(page)).num).toBe('Chương 4');
    expect(await sheet(page), 'open, no badge yet').toMatchObject({ done: false, lock: null, local: true, online: true });
    await tapAt(page, '#shNext');
    await expect.poll(async () => (await sheet(page)).num).toBe('Chương 5');
    expect(await sheet(page)).toMatchObject({ done: false, lock: 'Hoàn thành Chương 4 để mở chương này.', local: false, online: false });
  });

  test('"Một máy" on the sheet starts that chapter (another chapter reloads into it; the current one goes straight to setup)', async ({ page }) => {
    await seedStorage(page, { dinoUnl: '3' });
    await openGame(page);
    await openMap(page);
    const names = await chapterNames(page);

    // Current chapter (1): straight to the local setup screen, no reload.
    await openSheet(page, 1);
    await tapAt(page, '#shLocal');
    await expect(page.locator('#scrLocal')).toBeVisible();
    await expect(page.locator('#scrMap')).toBeHidden();
    // Quay lại từ màn Một máy: về đúng thẻ chương vừa chọn trên bản đồ
    await tapAt(page, '#scrLocal .back');
    await expect(page.locator('#scrMap')).toBeVisible();
    await expect(page.locator('#shNum')).toHaveText('Chương 1');
    await tapAt(page, '#shClose');

    // Another open chapter: the game reloads into ?ch=3 and lands on the local setup screen.
    await openSheet(page, 3);
    await Promise.all([page.waitForURL(/[?&]ch=3\b/, { timeout: ciT(30_000) }), tapAt(page, '#shLocal')]);
    await expect(page.locator('#load')).toHaveCount(0, { timeout: ciT(30_000) });
    await expect(page.locator('#scrLocal')).toBeVisible();
    // Reached through the map (not a hand-typed ?ch=), so the lock state is the real one.
    await expect(page.locator('#mapSum')).toHaveText(/đang mở tới chương 3$/);
    await tapAt(page, '#seg button[data-n="1"]');
    await tapAt(page, '#mStart');
    await expect(page.locator('#start')).toBeHidden();
    await expect(page.locator('#lvl')).toHaveText('Chương 3 · 1 người');
    await expect(page.locator('#taCh')).toHaveText('Ch.3 ·');
  });
});

/** Real touch input through CDP (pointerType "touch"), so the on-screen joystick sees what a finger does. */
async function touch(page) {
  const cdp = await page.context().newCDPSession(page);
  const send = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y]) => ({ x, y, id: 1 })) });
  return {
    start: (x, y) => send('touchStart', [[x, y]]),
    move: (x, y) => send('touchMove', [[x, y]]),
    end: () => send('touchEnd', []),
    async tap(loc) {
      // The home/setup screens scroll inside the menu card: bring the target on screen, then touch its centre.
      // (One evaluate instead of Playwright's actionability waits: those take seconds while the island renders.)
      // Chờ ô đứng yên và chính nó nằm dưới tâm (bảng câu hỏi trượt lên, các ô hiện dần): không thì chạm trúng ô bên cạnh.
      const b = await loc.evaluate(async e => {
        e.scrollIntoView({ block: 'nearest' });
        let prev = null;
        for (let k = 0; k < 30; k++) {
          const r = e.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2;
          const top = document.elementFromPoint(x, y);
          if (prev && Math.abs(prev.x - x) < .5 && Math.abs(prev.y - y) < .5 && top && (top === e || e.contains(top))) return { x, y };
          prev = { x, y }; await new Promise(f => setTimeout(f, 80));
        }
        return prev;
      });
      await send('touchStart', [[b.x, b.y]]);
      await send('touchEnd', []);
    },
  };
}

/**
 * Phone play: walk with the left joystick (drag from its centre) in an outward square spiral, tapping
 * the action button, until a question panel opens. The action button turns from "Gầm" (roar, .idle)
 * into the task name when something is in reach.
 */
async function touchOpenQuestion(page, t, { timeout = CI ? 150_000 : 60_000 } = {}) {
  const pn = panel(page, 0), a1 = page.locator('#a1');
  const st = await page.locator('#st1').boundingBox();
  const cx = st.x + st.width / 2, cy = st.y + st.height / 2;
  const dirs = [[0, -1], [1, 0], [0, 1], [-1, 0]];
  const t0 = Date.now();
  let near = Date.now();
  for (let step = 0; Date.now() - t0 < timeout; step++) {
    if (Date.now() - near > 20_000) {
      // Như openQuestion (helpers.mjs): đi xoắn ốc 20 s chưa gặp gì (đã ăn hết mồi gần, đi ra vùng trống của đảo rộng)
      // thì đặt khủng long cạnh con mồi gần nhất; câu hỏi vẫn mở bằng nút hành động như thật.
      near = Date.now();
      await page.evaluate(() => {
        const H = window.__v2play, g = H.P[0].d.g.position;
        const r = H.prey.filter(r => r.alive).sort((a, b) => Math.hypot(a.g.position.x - g.x, a.g.position.z - g.z) - Math.hypot(b.g.position.x - g.x, b.g.position.z - g.z))[0];
        if (r) { g.x = r.g.position.x + 1.2; g.z = r.g.position.z; }
      });
      step = 0;
    }
    await t.tap(a1);
    if (await pn.isVisible()) {
      // Bảng câu hỏi trượt lên từ dưới (điện thoại): chờ hết hiệu ứng rồi mới chạm, kẻo chạm trúng ô khác.
      const card = pn.locator('.card');
      for (let k = 0, prev = null; k < 25; k++) {
        const b = await card.boundingBox();
        if (prev && b && Math.abs(b.y - prev.y) < 0.5) break;
        prev = b; await page.waitForTimeout(60);
      }
      await page.waitForTimeout(600); // các ô đáp án hiện dần (popIn)
      return pn;
    }
    const [dx, dy] = dirs[Math.floor(step / 2) % 4];
    await t.start(cx, cy);
    await t.move(cx + dx * 45, cy + dy * 45);
    await frames(page, 4 + 2 * Math.floor(step / 4));
    await t.end();
  }
  await expect(pn).toBeVisible({ timeout: 1000 });
  return pn;
}

test.describe('phone (touch)', () => {
  test.describe.configure({ timeout: V2X * (CI ? 3 * 150_000 : 240_000) });
  test.use(phone('Pixel 7'));

  test('portrait phone: start by tapping, on-screen joystick + action button, answer a question by tap', async ({ page }) => {
    const t = await touch(page);
    await openGame(page);
    expect(await page.evaluate(() => matchMedia('(pointer:coarse)').matches)).toBe(true);
    // Hai nút chế độ nằm trong thẻ chương: Bản đồ -> chương hiện tại -> Một máy
    await openMap(page);
    await openSheet(page, 1);
    await tapAt(page, '#shLocal');
    await expect(page.locator('#scrLocal')).toBeVisible();
    await t.tap(page.locator('#seg button[data-n="1"]'));
    await t.tap(page.locator('#mStart'));
    await expect(page.locator('#start')).toBeHidden({ timeout: ciT(30_000) }); // vào đảo: dựng cảnh 3D mất vài giây khi máy bận
    await expect(page.locator('#lvl')).toHaveText('Chương 1 · 1 người');

    // Touch controls: left joystick + action button; the second player's pair is hidden in 1-player mode.
    await expect(page.locator('#pad')).toHaveClass(/\bon\b/);
    await expect(page.locator('#st1')).toBeVisible();
    await expect(page.locator('#a1')).toBeVisible();
    await expect(page.locator('#st2')).toBeHidden();
    await expect(page.locator('#a2')).toBeHidden();
    // No keyboard hints on a phone.
    await expect(page.locator('#actHint')).toBeHidden();
    await expect(page.locator('#h0')).not.toContainText('F:');
    // Controls fit on the screen and don't overlap each other.
    const vw = page.viewportSize();
    for (const id of ['#st1', '#a1', '#zin', '#zout', '#more']) {
      const b = await page.locator(id).boundingBox();
      expect(b, id).not.toBeNull();
      expect(b.x >= 0 && b.y >= 0 && b.x + b.width <= vw.width + 1 && b.y + b.height <= vw.height + 1, `${id} on screen: ${JSON.stringify(b)}`).toBe(true);
    }
    // Each control is what a finger hits at its centre (nothing covers it, e.g. the HUD or the other control).
    const hit = await page.evaluate(ids => ids.map(id => {
      const r = document.querySelector(id).getBoundingClientRect();
      const e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return e && e.closest(id) ? '' : `${id} covered by ${e && (e.id || e.className || e.tagName)}`;
    }).filter(Boolean), ['#st1', '#a1', '#zin', '#zout', '#more']);
    expect(hit).toEqual([]);
    // Camera zoom buttons respond to taps without breaking the game.
    await t.tap(page.locator('#zin'));
    await t.tap(page.locator('#zout'));

    // The joystick follows the finger (knob moves, clamped to the ring) and springs back on release.
    const st = await page.locator('#st1').boundingBox();
    await t.start(st.x + st.width / 2, st.y + st.height / 2);
    await t.move(st.x + st.width / 2 + 200, st.y + st.height / 2);
    await expect(page.locator('#st1 i')).toHaveAttribute('style', /translate\(50px, 0px\)/);
    await t.end();
    await expect(page.locator('#st1 i')).not.toHaveAttribute('style', /translate/);

    // Find something with the joystick, open the question with the action button, answer by tapping.
    let solved = null;
    for (let i = 0; i < 10 && !solved; i++) {
      const pn = await touchOpenQuestion(page, t);
      // Đi xoắn ốc có lúc tới tổ trứng: đó là bài nói (không có ô A-D). Làm xong bài nói rồi tìm câu khác.
      if (await pn.locator('.micB, .rd').count()) { await finishSpeaking(pn); continue; }
      // Phone labels are A-D (no number keys).
      await expect(pn.locator('.opts .kb').first()).toHaveText('A');
      const sol = await solve(page);
      if (sol.idx < 0) { // a question type solve() can't answer: give any answer, close it and try again
        await t.tap(pn.locator('.opts button').first());
        await expect(pn.locator('.fb')).toHaveClass(/\b(ok|no)\b/);
        if (await pn.locator('.next').isVisible()) await t.tap(pn.locator('.next'));
        await expect(pn).toBeHidden({ timeout: ciT(30_000) });
        continue;
      }
      const stars = +(await page.locator('#taS').textContent());
      await t.tap(pn.locator('.opts button').nth(sol.idx));
      // Máy test kết xuất bằng CPU nên đôi khi chạm bị trình duyệt bỏ (coi là giữ lâu): chưa có phản hồi thì chạm lại.
      await page.waitForTimeout(1500);
      if (!(await pn.locator('.fb').getAttribute('class')).match(/\b(ok|no)\b/)) await t.tap(pn.locator('.opts button').nth(sol.idx));
      await expect(pn.locator('.fb')).toHaveClass(/\b(ok|no)\b/);
      if (!(await pn.locator('.fb').getAttribute('class')).includes('ok')) {
        // solve() đoán sai đáp án (vài câu đọc hiểu trùng câu hỏi): bỏ qua câu này, thử câu khác
        if (await pn.locator('.next').isVisible()) await t.tap(pn.locator('.next'));
        await expect(pn).toBeHidden({ timeout: ciT(30_000) });
        continue;
      }
      await expect(pn.locator('.opts button').nth(sol.idx)).toHaveClass(/\bok\b/);
      if (await pn.locator('.next').isVisible()) await t.tap(pn.locator('.next'));
      await expect(pn).toBeHidden({ timeout: ciT(30_000) });
      // Đáp đúng thường có thưởng sao, nhưng không phải lúc nào cũng có (bụi quả vừa hết quả, sao rơi đã bị nhặt):
      // không tăng thì thử câu khác, miễn là có ít nhất một lần chạm đúng được thưởng.
      const up = await expect.poll(async () => +(await page.locator('#taS').textContent()), { timeout: ciT(8_000) })
        .toBeGreaterThan(stars).then(() => true, () => false);
      if (up) solved = sol;
    }
    expect(solved, 'answered a question correctly by tap').not.toBeNull();
  });

  test('map and chapter sheet work by tap on a phone', async ({ page }) => {
    const t = await touch(page);
    await seedStorage(page, { dinoUnl: '2' });
    await openGame(page);
    await t.tap(page.locator('#goMap'));
    await expect(page.locator('#mapWrap')).toBeVisible();
    // The map fills the phone screen (portrait layout) and scrolls inside its frame.
    const wrap = await page.locator('#mapWrap').boundingBox();
    expect(wrap.width).toBeGreaterThan(page.viewportSize().width * 0.8);
    expect(await page.locator('#mapWrap').evaluate(w => w.scrollHeight > w.clientHeight)).toBe(true);
    await node(page, 2).scrollIntoViewIfNeeded();
    await t.tap(node(page, 2));
    await expect(page.locator('#shNum')).toHaveText('Chương 2');
    expect(await sheet(page)).toMatchObject({ lock: null, local: true, prev: true, next: true });
    // The sheet's buttons are on screen without scrolling.
    const vh = page.viewportSize().height;
    for (const id of ['#shLocal', '#shOnline', '#shClose', '#shNext']) {
      const b = await page.locator(id).boundingBox();
      expect(b.y + b.height <= vh + 1, `${id} visible without scrolling`).toBe(true);
    }
    await t.tap(page.locator('#shNext'));
    await expect(page.locator('#shNum')).toHaveText('Chương 3');
    await expect(page.locator('#shLock')).toBeVisible();
    await expect(page.locator('#shLocal')).toBeDisabled();
    await t.tap(page.locator('#shClose'));
    await expect(page.locator('#chSheet')).toBeHidden();
    await expect(page.locator('#mapWrap')).toBeVisible();
  });
});

/** Visible elements of the home screen that stick out of the viewport sideways (or a sideways scroll). */
const sideOverflow = page => page.evaluate(() => {
  const W = innerWidth, out = [];
  for (const id of ['start', 'scrHome']) {
    const e = document.getElementById(id);
    if (e.scrollWidth > e.clientWidth + 1) out.push(`#${id} scrolls sideways: ${e.scrollWidth} > ${e.clientWidth}`);
  }
  if (document.documentElement.scrollWidth > W + 1) out.push('page scrolls sideways');
  for (const e of document.querySelectorAll('#scrHome *')) {
    if (!e.offsetParent && getComputedStyle(e).position !== 'fixed') continue;
    if (e.closest('svg') && e.tagName !== 'svg') continue;
    const r = e.getBoundingClientRect();
    if (r.width && (r.left < -1 || r.right > W + 1)) out.push(`${e.tagName.toLowerCase()}#${e.id}.${e.className && e.className.baseVal === undefined ? e.className : ''} ${Math.round(r.left)}..${Math.round(r.right)}`);
  }
  return out;
});

for (const dev of ['Pixel 7', 'Pixel 7 landscape', 'iPhone 13']) {
  test.describe(`home layout on ${dev}`, () => {
    test.use(phone(dev));
    test('nothing sticks out sideways', async ({ page }) => {
      await openGame(page);
      await expect(page.locator('#scrHome')).toBeVisible();
      expect(await sideOverflow(page)).toEqual([]);
    });
  });
}

/** Wait until the game's delayed (1.2 s after boot) install-tip check has certainly run. */
const pastTipDelay = page => page.waitForFunction(() => performance.now() > 3000, null, { polling: 200 });

test.describe('PWA install tip', () => {
  test.describe('on iPhone (Safari instructions)', () => {
    test.use(phone('iPhone 13'));

    test('not on the first visits; from the 3rd it shows; "Để sau" hides it for 14 days, "Không nhắc nữa" for good', async ({ page }) => {
      // 1st visit: no nagging.
      await openGame(page);
      await pastTipDelay(page);
      await expect(page.locator('#pwaTipH')).toBeHidden();
      // 3rd visit (the game counts visits in dinoVisits).
      await seedStorage(page, { dinoVisits: '2' });
      await openGame(page);
      const tip = page.locator('#pwaTipH');
      await expect(tip).toBeVisible();
      await expect(tip).toContainText('Thêm game ra màn hình chính');
      await expect(tip).toContainText('Thêm vào MH chính');
      await expect(tip.locator('button.yes')).toHaveCount(0); // iOS has no install prompt: instructions only
      await tapAt(page, tip.locator('button.later'));
      await expect(tip).toBeHidden();
      const later = await page.evaluate(() => +localStorage.getItem('dinoPwaTip'));
      expect(Math.abs(Date.now() - later)).toBeLessThan(5 * 60_000);

      // Next visit within 14 days: stays hidden.
      await openGame(page);
      await pastTipDelay(page);
      await expect(tip).toBeHidden();
      // 15 days later: asks again. "Không nhắc nữa" -> never again, also after reload.
      await page.evaluate(() => localStorage.setItem('dinoPwaTip', String(Date.now() - 15 * 864e5)));
      await openGame(page);
      await expect(tip).toBeVisible();
      await tapAt(page, tip.locator('button.never'));
      await expect(tip).toBeHidden();
      expect(await page.evaluate(() => localStorage.getItem('dinoPwaTip'))).toBe('never');
      await openGame(page);
      await pastTipDelay(page);
      await expect(tip).toBeHidden();
      // The end-of-chapter screen uses the same check (window.pwaTip): it must stay quiet too.
      await page.evaluate(() => window.pwaTip(document.getElementById('pwaTipE')));
      await expect(page.locator('#pwaTipE')).toBeHidden();
    });
  });

  test.describe('on Android (install prompt)', () => {
    test.use(phone('Pixel 7'));

    test('"Cài" opens the browser install prompt and the tip never comes back', async ({ page }) => {
      await seedStorage(page, { dinoVisits: '2' });
      await openGame(page);
      await pastTipDelay(page);
      // Chrome only offers installing through beforeinstallprompt: without it there is no tip.
      await expect(page.locator('#pwaTipH')).toBeHidden();
      // Chrome decides the site is installable (simulated: headless Chromium never fires it by itself).
      await page.evaluate(() => {
        const e = new Event('beforeinstallprompt', { cancelable: true });
        e.prompt = () => { window.__prompted = (window.__prompted || 0) + 1; };
        e.userChoice = Promise.resolve({ outcome: 'accepted', platform: 'web' });
        window.__bip = e;
        dispatchEvent(e);
      });
      expect(await page.evaluate(() => window.__bip.defaultPrevented), 'game keeps the prompt for its own button').toBe(true);
      const tip = page.locator('#pwaTipH');
      await expect(tip).toBeVisible();
      await expect(tip).toContainText('Cài game lên máy');
      await tapAt(page, tip.locator('button.yes'));
      await expect.poll(() => page.evaluate(() => window.__prompted)).toBe(1);
      await expect(tip).toBeHidden();
      expect(await page.evaluate(() => localStorage.getItem('dinoPwaTip'))).toBe('never');
      // Installed: the game says how to open it next time.
      await page.evaluate(() => dispatchEvent(new Event('appinstalled')));
      await expect(page.locator('#toast0')).toContainText('Đã cài game');
    });
  });
});
