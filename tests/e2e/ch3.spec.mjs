// Chương 3 (Rừng rậm Kho báu) chạy từ file chương dino/ch/ch3.js: khung bản đồ kho báu hiện câu chỉ dẫn theo trình độ,
// đào sai chỗ thì báo "Không có kho báu ở đây", đào đúng chỗ thì +20 sao, bản đồ chuyển sang kho báu thứ 2, bản lưu có sh=1;
// sương mù tới (giây 76–95 của chu kỳ 95 giây) thì báo.
import { test, expect } from './fixtures.mjs';
import { devices } from '@playwright/test';
import { quickStartLocal } from './helpers.mjs';

// Giữ đồng hồ giả ở đầu chu kỳ 95 giây (chưa có sương mù) tới khi test đặt window.__noPin; window.__dOff đổi được.
const clockAtStart = () => {
  const real = Date.now.bind(Date), base = real();
  window.__dOff = (base % 95000) - 2000;
  Date.now = () => real() - window.__dOff;
  setInterval(() => { if (window.__noPin) return; const t = (Date.now() / 1000) % 95; if (t > 2 && t < 70) window.__dOff += (t - 2) * 1000; }, 1000);
};
const save = page => page.evaluate(() => JSON.parse(localStorage.getItem((k=>k+':'+(p=>k.startsWith('dinoSave:duo')?p[0].code+'+'+p[1].code:p[0].code)(JSON.parse(localStorage.getItem('dinoPl'))))('dinoSave:solo:c3')) || '{}'));
const goTo = (page, x, z) => page.evaluate(([x, z]) => { const g = window.__v2play.P[0].d.g.position; g.set(x, g.y, z); }, [x, z]);

// Như trong ch3.js: chỗ đào và thứ tự bản đồ cố định (kho báu thứ n dùng bản đồ TORD[n])
const SLOTS = { redU: [-24, 4], hutB: [22, 10], boatI: [-8.4, -10], blueN: [10.5, -24], hutF: [22, 18], rockO: [-10, 20], fallU: [0, 52.5], mid: [-17, 12] };
const IDS = ['redU', 'hutB', 'boatI', 'blueN', 'hutF', 'rockO', 'fallU', 'mid'];
const STARTERS = {
  redU: 'The treasure is under the red tree.', hutB: 'The treasure is behind the hut.', boatI: 'The treasure is in the boat.', blueN: 'The treasure is next to the blue tree.',
  hutF: 'The treasure is in front of the hut.', rockO: 'The treasure is on the big rock.', fallU: 'The treasure is under the waterfall.', mid: 'The treasure is between the big rock and the red tree.',
};
const TORD = (() => { const a = IDS.map((_, i) => i); let x = 11; for (let i = a.length - 1; i > 0; i--) { x = (x * 16807) % 2147483647; const j = x % (i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; })();

test('chương 3 từ file chương: bản đồ kho báu, đào sai, đào đúng, bản lưu, sương mù', async ({ page }) => {
  test.setTimeout(300_000);
  await page.addInitScript(clockAtStart);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await quickStartLocal(page, 3, 1);
  expect(await page.evaluate(() => window.__v2play.LMK.hut)).toMatchObject({ x: 22, z: 14 });

  const first = IDS[TORD[0]], second = IDS[TORD[1]];
  await expect(page.locator('#tmap')).toBeVisible({ timeout: 30_000 });
  await expect(page.locator('#tmN')).toHaveText('1/3');
  await expect(page.locator('#tmL')).toContainText(STARTERS[first]);

  // Đào sai chỗ
  const wrong = IDS.find(k => k !== first);
  await goTo(page, ...SLOTS[wrong]);
  await expect(page.locator('#actHint')).toContainText('Đào ở đây');
  const stars = await page.evaluate(() => window.__v2play.P[0].stars);
  await page.keyboard.press('KeyF');
  await expect(page.locator('body')).toContainText('Không có kho báu ở đây');

  // Đào đúng chỗ
  await goTo(page, ...SLOTS[first]);
  await expect(page.locator('#actHint')).toContainText('Đào ở đây');
  await page.waitForTimeout(2700); // chờ hết 2,5 giây nghỉ giữa hai lần đào
  await page.keyboard.press('KeyF');
  await expect(page.locator('body')).toContainText('tìm thấy kho báu! 1/3');
  expect(await page.evaluate(() => window.__v2play.P[0].stars)).toBe(stars + 20);
  await expect(page.locator('#tmN')).toHaveText('2/3');
  await expect(page.locator('#tmL')).toContainText(STARTERS[second]);
  await expect.poll(async () => (await save(page)).sh, { timeout: 90_000 }).toBe(1);

  // Sương mù
  await page.evaluate(() => { window.__noPin = true; const t = Date.now() / 1000; window.__dOff -= ((80 - t % 95 + 95) % 95) * 1000; });
  await expect(page.locator('body')).toContainText('Sương mù! Khó nhìn đường rồi', { timeout: 30_000 });
  expect(errors).toEqual([]);
});

// Điện thoại (iPhone 14 Pro Max, 428 px): bảng các bước cùng chiều rộng với khối nhiệm vụ, luôn nằm dưới khung bản đồ
// (kể cả khi khung hiện ra sau lúc bảng đã mở); bấm "Nghe" khi bảng đang mở thì đọc câu chỉ dẫn và bảng không bị đóng.
test.describe('chương 3 trên điện thoại', () => {
  const { defaultBrowserType, deviceScaleFactor, ...iphone } = devices['iPhone 14 Pro Max'];
  test.use({ ...iphone, deviceScaleFactor: 1 });
  test('bảng các bước không đè khung bản đồ, nút Nghe đọc được khi bảng đang mở', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('dinoMisMini', '0'));
    await quickStartLocal(page, 3, 1);
    const tm = page.locator('#tmap'), mp = page.locator('#misP');
    await expect(page.locator('#misBox #tmap')).toBeVisible({ timeout: 30_000 });
    // Bảng mở lúc khung bản đồ chưa hiện, rồi khung hiện ra: bảng phải dời xuống dưới
    await page.evaluate(() => { document.querySelector('#tmap').hidden = true; });
    await page.locator('#misC').tap();
    await expect(mp).toBeVisible();
    await page.evaluate(() => { document.querySelector('#tmap').hidden = false; });
    const box = () => page.evaluate(() => { const r = q => document.querySelector(q).getBoundingClientRect(); return { b: r('#misBox').bottom, w: r('#misBox').width, t: r('#misP').top, pw: r('#misP').width, tb: r('#tmap').bottom }; });
    await expect.poll(async () => { const r = await box(); return r.t >= r.tb && r.t >= r.b; }).toBe(true);
    const r = await box();
    expect(Math.abs(r.pw - r.w)).toBeLessThan(1);
    await expect(page.locator('#misSt li').last()).toHaveText('Tìm đủ 3 kho báu');
    // Nghe: đọc đúng câu đang hiện, bảng các bước vẫn mở
    const t = (await page.locator('#tmL span').first().textContent()).trim();
    const n0 = await page.evaluate(() => window.__said.length);
    await page.locator('#tmL button').first().tap();
    await expect.poll(() => page.evaluate(n => window.__said.slice(n), n0)).toContain(t);
    await page.waitForTimeout(1000); // chạm chạy ở pointerup, click theo sau bị bỏ: chỉ đọc 1 lần
    expect(await page.evaluate(n => window.__said.slice(n), n0)).toEqual([t]);
    // Bấm chuột (click) vẫn đọc
    const n1 = await page.evaluate(() => window.__said.length);
    await page.locator('#tmL button').first().click();
    await expect.poll(() => page.evaluate(n => window.__said.slice(n), n1)).toEqual([t]);
    await expect(mp).toBeVisible();
    // Chạm ra ngoài (mặt đất) thì bảng đóng
    await page.mouse.click(200, 700);
    await expect(mp).toBeHidden();
  });
});
