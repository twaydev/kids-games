// Chương 20 (Đảo Bão) chạy từ file chương dino/ch/ch20.js: thắp hải đăng bằng câu ôn tập, hải đăng đã sáng thì hết nút;
// đủ hải đăng thì Bạch tuộc Bão trồi lên ngoài biển, đấu 3 vòng ở mỏm đá bằng tiến độ chung `dr` (như Rồng lửa chương 10).
import { test, expect } from './fixtures.mjs';
import { quickStartLocal, openGame, startLocal, panel, solve } from './helpers.mjs';

// Game tự lưu mỗi 10 giây thời gian chơi; máy CI vẽ chậm thì lâu hơn nhiều, nên chờ tới 90 giây.
const save = page => page.evaluate(() => JSON.parse(localStorage.getItem((k=>k+':'+(p=>k.startsWith('dinoSave:duo')?p[0].code+'+'+p[1].code:p[0].code)(JSON.parse(localStorage.getItem('dinoPl'))))('dinoSave:solo:c20')) || '{}'));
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

test('chương 20 từ file chương: thắp hải đăng bằng câu ôn tập, đủ hải đăng thì Bạch tuộc Bão trồi lên, đấu vòng 1', async ({ page }) => {
  test.setTimeout(360_000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await quickStartLocal(page, 20, 1);
  await expect(page.locator('#tmT')).toHaveText('Đảo Bão');
  await expect(page.locator('#tmN')).toHaveText('0/6 hải đăng đã sáng');
  const d0 = await page.evaluate(() => window.__v2play.CHM.dbg());
  // 8 hải đăng, 4 ở mép biển vành đất mới; mỏm đá trên cạn, bạch tuộc ngoài biển, còn ẩn
  expect(d0.B).toHaveLength(8);
  expect(d0.B.filter(b => Math.hypot(b.x, b.z) > 85)).toHaveLength(4);
  for (const b of d0.B) expect(b.h).toBeGreaterThan(d0.WY);
  expect(d0.hAR).toBeGreaterThan(d0.WY);
  expect(d0.hOC).toBeLessThan(d0.WY);
  expect(d0.oct).toBe(false);

  // Hải đăng gần nhất: câu ôn tập (ép ra câu Từ vựng để test giải được)
  const b = d0.B[0];
  await goTo(page, b.x + 3, b.z);
  // Câu ôn tập chọn ngẫu nhiên loại câu, câu Từ vựng có lúc là bài nghe chọn hình (test không giải được):
  // lần gọi Math.random ngay trong makeReview trả 0.01 (ra câu Từ vựng), ngay trong makeQ trả 0.99 (không ra bài nghe hình)
  const forceVocab = () => page.evaluate(() => { const mr = window.__mr = window.__mr || Math.random; Math.random = () => { const f = (new Error().stack || '').split('\n')[2] || ''; return /makeReview/.test(f) ? 0.01 : /makeQ/.test(f) ? 0.99 : mr(); }; });
  await forceVocab();
  await act(page, 'Thắp hải đăng');
  await expect(panel(page).locator('.tag')).toContainText('Ôn tập');
  await answerRight(page);
  await page.evaluate(() => { Math.random = window.__mr; });
  await expect(page.locator('body')).toContainText('Hải đăng sáng rồi! 1/6');
  await expect(page.locator('#tmN')).toHaveText('1/6 hải đăng đã sáng');
  expect((await page.evaluate(() => window.__v2play.CHM.dbg())).mask).toBe(1);
  // hải đăng đã sáng: không còn nút thắp
  await goTo(page, b.x + 2.5, b.z + 1);
  await page.waitForTimeout(800);
  expect(await page.locator('#actHint:visible').textContent({ timeout: 1000 }).catch(() => '')).not.toContain('Thắp hải đăng');
  await expect.poll(async () => (await save(page)).sh, { timeout: 90_000 }).toBe(1);

  // Chơi tiếp với 6 hải đăng đã sáng và vòng 1 đã trúng 2 câu: bạch tuộc hiện, thẻ báo vòng đấu
  await openGame(page, '?ch=20');
  await page.evaluate(() => { const s = JSON.parse(localStorage.getItem((k=>k+':'+(p=>k.startsWith('dinoSave:duo')?p[0].code+'+'+p[1].code:p[0].code)(JSON.parse(localStorage.getItem('dinoPl'))))('dinoSave:solo:c20'))); s.sh = 6; s.dr = [0, 2]; localStorage.setItem((k=>k+':'+(p=>k.startsWith('dinoSave:duo')?p[0].code+'+'+p[1].code:p[0].code)(JSON.parse(localStorage.getItem('dinoPl'))))('dinoSave:solo:c20'), JSON.stringify(s)); });
  await startLocal(page, { resume: true });
  await expect(page.locator('#eggs')).toHaveText('vòng 1/3 · 2/3');
  await expect.poll(async () => (await page.evaluate(() => window.__v2play.CHM.dbg())).oct).toBe(true);
  await expect(page.locator('#misT')).toHaveText('Đấu Bạch tuộc Bão ở mỏm đá phía bắc');

  // Mỏm đá ven biển phía bắc: vòng 1 là Từ vựng
  await goTo(page, d0.AR.x, d0.AR.z + 5);
  const stars = await page.evaluate(() => window.__v2play.P[0].stars);
  await forceVocab();
  await act(page, 'Đấu Bạch tuộc Bão');
  await answerRight(page);
  await expect(page.locator('body')).toContainText('Bạch tuộc Bão yếu đi! Vòng 2: Nghe.');
  await expect(page.locator('#eggs')).toHaveText('vòng 2/3 · 0/3');
  expect(await page.evaluate(() => window.__v2play.P[0].stars)).toBeGreaterThanOrEqual(stars + 15);
  await expect.poll(async () => (await save(page)).dr, { timeout: 90_000 }).toEqual([1, 0]);
  expect(errors).toEqual([]);
});
