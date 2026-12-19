// Chương 4 (Làng Nấm) chạy từ file chương dino/ch/ch4.js: đọc việc dân làng nhờ, tới sai chỗ thì bị nhắc, tới sớm thì
// "Chưa đến giờ", tới đúng chỗ đúng giờ thì xong một việc (+15 sao, 1/5, lưu vào bản lưu); chợ phiên ở tháp đồng hồ:
// xếp đúng các việc trong ngày thì +20 sao.
import { test, expect } from './fixtures.mjs';
import { quickStartLocal, panel } from './helpers.mjs';

// Đồng hồ giả: Date.now = giờ thật - window.__dOff. Khi đặt window.__pin (ms), mỗi 0,5 giây kéo đồng hồ về lại __pin
// nếu đã trôi quá 3 giây, để máy CI chậm vẫn đứng trong khung giờ của việc / chợ phiên.
const fakeClock = () => {
  const real = Date.now.bind(Date);
  window.__dOff = 0;
  Date.now = () => real() - window.__dOff;
  window.__setNow = ms => { window.__dOff = real() - ms; window.__pin = ms; };
  setInterval(() => { if (window.__pin == null) return; const d = Date.now() - window.__pin; if (d > 3000 || d < 0) window.__dOff += d; }, 500);
};
const save = page => page.evaluate(() => JSON.parse(localStorage.getItem((k=>k+':'+(p=>k.startsWith('dinoSave:duo')?p[0].code+'+'+p[1].code:p[0].code)(JSON.parse(localStorage.getItem('dinoPl'))))('dinoSave:solo:c4')) || '{}'));
const goTo = (page, x, z) => page.evaluate(([x, z]) => { const g = window.__v2play.P[0].d.g.position; g.set(x, g.y, z); }, [x, z]);
// Đứng trước một địa điểm, lùi về phía giữa đảo 3 đơn vị (ngoài vật cản của nhà, trong bán kính nút bấm)
// (chờ một chút để nút bấm cập nhật theo chỗ mới, không bấm nhầm nút của chỗ cũ)
const before = async (page, L) => { const d = Math.hypot(L.x, L.z) || 1; await goTo(page, L.x - L.x / d * 3, L.z - L.z / d * 3); await page.waitForTimeout(1200); };
async function act(page, label) {
  await expect(page.locator('#actHint')).toContainText(label, { timeout: 20_000 });
  await page.keyboard.press('KeyF');
}
const PHRASE = { coop: 'feed the chickens', well: 'water from the well', flowers: 'water the flowers', bakery: 'bake the bread', bell: 'ring the school bell', clothes: 'hang up the clothes' };
// Giờ làng (phút) = giây thật x 2. Việc của bé Starters (JOFF 0) rơi vào các mốc chia hết cho 120 phút làng.
const vNow = page => page.evaluate(() => Math.floor(Date.now() / 1000 * 2));

test('chương 4 từ file chương: việc dân làng theo giờ, sai chỗ, chưa đến giờ, làm xong, chợ phiên', async ({ page }) => {
  test.setTimeout(360_000);
  await page.addInitScript(fakeClock);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await quickStartLocal(page, 4, 1);
  const LMK = await page.evaluate(() => window.__v2play.LMK);
  expect(Object.keys(LMK)).toEqual(['clock', 'coop', 'well', 'flowers', 'bakery', 'bell', 'clothes']);
  await expect(page.locator('#tmT')).toHaveText('Việc dân làng nhờ');

  // Mốc việc kế tiếp T (phút làng): đặt đồng hồ trước T 40 phút làng (20 giây thật), không trúng chợ phiên.
  const now = await vNow(page), T = (Math.floor(now / 120) + 2) * 120;
  await page.evaluate(ms => window.__setNow(ms), (T - 40) * 500);
  // chờ bảng việc vẽ lại theo giờ giả (đồng hồ số của bé Starters hiện giờ làng), rồi mới đọc việc
  const hh = Math.floor(((T - 40) % 720) / 60) || 12;
  await expect(page.locator('#vd')).toHaveText(new RegExp('^' + hh + ':[2-5]\\d$'), { timeout: 20_000 });
  const jobOf = t => Object.keys(PHRASE).find(k => t.toLowerCase().includes(PHRASE[k])) || null;
  await expect.poll(async () => jobOf(await page.locator('#tmL span').first().textContent()), { timeout: 20_000 }).not.toBeNull();
  const job = (await page.locator('#tmL span').first().textContent()).toLowerCase();
  const key = Object.keys(PHRASE).find(k => job.includes(PHRASE[k]));
  expect(job).toMatch(/o'clock/);

  // Sai chỗ
  const wrong = Object.keys(PHRASE).find(k => k !== key);
  await before(page, LMK[wrong]);
  await act(page, 'Làm việc');
  await expect(page.locator('body')).toContainText('Việc của bạn không ở đây');
  // Đúng chỗ nhưng sớm
  await before(page, LMK[key]);
  await act(page, 'Làm việc');
  await expect(page.locator('body')).toContainText('Chưa đến giờ');
  expect(await page.evaluate(() => window.__v2play.P[0].stars)).toBe(0);
  // Đúng giờ
  await page.evaluate(ms => window.__setNow(ms), T * 500);
  await page.waitForTimeout(800);
  const s0 = await page.evaluate(() => window.__v2play.P[0].stars);
  await act(page, 'Làm việc');
  await expect(page.locator('body')).toContainText('giúp dân làng xong việc! 1/5');
  await expect(page.locator('#taGv')).toHaveText('1/5');
  await expect(page.locator('#tmN')).toHaveText('2/5');
  expect(await page.evaluate(() => window.__v2play.P[0].stars)).toBe(s0 + 15);
  await expect.poll(async () => (await save(page)).sh, { timeout: 90_000 }).toBe(1);

  // Chợ phiên: giây 100 của chu kỳ 120 giây thật
  const t0 = await page.evaluate(() => Math.floor(Date.now() / 1000 / 120) + 1);
  await page.evaluate(ms => window.__setNow(ms), (t0 * 120 + 100) * 1000);
  // (thông báo chợ phiên có thể bị thông báo "lỡ giờ" đè ngay sau khi nhảy giờ, nên xem nút ở tháp đồng hồ)
  await before(page, LMK.clock);
  const s1 = await page.evaluate(() => window.__v2play.P[0].stars);
  await act(page, 'Chợ phiên');
  const pn = panel(page);
  await expect(pn).toBeVisible();
  const A = ['get up', 'have breakfast', 'go to school', 'have lunch', 'play in the park', 'go to bed'];
  const chips = await pn.locator('.chip:not(.undo)').allTextContents();
  expect(chips).toHaveLength(4);
  for (const w of A.filter(a => chips.includes(a))) await pn.locator('.chip:not(.undo)').filter({ hasText: new RegExp('^' + w + '$') }).click();
  await expect(pn).toBeHidden({ timeout: 15_000 });
  await expect(page.locator('body')).toContainText('xếp đúng việc trong ngày! +20 sao');
  expect(await page.evaluate(() => window.__v2play.P[0].stars)).toBe(s1 + 20);
  // Đã nhận ở phiên này thì không hiện nút nữa
  await page.waitForTimeout(1000);
  await expect(page.locator('#actHint')).toBeHidden();
  expect(errors).toEqual([]);
});
