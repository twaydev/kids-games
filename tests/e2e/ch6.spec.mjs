// Chương 6 (Núi Tuyết) chạy từ file chương dino/ch/ch6.js: lửa trại đúng chỗ, đẽo khối băng bằng câu xếp chữ thì nhà
// băng thêm một khối (bản lưu `sh`), bão tuyết tới theo đồng hồ (thanh mục tiêu ghi "Bão tuyết!"), đứng gần lửa trại
// đỡ đói hơn hẳn đứng ngoài bão, hết bão thì báo.
import { test, expect } from './fixtures.mjs';
import { quickStartLocal, panel } from './helpers.mjs';

// Giữ đồng hồ giả ở đầu chu kỳ 100 giây (chưa có bão) tới khi test đặt window.__noPin; window.__dOff đổi được.
const clockAtStart = () => {
  const real = Date.now.bind(Date), base = real();
  window.__dOff = (base % 100000) - 2000;
  Date.now = () => real() - window.__dOff;
  setInterval(() => { if (window.__noPin) return; const t = (Date.now() / 1000) % 100; if (t > 2 && t < 78) window.__dOff += (t - 2) * 1000; }, 1000);
};
// Bọc móc bushQ của file chương để test đọc được câu xếp chữ vừa ra (window.__lastQ)
const peekBushQ = () => {
  window.DCH = new Proxy({}, { set(t, k, f) { t[k] = G => { const m = f(G); const q0 = m.bushQ; if (q0) m.bushQ = p => (window.__lastQ = q0(p)); return m; }; return true; } });
};
// Dời đồng hồ giả tới giây s của chu kỳ 100 giây
const clockTo = (page, s) => page.evaluate(s => { window.__noPin = true; const t = Date.now() / 1000; window.__dOff -= ((s - t % 100 + 100) % 100) * 1000; }, s);
const save = page => page.evaluate(() => JSON.parse(localStorage.getItem((k=>k+':'+(p=>k.startsWith('dinoSave:duo')?p[0].code+'+'+p[1].code:p[0].code)(JSON.parse(localStorage.getItem('dinoPl'))))('dinoSave:solo:c6')) || '{}'));
const goTo = (page, x, z) => page.evaluate(([x, z]) => { const g = window.__v2play.P[0].d.g.position; g.set(x, g.y, z); }, [x, z]);
const food = page => page.evaluate(() => window.__v2play.P[0].food);

test('chương 6 từ file chương: đẽo khối băng bằng câu xếp chữ, bão tuyết, lửa trại sưởi ấm', async ({ page }) => {
  test.setTimeout(360_000);
  await page.addInitScript(clockAtStart);
  await page.addInitScript(peekBushQ);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await quickStartLocal(page, 6, 1);
  const F = await page.evaluate(() => window.__v2play.LMK.fire);
  expect(F).toMatchObject({ x: 9, z: -15, n: 'campfire' });

  // Khối băng: nhóm có đốm sáng màu 0xbfe8ff (dựng bằng móc bush của chương)
  const ice = await page.evaluate(() => {
    const out = []; window.__v2play.scene.traverse(o => { if (o.isSprite && o.material.color.getHex() === 0xbfe8ff) { const g = o.parent.parent; out.push([g.position.x, g.position.z]); } });
    return out;
  });
  // 24 khối ở giữa đảo như cũ, đảo rộng (x5) thêm khối ở vùng mới: bằng số bụi của game
  expect(ice.length).toBe(await page.evaluate(() => window.__v2play.bushes.length));
  expect(ice.length).toBeGreaterThanOrEqual(24);
  const [bx, bz] = ice[0];
  await goTo(page, bx + 1.5, bz);
  await expect(page.locator('#actHint')).toContainText('Đẽo khối băng');
  await page.keyboard.press('KeyF');
  const pn = panel(page);
  await expect(pn).toBeVisible();
  await expect(pn).toContainText('Chạm các từ theo đúng thứ tự');
  // Chạm hết các từ theo thứ tự bất kỳ; xong thì nút đầu tiên luôn là câu đúng
  // Câu xếp chữ đến từ móc bushQ của chương (bọc lại ở peekBushQ để biết thứ tự đúng): chạm các từ đúng thứ tự
  const order = await page.evaluate(() => window.__lastQ && window.__lastQ.order);
  expect(order.length).toBeGreaterThan(1);
  await expect(pn.locator('.opts .chip:not(.undo)')).toHaveCount(order.length);
  for (const w of order) {
    const k = await pn.evaluate((el, w) => [...el.querySelectorAll('.opts .chip:not(.undo)')].findIndex(b => !b.disabled && b.textContent === w), w);
    expect(k).toBeGreaterThanOrEqual(0);
    await pn.locator('.opts .chip:not(.undo)').nth(k).click();
  }
  await expect(pn).toBeHidden({ timeout: 15_000 });
  await expect(page.locator('body')).toContainText('đẽo được khối băng! Nhà băng: 1/');
  await expect.poll(async () => (await save(page)).sh, { timeout: 90_000 }).toBe(1);

  // Bão tuyết (giây 79–100 của chu kỳ)
  await clockTo(page, 82);
  await expect(page.locator('body')).toContainText('Bão tuyết! Đói nhanh gấp đôi');
  await expect(page.locator('#eggs')).toContainText('Bão tuyết!');
  // Trong bão: đứng xa lửa trại đói nhanh hơn hẳn đứng cạnh lửa trại (hệ số 3 so với .3)
  await page.evaluate(() => { window.__v2play.P[0].food = 100; });
  await goTo(page, F.x + 4, F.z);
  let f0 = await food(page); await page.waitForTimeout(3000); const near = f0 - await food(page);
  await goTo(page, F.x - 30, F.z + 30);
  f0 = await food(page); await page.waitForTimeout(3000); const far = f0 - await food(page);
  expect(far).toBeGreaterThan(0);
  expect(near * 3).toBeLessThan(far);

  await clockTo(page, 5);
  await expect(page.locator('body')).toContainText('Hết bão rồi!');
  await expect(page.locator('#eggs')).not.toContainText('Bão tuyết!');
  expect(errors).toEqual([]);
});
