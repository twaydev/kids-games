// Chương 7 (Thị trấn Khủng long) chạy từ file chương dino/ch/ch7.js: ra bưu điện trả lời đúng để lấy bưu kiện,
// khung "Bưu kiện của bạn" hiện địa chỉ, giao nhầm nhà thì bị nhắc, giao đúng nhà thì +20 sao và tiến độ 1/5
// (bản lưu `sh`), chỉ đường dẫn tới nhà cần giao.
import { test, expect } from './fixtures.mjs';
import { quickStartLocal, panel, solve } from './helpers.mjs';

const save = page => page.evaluate(() => JSON.parse(localStorage.getItem((k=>k+':'+(p=>k.startsWith('dinoSave:duo')?p[0].code+'+'+p[1].code:p[0].code)(JSON.parse(localStorage.getItem('dinoPl'))))('dinoSave:solo:c7')) || '{}'));
// Đặt khủng long cách mốc L 4 đơn vị về phía cửa (nhà quay mặt về giữa đảo), trong bán kính 5,2 của nút.
const goNear = (page, L) => page.evaluate(L => {
  const g = window.__v2play.P[0].d.g.position, d = Math.hypot(L.x, L.z) || 1;
  g.set(L.x - L.x / d * 4, g.y, L.z - L.z / d * 4);
}, L);

// Bấm F ở chỗ có nút `label`. Con mồi chạy lung tung có thể chen vào đúng lúc bấm (nút đổi thành "Bắt mồi"):
// khi đó trả lời câu hỏi đó cho xong rồi bấm lại.
async function act(page, label, expectText) {
  for (let i = 0; i < 5; i++) {
    await expect(page.locator('#actHint')).toContainText(label, { timeout: 30_000 });
    await page.keyboard.press('KeyF');
    const pn = panel(page);
    if (expectText) {
      const ok = await expect(page.locator('body')).toContainText(expectText, { timeout: 8_000 }).then(() => true, () => false);
      if (ok) return;
    } else if (!(await pn.isVisible().catch(() => false))) {
      await page.waitForTimeout(500);
      if (!(await pn.isVisible())) continue;
    }
    if (!expectText && await pn.locator('.qtext').count() && await pn.isVisible()) return pn;
    if (await pn.isVisible()) await answer(page);
  }
  throw new Error('không bấm được nút ' + label);
}
async function answer(page) {
  const pn = panel(page);
  await expect(pn).toBeVisible();
  const s = await solve(page);
  await page.keyboard.press('Digit' + (s.idx >= 0 ? s.idx + 1 : 1));
  await expect(pn.locator('.fb')).toHaveClass(/\b(ok|no)\b/);
  await pn.locator('.next:visible').click({ timeout: 2000 }).catch(() => {}); // bảng có thể đã tự đóng: không bấm F (F lúc bảng đã đóng sẽ mở việc mới)
  await expect(pn).toBeHidden({ timeout: 30_000 });
}

test('chương 7 từ file chương: lấy bưu kiện, giao nhầm nhà, giao đúng nhà', async ({ page }) => {
  test.setTimeout(360_000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await quickStartLocal(page, 7, 1);
  const L = await page.evaluate(() => window.__v2play.LMK);
  expect(Object.keys(L)).toEqual(['post', 'school', 'hospital', 'bakery', 'library', 'cinema', 'police']);
  expect(L.post).toMatchObject({ x: 0, z: -16 });
  await expect(page.locator('#tmT')).toHaveText('Bưu kiện của bạn');

  // Giao khi chưa có bưu kiện: được nhắc ra bưu điện
  await goNear(page, L.school);
  await act(page, 'Giao hàng', 'lấy bưu kiện trước');

  // Lấy bưu kiện: câu từ vựng, trả lời sai thì thử lại tới khi đúng
  await goNear(page, L.post);
  for (let i = 0; i < 6 && !(await page.evaluate(() => window.__v2play.P[0].parcel)); i++) {
    await act(page, 'Lấy bưu kiện');
    await answer(page);
  }
  const to = await page.evaluate(() => window.__v2play.P[0].parcel);
  expect(Object.keys(L).filter(k => k !== 'post')).toContain(to);
  await expect(page.locator('body')).toContainText('nhận bưu kiện');
  // Kid mặc định ở mức Starters: địa chỉ là câu đầu "Take this parcel to the ..."
  await expect(page.locator('#tmL')).toContainText('Take this parcel to the');
  expect(await page.evaluate(() => { const b = window.__v2play.P[0].box; return !!b && b.visible && b.children.every(m => m.visible); })).toBe(true);

  // Đang cầm thì không lấy thêm
  await act(page, 'Lấy bưu kiện', 'Bạn đang cầm một bưu kiện');

  // Giao nhầm nhà
  const wrong = Object.keys(L).find(k => k !== 'post' && k !== to);
  await goNear(page, L[wrong]);
  await act(page, 'Giao hàng', 'Không phải nhà này');
  expect(await page.evaluate(() => window.__v2play.P[0].parcel)).toBe(to);

  // Giao đúng nhà: +20 sao, 1/5
  await goNear(page, L[to]);
  await expect(page.locator('#actHint')).toContainText('Giao hàng', { timeout: 30_000 });
  const stars = await page.evaluate(() => window.__v2play.P[0].stars);
  await act(page, 'Giao hàng', 'giao hàng đúng nhà! 1/5');
  expect(await page.evaluate(() => window.__v2play.P[0].parcel)).toBeNull();
  // +20 sao (nếu con mồi chen vào và được trả lời thì có thể thêm sao của câu đó)
  expect(await page.evaluate(() => window.__v2play.P[0].stars)).toBeGreaterThanOrEqual(stars + 20);
  await expect(page.locator('#tmN')).toHaveText('1/5 đã giao');
  await expect(page.locator('#tmL')).toContainText('Chưa có bưu kiện');
  // nhóm hộp luôn hiện theo người chơi (tick), hộp thật (các mesh con) thì ẩn khi không cầm bưu kiện, như bản cũ
  expect(await page.evaluate(() => window.__v2play.P[0].box.children.some(m => m.visible))).toBe(false);
  // Game tự lưu mỗi 10 giây thời gian chơi: máy CI vẽ chậm thì lâu hơn nhiều, nên chờ tới 90 giây.
  await expect.poll(async () => (await save(page)).sh, { timeout: 90_000 }).toBe(1);
  expect(errors).toEqual([]);
});
