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
  await expect(pn.locator('.fb')).toContainText('Đáp án là: ' + s.opts[s.idx]);
  await expect(pn.locator('.fb')).toBeVisible(); // trả lời sai: vẫn hiện dòng đáp án trong bảng, không có pháo hoa
  await expect(page.locator('.fwTxt')).toHaveCount(0);
  await expect(pn.locator('.opts button').nth(wrong)).toHaveClass('no');
  await expect(pn.locator('.opts button').nth(s.idx)).toHaveClass('ok');
  // A wrong answer waits for "Tiếp tục" (F also works).
  await expect(pn.locator('.next')).toBeVisible();
  await page.keyboard.press('KeyF');
  await expect(pn).toBeHidden();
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
