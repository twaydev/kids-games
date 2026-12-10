// Nhiệm vụ ngày, chuỗi ngày học và linh vật Mầm trên trang đầu.
import { test, expect } from './fixtures.mjs';
import { openGame, quickStartLocal, openSolvable } from './helpers.mjs';

const ymd = (d = new Date()) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const code = page => page.evaluate(() => JSON.parse(localStorage.getItem('dinoPl'))[0].code);
// Bản v2 (dino2/play) tách từ v1 trước khi thẻ bé được gộp với lời Mầm: phần giao diện này chỉ kiểm tra ở v1
const V1 = process.env.E2E_GAME !== 'v2';
const ls = (page, k) => page.evaluate(k => JSON.parse(localStorage.getItem(k) || 'null'), k);

test('trang đầu: thẻ nhiệm vụ ngày, chuỗi ngày và linh vật Mầm', async ({ page }) => {
  await openGame(page);
  const box = page.locator('#daily');
  await expect(box).toBeVisible();
  // Mầm và câu nhắc nằm trên thẻ bé (gộp lời chào + chuỗi ngày học)
  if (V1) {
    await expect(page.locator('#kcMas')).toHaveAttribute('src', 'img/mascot.svg');
    await expect(page.locator('#kcName')).toHaveText(/^Chào .+!$/);
    await expect(page.locator('#kcTip')).toHaveText('Làm 1 nhiệm vụ để mở chuỗi 🔥');
    await expect(box.locator('.dRk')).toHaveAttribute('href', '/xep-hang');
    // Bấm ô xếp hạng: mở màn Bảng xếp hạng ngay trong game (không rời sang trang chủ), Quay lại về trang đầu
    await box.locator('.dRk').click();
    await expect(page.locator('#scrRank')).toBeVisible();
    await expect(page).not.toHaveURL(/xep-hang/);
    await expect(page.locator('#rkPod > div')).toHaveCount(3);
    await page.locator('#scrRank .back').click();
    await expect(page.locator('#scrHome')).toBeVisible();
  }
  await expect(box.locator('.dEv')).toHaveCount(0); // không có sự kiện (?event=none)
  await expect(box.locator('.dHd span')).toHaveText('0/3');
  await expect(box.locator('.dQ')).toHaveCount(3);
  await expect(box.locator('.dQ').first().locator('.dT')).toHaveText('Trả lời đúng 8 câu');
  await expect(box.locator('.dQ .dN')).toHaveText([/^0\/\d+$/, /^0\/\d+$/, /^0\/\d+$/]);
  if (V1) await expect(box.locator('.dDots .on')).toHaveCount(0);
  // Nhiệm vụ trên thẻ khớp dữ liệu đã lưu
  const D = await ls(page, 'dinoDaily:' + await code(page));
  expect(D.d).toBe(ymd());
  expect(D.q.map(x => x.k)[0]).toBe('ok');
});

test('trả lời đúng: xong nhiệm vụ, chuỗi ngày tăng, thưởng sao, thẻ cập nhật', async ({ page }) => {
  await openGame(page);
  const c = await code(page);
  const y = new Date(); y.setDate(y.getDate() - 1);
  // Hôm qua đã học (chuỗi 2), hôm nay đã đúng 7/8 câu: một câu đúng nữa là xong nhiệm vụ và lên chuỗi 3
  await page.evaluate(([c, t, y]) => {
    localStorage.setItem('dinoDaily:' + c, JSON.stringify({ d: t, q: [{ k: 'ok', n: 8, c: 7 }, { k: 'hunt', n: 3, c: 0 }, { k: 'spk', n: 2, c: 0 }], all: 0 }));
    localStorage.setItem('dinoStreak:' + c, JSON.stringify({ n: 2, last: y, best: 2, sw: '' }));
  }, [c, ymd(), ymd(y)]);
  await quickStartLocal(page, 1, 1);
  const { pn, s } = await openSolvable(page);
  const stars0 = +(await page.locator('#taS').textContent());
  await page.keyboard.press(`Digit${s.idx + 1}`);
  await expect(pn.locator('.fb')).toHaveClass(/\bok\b/);
  await expect.poll(() => ls(page, 'dinoStreak:' + c)).toMatchObject({ n: 3, last: ymd(), best: 3 });
  expect((await ls(page, 'dinoDaily:' + c)).q[0].c).toBe(8);
  // câu đúng + 10 (nhiệm vụ) + 20 (mốc 3 ngày). Không kiểm tra lời nhắn (toast): cái sau đè cái trước, máy chậm dễ lỡ.
  await expect.poll(async () => +(await page.locator('#taS').textContent())).toBeGreaterThanOrEqual(stars0 + 30);

  // Về trang đầu: thẻ hiện 1/3, chuỗi 3 ngày
  await page.goto('/dino/');
  const box = page.locator('#daily');
  await expect(box.locator('.dHd span')).toHaveText('1/3');
  await expect(box.locator('.dQ').first()).toHaveClass(/\bok\b/);
  await expect(box.locator('.dQ').first().locator('.dN')).toHaveText('8/8');
  if (V1) {
    await expect(page.locator('#kcTip')).toHaveText('🔥 3 ngày liền · còn 2 nhiệm vụ nữa thôi!');
    await expect(box.locator('.dDots .on')).toHaveCount(3);
  }
});
