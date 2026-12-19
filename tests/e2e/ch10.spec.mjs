// Chương 10 (Núi Lửa) chạy từ file chương dino/ch/ch10.js: lấy đá ở đống đá bằng câu ôn tập (+1 tường đá),
// đủ tường thì Rồng lửa hiện ở đấu trường; trả lời đúng 3 câu Từ vựng thì sang vòng 2 (Nghe).
// Tiến độ đấu rồng vẫn nằm trong khóa `dr` của bản lưu như bản cũ và "chơi tiếp" khôi phục lại.
import { test, expect } from './fixtures.mjs';
import { quickStartLocal, openGame, startLocal, panel, solve } from './helpers.mjs';

// Dung nham dâng 20 giây cuối mỗi 80 giây: giữ đồng hồ giả ở đầu chu kỳ để thông báo dung nham không chen vào.
const clockAtStart = () => {
  const real = Date.now.bind(Date), base = real();
  window.__dOff = (base % 80000) - 2000;
  Date.now = () => real() - window.__dOff;
  setInterval(() => { const t = (Date.now() / 1000) % 80; if (t > 2 && t < 60) window.__dOff += (t - 2) * 1000; }, 1000);
};
// Game tự lưu mỗi 10 giây thời gian chơi; máy CI vẽ chậm thì lâu hơn nhiều, nên chờ tới 90 giây.
const save = page => page.evaluate(() => JSON.parse(localStorage.getItem((k=>k+':'+(p=>k.startsWith('dinoSave:duo')?p[0].code+'+'+p[1].code:p[0].code)(JSON.parse(localStorage.getItem('dinoPl'))))('dinoSave:solo:c10')) || '{}'));
const goTo = (page, x, z) => page.evaluate(([x, z]) => { const g = window.__v2play.P[0].d.g.position; g.set(x, g.y, z); }, [x, z]);

async function act(page, label) {
  await expect(page.locator('#actHint')).toContainText(label, { timeout: 30_000 });
  await page.keyboard.press('KeyF');
}
async function answerRight(page) {
  const pn = panel(page);
  await expect(pn).toBeVisible();
  const s = await solve(page);
  expect(s.idx, JSON.stringify(s)).toBeGreaterThanOrEqual(0);
  await pn.locator('.opts button').nth(s.idx).click();
  await expect(pn).toBeHidden({ timeout: 15_000 });
}

test('chương 10 từ file chương: lấy đá bằng câu ôn tập, Rồng lửa hiện ở đấu trường, đấu vòng 1, chơi tiếp giữ khóa dr', async ({ page }) => {
  test.setTimeout(360_000);
  await page.addInitScript(clockAtStart);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await quickStartLocal(page, 10, 1);
  await expect(page.locator('#eggs')).toHaveText('0/6');

  // Đống đá: nhóm có đốm sáng màu cam (0xffb060); lấy đống gần giữa đảo nhất
  const pile = await page.evaluate(() => {
    const H = window.__v2play, L = [];
    H.scene.traverse(o => { if (o.isSprite && o.material.color.getHex() === 0xffb060 && o.parent && o.parent.parent) { const p = o.parent.parent.position; L.push({ x: p.x, z: p.z }); } });
    L.sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z));
    return { n: L.length, p: L[0] };
  });
  // 24 đống ở giữa đảo như cũ, đảo rộng (x5) thêm đống ở vùng mới: bằng số bụi của game
  expect(pile.n).toBe(await page.evaluate(() => window.__v2play.bushes.length));
  expect(pile.n).toBeGreaterThanOrEqual(24);
  await goTo(page, pile.p.x + 1.6, pile.p.z);
  // Câu ôn tập chọn ngẫu nhiên loại câu: cho lần gọi Math.random ngay trong makeReview trả 0.01 để ra câu Từ vựng
  // (test giải được); mọi lần gọi khác vẫn ngẫu nhiên như thường.
  await page.evaluate(() => { const mr = window.__mr = Math.random; Math.random = () => /makeReview/.test((new Error().stack || '').split('\n')[2] || '') ? 0.01 : mr(); });
  await act(page, 'Lấy đá xây tường');
  await expect(panel(page)).toBeVisible();
  await page.evaluate(() => { Math.random = window.__mr; });
  await expect(panel(page).locator('.tag')).toContainText('Ôn tập');
  await answerRight(page);
  await expect(page.locator('body')).toContainText('mang được khối đá! Tường đá: 1/6');
  await expect(page.locator('#eggs')).toHaveText('1/6');
  await expect.poll(async () => (await save(page)).sh, { timeout: 90_000 }).toBe(1);

  // Chơi tiếp với tường đã xong (6 khối) và vòng 1 đã trúng 2 câu: rồng thức dậy, ô mục tiêu hiện tiến độ đấu
  // (sửa bản lưu sau khi mở lại trang: lúc rời trang game tự lưu đè)
  await openGame(page, '?ch=10');
  await page.evaluate(() => { const s = JSON.parse(localStorage.getItem((k=>k+':'+(p=>k.startsWith('dinoSave:duo')?p[0].code+'+'+p[1].code:p[0].code)(JSON.parse(localStorage.getItem('dinoPl'))))('dinoSave:solo:c10'))); s.sh = 6; s.dr = [0, 2]; localStorage.setItem((k=>k+':'+(p=>k.startsWith('dinoSave:duo')?p[0].code+'+'+p[1].code:p[0].code)(JSON.parse(localStorage.getItem('dinoPl'))))('dinoSave:solo:c10'), JSON.stringify(s)); });
  await startLocal(page, { resume: true });
  // (bản lưu đã có tiến độ `dr` nên rồng hiện luôn, không có thông báo thức dậy, như bản cũ)
  await expect(page.locator('#eggs')).toHaveText('vòng 1/3 · 2/3');
  await expect.poll(() => page.evaluate(() => { let v = 0; window.__v2play.scene.traverse(o => { if (o.visible && o.scale.x > 2.5 && Math.abs(o.position.x - 24) < .1 && Math.abs(o.position.z + 43) < .1) v++; }); return v; })).toBe(1);
  await expect(page.locator('#misT')).toHaveText('Đấu Rồng lửa ở đấu trường');

  // Đấu trường ở (24, -40): vòng 1 là Từ vựng
  await goTo(page, 24, -34);
  const stars = await page.evaluate(() => window.__v2play.P[0].stars);
  await act(page, 'Đấu Rồng lửa');
  await answerRight(page);
  await expect(page.locator('body')).toContainText('Rồng lửa yếu đi! Vòng 2: Nghe.');
  await expect(page.locator('#eggs')).toHaveText('vòng 2/3 · 0/3');
  expect(await page.evaluate(() => window.__v2play.P[0].stars)).toBeGreaterThanOrEqual(stars + 15);
  await expect.poll(async () => (await save(page)).dr, { timeout: 90_000 }).toEqual([1, 0]);
  expect(errors).toEqual([]);
});
