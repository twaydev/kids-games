// Chương 5 (Thung lũng Trái cây) chạy từ file chương dino/ch/ch5.js: mua hạt ở chợ, gieo, tưới 3 lần bằng câu đếm,
// thu hoạch giỏ quả; trạng thái vườn nằm trong khóa `pl` của bản lưu như bản cũ và "chơi tiếp" khôi phục lại; đàn chim
// tới thì đuổi được bằng câu đúng (+10 sao).
import { test, expect } from './fixtures.mjs';
import { quickStartLocal, openGame, startLocal, panel } from './helpers.mjs';

// Giữ đồng hồ ở đầu chu kỳ 100 giây (chưa có chim) để vườn không bị nút "Đuổi chim" chen vào; window.__dOff đổi được.
const clockAtStart = () => {
  const real = Date.now.bind(Date), base = real();
  window.__dOff = (base % 100000) - 2000;
  Date.now = () => real() - window.__dOff;
  // Máy CI chậm: đoạn trồng cây có thể dài hơn 80 giây và chạm giờ chim tới (chim mổ quả). Mỗi giây kéo đồng hồ giả
  // về giây 2 của chu kỳ (chỉ lùi trong khoảng chưa có chim), tới khi test đặt window.__noPin để gọi chim.
  setInterval(() => { if (window.__noPin) return; const t = (Date.now() / 1000) % 100; if (t > 2 && t < 80) window.__dOff += (t - 2) * 1000; }, 1000);
};
// Game tự lưu mỗi 10 giây thời gian chơi (dt, bị chặn trên mỗi khung): máy CI vẽ chậm thì lâu hơn nhiều, nên chờ tới 90 giây.
const save = page => page.evaluate(() => JSON.parse(localStorage.getItem((k=>k+':'+(p=>k.startsWith('dinoSave:duo')?p[0].code+'+'+p[1].code:p[0].code)(JSON.parse(localStorage.getItem('dinoPl'))))('dinoSave:solo:c5')) || '{}'));
const goTo = (page, x, z) => page.evaluate(([x, z]) => { const g = window.__v2play.P[0].d.g.position; g.set(x, g.y, z); }, [x, z]);

async function act(page, label) {
  await expect(page.locator('#actHint')).toContainText(label);
  await page.keyboard.press('KeyF');
}
async function answerRight(page) {
  const pn = panel(page);
  await expect(pn).toBeVisible();
  // Kid mặc định ở mức Starters: câu đếm có hình quả lặp n lần, đáp án là số n bằng chữ.
  const n = Array.from((await pn.locator('.passage').textContent()).trim()).length;
  const ans = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen'][n];
  const idx = await pn.evaluate((el, ans) => [...el.querySelectorAll('.opts button')].findIndex(b => b.lastChild.textContent.trim() === ans), ans);
  expect(idx).toBeGreaterThanOrEqual(0);
  await pn.locator('.opts button').nth(idx).click();
  await expect(pn).toBeHidden({ timeout: 15_000 });
}

test('chương 5 từ file chương: chợ, gieo, tưới, thu hoạch, chơi tiếp, đuổi chim', async ({ page }) => {
  test.setTimeout(360_000);
  await page.addInitScript(clockAtStart);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await quickStartLocal(page, 5, 1);
  const M = await page.evaluate(() => window.__v2play.LMK.market);
  expect(M).toMatchObject({ x: 16, z: -13 });

  await goTo(page, M.x - 3.6, M.z);
  await act(page, 'Mua hạt giống');
  await answerRight(page);
  await expect.poll(() => page.evaluate(() => window.__v2play.P[0].seed)).toBe(2);

  // Ô vườn đầu tiên ở (-8, 15.5)
  await goTo(page, -8, 15.5);
  await act(page, 'Gieo hạt');
  for (let i = 0; i < 3; i++) { await act(page, 'Tưới cây'); await answerRight(page); }
  await expect(page.locator('#actHint')).toContainText('Thu hoạch');
  await expect.poll(async () => (await save(page)).pl, { timeout: 90_000 }).toEqual([4, 0, 0, 0, 0, 0]);
  expect((await save(page)).sd[0]).toBe(1);

  // Chơi tiếp: ô vườn vẫn đang có quả
  await openGame(page, '?ch=5');
  await startLocal(page, { resume: true });
  await goTo(page, -8, 15.5);
  await act(page, 'Thu hoạch');
  await expect.poll(async () => (await save(page)).sh, { timeout: 90_000 }).toBe(1);
  expect((await save(page)).pl).toEqual([0, 0, 0, 0, 0, 0]);

  // Đàn chim tới (giây 81–100 của chu kỳ): đứng trong vườn, bấm Đuổi chim, trả lời đúng thì +10 sao
  await page.evaluate(() => { window.__noPin = true; const t = Date.now() / 1000; window.__dOff -= ((85 - t % 100 + 100) % 100) * 1000; });
  const stars = await page.evaluate(() => window.__v2play.P[0].stars);
  await act(page, 'Đuổi chim');
  await answerRight(page);
  await expect(page.locator('body')).toContainText('đuổi được đàn chim');
  expect(await page.evaluate(() => window.__v2play.P[0].stars)).toBe(stars + 10);
  expect(errors).toEqual([]);
});
