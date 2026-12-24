// Flow 3: answering questions (mouse + keyboard), feedback and score.
import { test, expect } from './fixtures.mjs';
import { quickStartLocal, openSolvable } from './helpers.mjs';

const stats = page => page.evaluate(() => {
  const code = JSON.parse(localStorage.getItem('dinoPl'))[0].code;
  return JSON.parse(localStorage.getItem('dinoStat:' + code) || '{"n":0,"ok":0}');
});

test('correct answer (keyboard) and wrong answer (mouse) give feedback and update score', async ({ page }) => {
  await quickStartLocal(page, 1, 1);
  // --- correct answer with the number key ---
  let { pn, s } = await openSolvable(page);
  const stars0 = +(await page.locator('#taS').textContent());
  const st0 = await stats(page); // câu không giải được (bị bỏ qua) cũng được tính vào thống kê
  await expect(pn.locator('.opts button')).toHaveCount(4);
  await expect(pn.locator('.opts .kb')).toHaveText(['1', '2', '3', '4']);
  await page.keyboard.press(`Digit${s.idx + 1}`);
  await expect(pn.locator('.fb')).toHaveClass(/\bok\b/);
  await expect(pn.locator('.opts button').nth(s.idx)).toHaveClass('ok');
  await expect(pn.locator('.opts button:disabled')).toHaveCount(4);
  // Trả lời đúng: chữ khen lớn (và pháo hoa) phủ màn hình thay cho dòng chữ khen trong bảng
  await expect(pn.locator('.fb')).toBeHidden();
  // Correct answers close the panel by themselves and add stars.
  await expect(pn).toBeHidden({ timeout: 20_000 });
  // Pháo hoa và chữ khen tự tắt để chơi tiếp
  await expect(page.locator('.fwTxt')).toHaveCount(0, { timeout: 20_000 });
  await expect(page.locator('#fwC')).toHaveCount(0); // máy test bật "giảm chuyển động": chỉ hiện chữ, không bắn pháo
  await expect.poll(async () => +(await page.locator('#taS').textContent())).toBeGreaterThan(stars0);
  expect(await stats(page)).toMatchObject({ n: st0.n + 1, ok: st0.ok + 1 });

  // --- wrong answer with the mouse ---
  ({ pn, s } = await openSolvable(page));
  const st1 = await stats(page), stars2 = +(await page.locator('#taS').textContent());
  const wrong = (s.idx + 1) % 4;
  await pn.locator('.opts button').nth(wrong).click();
  await expect(pn.locator('.fb')).toHaveClass(/\bno\b/);
  // Sai: chữ động viên lớn giữa màn thay dòng chữ trong bảng, chỉ tô đỏ ô đã chọn, không lộ đáp án đúng
  await expect(pn.locator('.fb')).toBeHidden();
  await expect(pn.locator('.opts button').nth(wrong)).toHaveClass('no');
  await expect(pn.locator('.opts button.ok')).toHaveCount(0);
  await expect(pn.locator('.opts button:disabled')).toHaveCount(4);
  // Câu sai cũng tự đóng để chơi tiếp, chữ động viên tự biến mất
  await expect(pn).toBeHidden({ timeout: 20_000 });
  await expect(page.locator('.fwTxt')).toHaveCount(0, { timeout: 20_000 });
  expect(+(await page.locator('#taS').textContent())).toBe(stars2);
  expect(await stats(page)).toMatchObject({ n: st1.n + 1, ok: st1.ok });
});

// Bảng câu hỏi hiện ra thì tự đọc câu hỏi tiếng Anh (không cần bấm "Nghe câu hỏi"); câu hướng dẫn tiếng Việt thì không đọc.
test('tự đọc câu hỏi tiếng Anh khi bảng câu hỏi hiện ra', async ({ page }) => {
  await quickStartLocal(page, 1, 1);
  const VI = /[ăâđêôơưạảãàáậầấẩẫằắẳẵặèéẻẽẹềếểễệìíỉĩịòóỏõọồốổỗộờớởỡợùúủũụừứửữựỳýỷỹỵ]/i;
  let checked = 0;
  for (let i = 0; i < 8 && !checked; i++) {
    await page.evaluate(() => { window.__said.length = 0; });
    const { pn, s } = await openSolvable(page);
    const q = (await pn.locator('.qtext').textContent()).trim();
    const listenQ = (await pn.locator('.listen').textContent()).includes('Nghe lại');
    if (q && !VI.test(q) && !(await pn.locator('.opts.ord').count()) && !listenQ) {
      await expect.poll(() => page.evaluate(() => window.__said.join(' | ')), { timeout: 5000 }).toContain(q.replace(/_{2,}/g, 'blank'));
      checked++;
    } else if (VI.test(q) && !listenQ) {
      await page.waitForTimeout(800);
      expect(await page.evaluate(() => window.__said.join(' | '))).not.toContain(q);
    }
    await pn.locator('.opts button').nth(s.idx).click();
    await expect(pn).toBeHidden({ timeout: 20_000 });
  }
  expect(checked).toBe(1);
});

// Lỗi cũ: .opts.pics / .opts.ord có display !important nên thắng [hidden]. Sau câu chọn hình (hoặc xếp câu),
// câu Nói (ấp trứng, Mầm) ẩn bảng đáp án nhưng 4 hình của câu trước vẫn hiện lẫn vào.
test('bảng đáp án đang ẩn không hiện lẫn hình/chip của câu trước', async ({ page }) => {
  await quickStartLocal(page, 1, 1);
  const shown = await page.evaluate(() => {
    const pn = document.querySelector('body > .qp'), o = pn.querySelector('.opts'), out = {};
    pn.hidden = false;
    for (const c of ['pics', 'ord', '']) {
      o.className = 'opts' + (c ? ' ' + c : ''); o.innerHTML = '<button><span class="kb">1</span><span>🐱</span></button>';
      o.hidden = true; out[c || 'thường'] = getComputedStyle(o).display;
    }
    pn.hidden = true; o.className = 'opts'; o.innerHTML = ''; o.hidden = false;
    return out;
  });
  expect(shown).toEqual({ pics: 'none', ord: 'none', thường: 'none' });
});

// Câu Nói (không micro: đọc rồi xếp lại câu): đúng hay sai cũng hiện hiệu ứng lớn giữa màn như câu trắc nghiệm,
// không hiện câu đúng khi sai hết lượt, bảng tự đóng.
test('câu Nói: xếp đúng hay sai đều có hiệu ứng lớn, không lộ câu đúng, bảng tự đóng', async ({ page }) => {
  test.setTimeout(process.env.CI ? 480_000 : 90_000); // trả lời đúng + sai, mỗi lần xếp từng chữ: CI chậm hơn 4 phút
  await quickStartLocal(page, 1, 1);
  const pn = page.locator('body > .qp').first();
  // Lời nhận xét chỉ hiện ~1,4 giây: máy CI chậm có khi không kịp thấy lớp no/ok. Ghi lại mọi lớp .fb từng có rồi kiểm trên bản ghi.
  await page.evaluate(() => { const fb = document.querySelector('body > .qp .fb'); window.__fbLog = []; new MutationObserver(() => window.__fbLog.push(fb.className)).observe(fb, { attributes: true, attributeFilter: ['class'] }); });
  const sawFb = async re => { await expect.poll(() => page.evaluate(src => window.__fbLog.some(c => new RegExp(src).test(c)), re.source)).toBe(true); await page.evaluate(() => { window.__fbLog = []; }); };
  const build = async wrong => {
    if (await pn.locator('.swap').isVisible()) await pn.locator('.swap').click();
    await pn.locator('.rd').click();
    const words = await pn.locator('.pool .chip').allTextContents();
    const text = await page.evaluate(() => document.querySelector('body > .qp').__t);
    const order = wrong ? [...words].sort().reverse() : text.split(' ');
    if (wrong && order.join(' ') === text) order.reverse();
    for (const w of order) await pn.locator('.pool .chip').filter({ hasText: new RegExp('^' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$') }).first().click();
  };
  const open = async () => {
    await page.evaluate(() => window.__v2play.speak());
    await expect(pn.locator('.qtext')).not.toHaveText('');
    // câu mẫu lúc còn hiện (trước khi ẩn đi cho bé xếp)
    await page.evaluate(() => { const el = document.querySelector('body > .qp'); el.__t = el.querySelector('.qtext').textContent.trim(); });
  };
  // Sai cả 3 lượt
  await open();
  for (let i = 0; i < 3; i++) {
    await build(true);
    if (i < 2) { await sawFb(/\bno\b/); await expect(pn.locator('.fb')).toBeHidden(); await expect(pn.locator('.rd')).toBeVisible({ timeout: 10_000 }); }
  }
  await sawFb(/\bno\b/);
  await expect(pn.locator('.fb')).toBeHidden();
  await expect(page.locator('body')).not.toContainText('Câu đúng là');
  await expect(pn).toBeHidden({ timeout: 20_000 });
  // Đúng
  await open();
  await build(false);
  await sawFb(/\bok\b/);
  await expect(pn.locator('.fb')).toBeHidden();
  await expect(pn).toBeHidden({ timeout: 20_000 });
  await expect(page.locator('.fwTxt')).toHaveCount(0, { timeout: 20_000 });
});

// Câu hướng dẫn tiếng Việt (vd. câu khinh khí cầu "Chọn câu đúng..."): nút "Nghe câu hỏi" vẫn hiện và đọc bản tiếng Anh
// (q.sq, vd "Choose the correct sentence."), không bao giờ đưa chữ Việt cho giọng tiếng Anh đọc (nghe rất kì).
// Lỡ câu thiếu sq thì nút đọc các lựa chọn tiếng Anh (Tung không muốn ẩn nút, 20/12/2026).
test('câu hướng dẫn tiếng Việt: nút Nghe đọc bản tiếng Anh, không đọc chữ Việt', async ({ page }) => {
  await page.route('**/dino/game.js*', async route => {
    const r = await route.fetch(); const t = (await r.text()).replace('window.__v2play={', 'window.__ask=(...a)=>ask(...a);window.__pl=()=>P;window.__say=t=>say(t);window.__v2play={');
    await route.fulfill({ response: r, body: t });
  });
  await quickStartLocal(page, 1, 1);
  const pn = page.locator('body > .qp').first();
  await page.evaluate(() => {
    window.__said = []; window.__say('Chọn câu đúng để khinh khí cầu cất cánh:');
    window.__ask(window.__pl()[0], { id: 't-vi', tag: 'Kế hoạch', q: 'Chọn câu đúng để khinh khí cầu cất cánh:', sq: 'Choose the correct sentence.', opts: ['I want to go.', 'I wants to go.', 'I want go.', 'I want to going.'], ans: 'I want to go.', say: 'I want to go.', time: 30 }, () => {});
  });
  await expect(pn.locator('.qtext')).toContainText('Chọn câu đúng');
  await expect(pn.locator('.listen')).toBeVisible();
  // tự đọc bản tiếng Anh khi bảng hiện ra; bấm nút cũng đọc bản đó
  await expect.poll(() => page.evaluate(() => window.__said.slice())).toContain('Choose the correct sentence.');
  await page.evaluate(() => { window.__said = []; document.querySelector('body > .qp .listen').click(); });
  await expect.poll(() => page.evaluate(() => window.__said.slice())).toContain('Choose the correct sentence.');
  expect(await page.evaluate(() => window.__said.filter(t => /[ăâđêôơư]/i.test(t)))).toEqual([]);
  // Bấm đúng rồi đọc nút Nghe NGAY trong cùng một lệnh: bảng tự đóng sau 1 s nên chờ bằng expect sẽ chạy đua trên máy CI chậm
  const after = await page.evaluate(() => {
    const q = document.querySelector('body > .qp'), b = [...q.querySelectorAll('.opts button')].find(x => /I want to go\.$/.test(x.textContent));
    b.click();
    const l = q.querySelector('.listen');
    return { shown: getComputedStyle(l).display !== 'none', text: l.textContent };
  });
  expect(after).toEqual({ shown: true, text: 'Nghe đáp án' });
});
