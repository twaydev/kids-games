// Chương 8 (Hang Pha lê) chạy từ file chương dino/ch/ch8.js: tới cột pha lê, trả lời câu so sánh (nhìn hình các viên
// pha lê) để thắp sáng cột (+20 sao); trạng thái cột nằm trong khóa `fl` của bản lưu như bản cũ và "chơi tiếp" khôi
// phục lại; đá rơi chắn một cột thì Dọn đá bằng câu ngữ pháp đúng (+10 sao); đuốc sắp tắt thì cảnh báo, trả lời đúng
// thì đuốc sáng lại.
import { test, expect } from './fixtures.mjs';
import { quickStartLocal, openGame, startLocal, panel, solve } from './helpers.mjs';

// Đồng hồ giả: giữ ở giây 10 của chu kỳ 220 giây (lượt đá rơi chẵn, có một cột bị chắn), để đá không tự dọn giữa test
// dù máy chậm.
const clockPinned = () => {
  const real = Date.now.bind(Date), base = real();
  window.__dOff = (base % 220000) - 10000;
  Date.now = () => real() - window.__dOff;
  setInterval(() => { const t = (Date.now() / 1000) % 220; if (t > 10 && t < 100) window.__dOff += (t - 10) * 1000; }, 1000);
};
const save = page => page.evaluate(() => JSON.parse(localStorage.getItem((k=>k+':'+(p=>k.startsWith('dinoSave:duo')?p[0].code+'+'+p[1].code:p[0].code)(JSON.parse(localStorage.getItem('dinoPl'))))('dinoSave:solo:c8')) || '{}'));
const goTo = (page, x, z) => page.evaluate(([x, z]) => { const g = window.__v2play.P[0].d.g.position; g.set(x, g.y, z); }, [x, z]);
const stars = page => page.evaluate(() => window.__v2play.P[0].stars);
// cột bị đá chắn ở lượt hiện tại (cùng công thức với ch8.js): chọn trong các cột chưa sáng lúc lượt bắt đầu
const blocked = (page, lit = []) => page.evaluate(lit => {
  const sl = Math.floor(Date.now() / 1000 / 110), un = [0, 1, 2, 3, 4].filter(k => !lit.includes(k));
  return sl % 2 ? -1 : un[(Math.imul(sl, 2654435761) >>> 0) % un.length];
}, lit);

async function act(page, label) {
  await expect(page.locator('#actHint')).toContainText(label);
  await page.keyboard.press('KeyF');
}
// Câu so sánh: đọc chiều cao các viên pha lê trong hình (đỉnh đa giác), suy ra đáp án theo câu hỏi.
async function cmpAnswer(pn) {
  return pn.evaluate(el => {
    const NAME = { ff4a5a: 'red', '4aa8ff': 'blue', '4ae07a': 'green', ffd23f: 'yellow', b06aff: 'purple', ff7ac8: 'pink' };
    const cr = [...el.querySelectorAll('svg polygon')].map(p => ({ c: NAME[p.getAttribute('fill').slice(1)], top: Math.min(...p.getAttribute('points').split(' ').map(s => +s.split(',')[1])) }));
    const by = cr.sort((a, b) => a.top - b.top).map(o => o.c); // cao nhất trước
    const q = el.querySelector('.qtext').textContent;
    const ans = /second tallest|taller than the .* but shorter/.test(q) ? by[1] : /not as tall/.test(q) ? by[2] : /biggest|tallest/.test(q) ? by[0] : by[3];
    const opts = [...el.querySelectorAll('.opts button')].map(b => b.lastChild.textContent.trim());
    return { q, ans, opts, idx: opts.indexOf(ans) };
  });
}
async function pick(pn, idx, wrong) {
  await pn.locator('.opts button').nth(idx).click();
  if (wrong) await pn.locator('.next:visible').click({ timeout: 5000 }).catch(() => {}); // câu sai cũng tự đóng, bấm "Tiếp tục" nếu còn kịp
  await expect(pn).toBeHidden({ timeout: 15_000 });
}

test('chương 8 từ file chương: thắp cột pha lê, chơi tiếp, dọn đá rơi, đuốc', async ({ page }) => {
  test.setTimeout(360_000);
  await page.addInitScript(clockPinned);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await quickStartLocal(page, 8, 1);
  const PIL = await page.evaluate(() => Object.values(window.__v2play.LMK));
  expect(PIL).toHaveLength(5);
  expect(PIL[0]).toMatchObject({ x: 18, z: -8 });
  const b0 = await blocked(page);
  expect(b0).toBeGreaterThanOrEqual(0);
  const i = b0 === 0 ? 1 : 0, L = PIL[i];

  // Cột chưa bị chắn: trả lời sai thì cột chưa sáng, trả lời đúng thì sáng (+20 sao, 1/5)
  await goTo(page, L.x - 3, L.z);
  await act(page, 'Thắp sáng cột');
  let pn = panel(page);
  await expect(pn).toBeVisible();
  await expect(pn.locator('svg polygon')).toHaveCount(4);
  let s = await cmpAnswer(pn);
  expect(s.idx, JSON.stringify(s)).toBeGreaterThanOrEqual(0);
  await pick(pn, (s.idx + 1) % s.opts.length, true);
  await expect(page.locator('body')).toContainText('Cột chưa sáng');
  const st0 = await stars(page);
  await act(page, 'Thắp sáng cột');
  s = await cmpAnswer(pn);
  await pick(pn, s.idx);
  await expect(page.locator('body')).toContainText('thắp sáng một cột pha lê! 1/5');
  expect(await stars(page)).toBe(st0 + 20);
  await expect.poll(async () => (await save(page)).fl, { timeout: 90_000 }).toEqual([0, 1, 2, 3, 4].map(k => k === i ? 1 : 0));
  expect((await save(page)).sh).toBe(1);

  // Chơi tiếp: cột vẫn sáng (không còn nút Thắp sáng cột ở đó)
  await openGame(page, '?ch=8');
  await startLocal(page, { resume: true });
  await goTo(page, L.x - 3, L.z);
  await page.waitForTimeout(800);
  await expect(page.locator('#actHint')).not.toContainText('Thắp sáng cột');

  // Mở lại trang thì lượt đá rơi tính lại từ các cột chưa sáng (cột i đã sáng)
  const b = await blocked(page, [i]), B = PIL[b];
  // Đá rơi chắn cột b: bấm Dọn đá, trả lời câu ngữ pháp đúng thì +10 sao, cột lại thắp được
  await goTo(page, B.x - 3, B.z);
  await act(page, 'Dọn đá');
  pn = panel(page);
  await expect(pn).toBeVisible();
  const g = await solve(page);
  expect(g.idx, JSON.stringify(g)).toBeGreaterThanOrEqual(0);
  const st1 = await stars(page);
  await pick(pn, g.idx);
  await expect(page.locator('body')).toContainText('dọn xong đá');
  expect(await stars(page)).toBe(st1 + 10);
  await expect(page.locator('#actHint')).toContainText('Thắp sáng cột');

  // Đuốc sắp tắt: thẻ bé báo đỏ; trả lời đúng thì đuốc sáng lại
  await page.evaluate(() => { window.__v2play.P[0].torch = .1; });
  await expect(page.locator('#taFood')).toHaveClass(/low/);
  await expect(page.locator('body')).toContainText('Đuốc sắp tắt!');
  await act(page, 'Thắp sáng cột');
  s = await cmpAnswer(pn);
  await pick(pn, s.idx);
  expect(await page.evaluate(() => window.__v2play.P[0].torch)).toBeGreaterThan(.9);
  await expect(page.locator('#taFood')).not.toHaveClass(/low/);
  expect(errors).toEqual([]);
});
