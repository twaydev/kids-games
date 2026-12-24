// Các chương dùng khung chung dino/kit.js (có `kit` trong chapters.js, từ chương 21): mỗi chương một lượt chơi đủ:
// thẻ hiện đúng khung, chọn nhầm vật thì bị nhắc (không có câu hỏi), chọn đúng và trả lời đúng thì vật đi theo,
// dẫn tới điểm giao, bấm Giao thì +20 sao, mục tiêu 1/5 và thẻ chuyển sang vật tiếp theo.
import { test, expect } from './fixtures.mjs';
import fs from 'node:fs';
import vm from 'node:vm';
import { quickStartLocal, openGame, startLocal, panel, solve } from './helpers.mjs';

const CHS = (() => { const c = { location: { search: '' } }; vm.runInNewContext(fs.readFileSync(new URL('../../dino/chapters.js', import.meta.url), 'utf8'), c); return c.DINO_CHAPTERS; })();
const KIT = Object.keys(CHS).filter(n => CHS[n].kit).map(Number);

const dbg = page => page.evaluate(() => window.__v2play.CHM.dbg());
// Đặt khủng long cạnh vật thứ i (vật có thể đang đi theo nên gọi lại trước mỗi lần bấm)
const goTo = (page, i) => page.evaluate(i => {
  const H = window.__v2play, a = H.CHM.dbg().A[i], g = H.P[0].d.g.position; g.set(a.x + 1.2, g.y, a.z + .6);
}, i);

async function answer(page) {
  const pn = panel(page);
  await expect(pn).toBeVisible();
  const s = await solve(page);
  // Thử lần lượt đáp án (đáp án đoán được trước): trả lời sai thì bảng vẫn mở cho thử lại; máy CI chậm thì phím đầu có thể bị bỏ lỡ
  const order = [s.idx >= 0 ? s.idx : 0, 0, 1, 2, 3].filter((v, i, a) => a.indexOf(v) === i);
  for (const k of order) {
    if (!(await pn.isVisible())) break;
    const cls = async () => (await pn.locator('.fb').getAttribute('class').catch(() => '')) || '';
    if (/\bok\b/.test(await cls())) break;
    await page.keyboard.press('Digit' + (k + 1));
    await page.waitForTimeout(1500);
    if (/\bok\b/.test(await cls()) || !(await pn.isVisible())) break;
  }
  await expect(pn.locator('.fb')).toHaveClass(/\b(ok|no)\b/).catch(() => {});
  await pn.locator('.next:visible').click({ timeout: 2000 }).catch(() => {});
  await expect(pn).toBeHidden({ timeout: 30_000 });
}
// Bấm F khi nút là `label` (con mồi chạy ngang có thể chen vào: trả lời câu đó rồi thử lại).
async function press(page, label, near) {
  for (let i = 0; i < 8; i++) {
    if (near) await near(i);
    const ok = await expect(page.locator('#actHint')).toContainText(label, { timeout: 10_000 }).then(() => true, () => false);
    if (!ok) continue;
    if (near) await near(i);
    await page.keyboard.press('KeyF');
    await page.waitForTimeout(400);
    const pn = panel(page);
    if (await pn.isVisible()) return pn;
    return null;
  }
  throw new Error('không thấy nút ' + label);
}

for (const ch of KIT) {
  test(`chương ${ch} (${CHS[ch].n}) từ khung kit: tìm đúng vật, dẫn đi giao`, async ({ page }) => {
    test.setTimeout(360_000);
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await quickStartLocal(page, ch, 1);
    // Bài nghe chọn hình (30% câu Từ vựng) test không giải được: ép makeQ không chọn nó (như test boss)
    await page.evaluate(() => { const mr = window.__mr = window.__mr || Math.random; Math.random = () => { const f = (new Error().stack || '').split('\n')[2] || ''; return /makeQ/.test(f) ? 0.99 : mr(); }; });
    const goal = CHS[ch].goal;
    await expect(page.locator('#tmN')).toHaveText(new RegExp('^0/' + goal + ' '));
    await expect(page.locator('#tmL p')).toHaveCount(1);
    const d0 = await dbg(page);
    expect(d0.A).toHaveLength(8);
    const wrong = d0.A.findIndex((_, i) => i !== d0.t);
    // Chọn nhầm: bị nhắc đọc lại thẻ, không có câu hỏi
    // Máy chậm: phím F có thể tới trước khi game nhận ra vật ở cạnh (khi đó khủng long chỉ gầm hoặc vồ con mồi), và lời nhắc
    // chỉ hiện 2,6 giây. Ghi lại lời nhắc bằng MutationObserver và bấm lại tới khi thật sự chọn vào vật.
    await page.evaluate(() => { window.__nhac = false; new MutationObserver(() => { if (document.body.textContent.includes('Chưa đúng. Nghe cái này')) window.__nhac = true; }).observe(document.body, { childList: true, subtree: true, characterData: true }); });
    let pn = null;
    for (let i = 0; i < 8 && !(await page.evaluate(() => window.__nhac)); i++) {
      pn = await press(page, '', () => goTo(page, wrong));
      if (pn) await answer(page);
    }
    expect(await page.evaluate(() => window.__nhac), 'chọn nhầm phải bị nhắc').toBe(true);
    expect((await dbg(page)).FA).toBe(-1);
    // Chọn đúng: trả lời tới khi đúng thì vật đi theo
    for (let i = 0; i < 8 && (await dbg(page)).FA < 0; i++) {
      pn = await press(page, '', () => goTo(page, d0.t));
      if (pn) await answer(page);
    }
    expect(await dbg(page)).toMatchObject({ FA: d0.t, FP: 0 });
    await expect(page.locator('#tmL')).toContainText('đang dẫn đi giao');
    // Dẫn tới điểm giao: vật chạy theo tới gần
    const st = d0.ST;
    // đứng cạnh điểm giao; mỗi lần thử một phía khác (rương báu rơi ngẫu nhiên có thể giành nút F)
    const stand = i => page.evaluate(([x, z, d, a]) => { const g = window.__v2play.P[0].d.g.position; g.set(x + Math.cos(a) * d, g.y, z + Math.sin(a) * d); }, [st.x, st.z, st.r + 2.5, .8 + i * 1.3]);
    await stand(0);
    await expect.poll(async () => { const a = (await dbg(page)).A[d0.t]; return Math.hypot(a.x - st.x, a.z - st.z) < st.r + 6; }, { timeout: 60_000 }).toBe(true);
    const stars = await page.evaluate(() => window.__v2play.P[0].stars);
    pn = await press(page, 'Giao', stand);
    if (pn) { await answer(page); await press(page, 'Giao', stand); }
    await expect(page.locator('body')).toContainText('giao xong! 1/' + goal);
    expect(await page.evaluate(() => window.__v2play.P[0].stars)).toBeGreaterThanOrEqual(stars + 20);
    await expect(page.locator('#tmN')).toHaveText(new RegExp('^1/' + goal + ' '));
    expect(await dbg(page)).toMatchObject({ FA: -1, FP: -1 });
    expect(errors).toEqual([]);
  });
}

// Chương kit có boss (spec.boss): đủ mục tiêu thì boss hiện, đấu 3 vòng bằng tiến độ chung `dr` như Rồng lửa chương 10.
for (const ch of [30]) {
  test(`chương ${ch} (${CHS[ch].n}) boss: đủ mục tiêu thì boss hiện, đấu vòng 1 bằng câu Từ vựng`, async ({ page }) => {
    test.setTimeout(360_000);
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await quickStartLocal(page, ch, 1);
    const key = 'dinoSave:solo:c' + ch;
    // Chơi tiếp với mục tiêu đã đủ và vòng 1 đã trúng 2 câu
    await openGame(page, '?ch=' + ch);
    await page.evaluate(([key, goal]) => { const k = key + ':' + (p => key.startsWith('dinoSave:duo') ? p[0].code + '+' + p[1].code : p[0].code)(JSON.parse(localStorage.getItem('dinoPl'))); const s = JSON.parse(localStorage.getItem(k)); s.sh = goal; s.dr = [0, 2]; localStorage.setItem(k, JSON.stringify(s)); }, [key, CHS[ch].goal]);
    await startLocal(page, { resume: true });
    await expect(page.locator('#eggs')).toHaveText('vòng 1/3 · 2/3');
    await expect.poll(async () => (await dbg(page)).boss).toBe(true);
    const d = await dbg(page);
    await page.evaluate(([x, z]) => { const g = window.__v2play.P[0].d.g.position; g.set(x + 5, g.y, z + 5); }, [d.BS.x, d.BS.z]);
    // câu Từ vựng có lúc là bài nghe chọn hình (test không giải được): ép makeReview/makeQ như ch20
    await page.evaluate(() => { const mr = window.__mr = window.__mr || Math.random; Math.random = () => { const f = (new Error().stack || '').split('\n')[2] || ''; return /makeQ/.test(f) ? 0.99 : mr(); }; });
    await expect(page.locator('#actHint')).toContainText('Đấu', { timeout: 30_000 });
    await page.keyboard.press('KeyF');
    const pn = panel(page);
    await expect(pn).toBeVisible();
    const s = await solve(page);
    expect(s.idx, JSON.stringify(s)).toBeGreaterThanOrEqual(0);
    await pn.locator('.opts button').nth(s.idx).click();
    await expect(pn).toBeHidden({ timeout: 15_000 });
    await expect(page.locator('body')).toContainText('yếu đi! Vòng 2: Nghe.');
    await expect(page.locator('#eggs')).toHaveText('vòng 2/3 · 0/3');
    expect(errors).toEqual([]);
  });
}
