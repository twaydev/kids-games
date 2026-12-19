// TẠM (bỏ trước khi gộp): đo khung hình sau màn kết thúc hai người một máy, tìm chỗ treo trên máy CI chậm
import { test, expect } from './fixtures.mjs';
import { openGame, startLocal, goMode } from './helpers.mjs';
test.setTimeout(300_000);
test('đo khung hình màn kết thúc 2 người', async ({ page, context }) => {
  await context.addInitScript(() => {
    const raf = window.requestAnimationFrame.bind(window); let last = 0; window.__fr = { n: 0, max: 0, last: 0 };
    window.requestAnimationFrame = cb => raf(t => { const f = window.__fr; f.n++; if (last) f.max = Math.max(f.max, t - last); f.last = t - last; last = t; cb(t); });
  });
  await openGame(page);
  await goMode(page, 'local');
  await page.click('#seg button[data-n="2"]');
  await page.evaluate(() => {
    const p = JSON.parse(localStorage.getItem('dinoPl'));
    const k = 'dinoSave:duo:' + p[0].code + '+' + p[1].code;
    localStorage.setItem(k, JSON.stringify({ v: 1, t: Date.now(), ch: 1, sh: 0, won: false, babies: [[0, .8], [1, .8], [0, .8], [1, .8]].map(([pi, s], ei) => ({ ei, pi, kind: 'rex', col: pi, s })) }));
  });
  await startLocal(page, { players: 2, resume: true });
  const t0 = Date.now();
  for (let i = 0; i < 45; i++) {
    const r = await Promise.race([
      page.evaluate(() => { const H = window.__v2play, i = H.R.info.render; let hi = 0; H.LODS.forEach(l => { if (l.hi && l.hi.visible) hi++ });
        return { fr: { ...window.__fr }, calls: i.calls, tris: i.triangles, end: !document.querySelector('#end').hidden, hi, lods: H.LODS.length }; }),
      new Promise(r => setTimeout(() => r('TREO>8s'), 8000)),
    ]);
    console.log('ZZ', ((Date.now() - t0) / 1000).toFixed(1) + 's', JSON.stringify(r));
    await page.waitForTimeout(2000).catch(() => {});
  }
});
