/* Chương 8: Hang Pha lê. Hang tối: trả lời đúng để giữ đuốc sáng; tới 5 cột pha lê, nhìn hình so sánh các viên pha lê
   để thắp sáng cột. Mỗi 220 giây có một lần đá rơi chắn một cột chưa sáng (110 giây đầu): bấm Dọn đá, trả lời câu ngữ
   pháp đúng thì +10 sao. Dời nguyên từ game.js, giữ đúng luật, số sao và chữ thông báo.
   Trạng thái các cột vẫn nằm trong mảng cờ chung FLG của lõi (khóa `fl` của bản lưu/tin online, dùng chung với chương 9). */
DinoCh(8, G => {
  const CRY = { red: 0xff4a5a, blue: 0x4aa8ff, green: 0x4ae07a, yellow: 0xffd23f, purple: 0xb06aff, pink: 0xff7ac8 };
  let PIL = [], PILC = [], torchL = [], rockPile = null, blk = -1; // blk: cột đang bị đá chắn (-1: không có)
  const pilV = [];
  const at = L => ({ x: L.x, y: G.hAt(L.x, L.z), z: L.z });
  // màu và chiều cao 4 viên pha lê mỗi cột: cố định theo số cột (không dùng rnd của thế giới)
  const colsOf = i => {
    let x = (i * 2654435761 >>> 0) % 1000; const r = () => (x = (x * 16807 + 7) % 2147483647) / 2147483647;
    const sh = a => { for (let k = a.length - 1; k > 0; k--) { const j = r() * (k + 1) | 0; [a[k], a[j]] = [a[j], a[k]]; } return a; };
    const cols = sh(Object.keys(CRY).slice()).slice(0, 4), hs = sh([1, 2, 3, 4, 5].slice()).slice(0, 4);
    return cols.map((c, k) => ({ c, h: hs[k] }));
  };
  const crySvg = cl => {
    const W = 260, H = 120; let s = '<svg viewBox="0 0 ' + W + ' ' + H + '" width="100%" style="max-height:130px;display:block">';
    cl.forEach((o, k) => {
      const x = 35 + k * 63, h = o.h * 20, c = '#' + new G.THREE.Color(CRY[o.c]).getHexString();
      s += '<polygon points="' + (x - 16) + ',' + (H - 8) + ' ' + (x + 16) + ',' + (H - 8) + ' ' + (x + 9) + ',' + (H - 8 - h * .75) + ' ' + x + ',' + (H - 8 - h) + ' ' + (x - 9) + ',' + (H - 8 - h * .75) + '" fill="' + c + '" stroke="#2a2640" stroke-width="2"/>';
    });
    return s + '<line x1="8" y1="' + (H - 7) + '" x2="' + (W - 8) + '" y2="' + (H - 7) + '" stroke="#2a2640" stroke-width="3"/></svg>';
  };
  // câu so sánh (biggest/tallest/taller than...) theo các viên pha lê của cột i
  const makeCmpQ = (p, i) => {
    const lv = p.lv || G.LK, cl = PILC[i], by = cl.slice().sort((a, b) => b.h - a.h), cs = cl.map(o => o.c); let q, a;
    if (lv === 'starters') { const big = Math.random() < .5; q = big ? 'Which crystal is the biggest?' : 'Which crystal is the smallest?'; a = big ? by[0].c : by[3].c; }
    else if (lv === 'movers') { const m = Math.random(); if (m < .35) { q = 'Which crystal is the shortest?'; a = by[3].c; } else if (m < .7) { q = 'Which crystal is the tallest?'; a = by[0].c; } else { q = 'Which crystal is taller than the ' + by[2].c + ' one but shorter than the ' + by[0].c + ' one?'; a = by[1].c; } }
    else { const m = Math.random(); if (m < .5) { q = 'The ' + by[0].c + ' crystal is the tallest. Which crystal is the second tallest?'; a = by[1].c; } else { q = 'Which crystal is not as tall as the ' + by[1].c + ' one, but taller than the ' + by[3].c + ' one?'; a = by[2].c; } }
    return { id: 'cmp-' + lv + '-' + Math.random().toString(36).slice(2, 6), label: q + ' → ' + a, tag: 'So sánh', html: crySvg(cl), q, opts: G.shuffle(cs.slice()), ans: a, say: q, time: lv === 'starters' ? 30 : 40 };
  };
  const dark = p => p.torch < .25 && !G.has(p, 'lamp');
  return {
    intro: 'Hang tối lắm! Trả lời đúng để giữ đuốc sáng, rồi so sánh pha lê để thắp sáng 5 cột.',
    // 5 cột pha lê (không có tên, không có biển)
    lmk: { p1: { x: 18, z: -8, n: '', h: 0 }, p2: { x: -20, z: 14, n: '', h: 0 }, p3: { x: 6, z: 26, n: '', h: 0 }, p4: { x: -4, z: -26, n: '', h: 0 }, p5: { x: 30, z: 16, n: '', h: 0 } },
    flags: 5, // số ô cờ chung FLG (mỗi cột một ô)
    // cảnh chung: hang có trần (không mặt trời, không mây), núi xa cao và tối, đất tím sẫm, ít cỏ, không hoa
    roof: true, bare: true, flowers: 0,
    ground: 0x2a2440, soil: [0x3a3550, .86, .08], mtn: [2.4, 1.2, 0x2a2636], trees: [80, 6], rockC: 0x5c5672,
    tone: [.85, .85, .85, .6, .85, .9, .85, .6],
    crit: ['bat', 'beetle', 'bat', 'lizard', 'mouse', 'bat', 'frog'],
    atmo() { /* sương tím, trời tối, đèn yếu */
      const { scene, sky, sun, HEMI, sunDisc } = G;
      scene.fog.color.set(0x16122a); scene.fog.near = 12; scene.fog.far = 70; const U = sky.material.uniforms; U.top.value.set(0x07060f); U.mid.value.set(0x1a1430); U.bot.value.set(0x120f22);
      sun.intensity = .18; HEMI.intensity = .32; HEMI.color.set(0x9a8cff); sunDisc.visible = false;
    },
    flagMsg: ' thắp sáng một cột pha lê! ',
    build() { /* đuốc, 5 cột pha lê, pha lê rải khắp hang, đống đá rơi, hồ nước phát sáng */
      const { THREE, V2, V2CH, scene, mesh, jit, G0, hAt, solids, dotTex, nearLmk, WR, LAKE, LMK, water } = G;
      PIL = Object.values(LMK); PILC = PIL.map((_, i) => colsOf(i));
      document.getElementById('tmT').textContent = '';
      torchL = [0, 1].map(() => { const l = new THREE.PointLight(0xffc27a, 1.6, 26, 1.5); scene.add(l); return l; });
      PIL.forEach((L, i) => {
        const g = G0(L.x, L.z); mesh(jit(new THREE.CylinderGeometry(1.6, 2, 1, 10), .08), 0x4a4560, 0, .5, 0, g); const cs = [];
        PILC[i].forEach((o, k) => {
          const a = k / 4 * Math.PI * 2 + .4, m = new THREE.Mesh(V2CH ? V2.crystalGeo(.35, o.h * .9) : new THREE.ConeGeometry(.35, o.h * .9, 6), new THREE.MeshStandardMaterial({ color: CRY[o.c], emissive: CRY[o.c], emissiveIntensity: .15, roughness: .2, metalness: .1, transparent: true, opacity: .9 }));
          m.position.set(Math.cos(a) * .9, 1 + o.h * .45, Math.sin(a) * .9); g.add(m); cs.push(m);
        });
        const gl = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTex, color: 0xc9b5ff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0 })); gl.scale.setScalar(9); gl.position.y = 2.4; g.add(gl);
        pilV.push({ cs, gl }); solids.push({ x: L.x, z: L.z, r: 1.9 });
      });
      const CG = {}, CM = {}; // v2: cụm pha lê rải trên đảo: mỗi màu một vật liệu chung, gộp cuối vòng lặp (70+ mesh -> 6)
      for (let n = 0, N = 70 * G.AK | 0; n < N; n++) {
        const a = Math.random() * 6.28, d = n < 70 ? 6 + Math.random() * (G.WR0 - 8) : G.WR0 - 8 + Math.random() * (WR - G.WR0), x = Math.cos(a) * d, z = Math.sin(a) * d; if (nearLmk(x, z, 4) || Math.hypot(x - LAKE.x, z - LAKE.z) < LAKE.shore) continue; const c = Object.values(CRY)[n % 6];
        let m;
        if (V2CH) {
          const mt = CM[c] || (CM[c] = new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: .9, roughness: .2 })), gr = CG[c] || (CG[c] = new THREE.Group());
          m = new THREE.Mesh(V2.crystalCluster(.6 + Math.random() * .8), mt); m.position.set(x, hAt(x, z) + .2, z); gr.add(m);
        } else m = mesh(new THREE.OctahedronGeometry(.3 + Math.random() * .4, 0), c, x, hAt(x, z) + .4, z, scene, { emissive: c, emissiveIntensity: .9, roughness: .2 });
        if (!V2CH) m.scale.y = 1.8; m.rotation.set(Math.random() * (V2CH ? .2 : .5), Math.random() * 6, Math.random() * (V2CH ? .2 : .5)); m.castShadow = false;
      }
      for (const gr of Object.values(CG)) { scene.add(gr); V2.compactRig(gr); gr.children.forEach(o => { o.castShadow = false; o.frustumCulled = true; }); }
      rockPile = new THREE.Group(); for (let k = 0; k < 6; k++) { const r = mesh(jit(new THREE.IcosahedronGeometry(.6, 1), .15), 0x6b6460, (k % 3 - 1) * .8, .4 + (k > 2 ? .6 : 0), (k % 2) * .4, rockPile); r.scale.y = .8; } rockPile.visible = false; scene.add(rockPile);
      water.material.color.set(0x1d3f7a); water.material.emissive = new THREE.Color(0x1a4a9a); water.material.emissiveIntensity = .5;
    },
    flagVis(i, fx) { /* cột i sáng lên */
      const v = pilV[i]; if (!v) return; v.cs.forEach(m => m.material.emissiveIntensity = 1.3); v.gl.material.opacity = .75;
      if (fx) { const L = PIL[i]; G.FX.sparkle(L.x, G.hAt(L.x, L.z) + 2, L.z); }
    },
    tick(dt) { /* đuốc theo khủng long (mờ dần trong 70 giây), cột đã sáng thì lấp lánh */
      const { NET, P, has, FLG, tSec } = G, loc = NET.role ? [P[NET.me]] : P.filter(p => !p.off);
      torchL.forEach((l, k) => {
        const p = loc[k]; if (!p) { l.visible = false; return; } l.visible = true; if (p.torch == null) p.torch = 1;
        if (!has(p, 'lamp') && !p.busy) p.torch = Math.max(0, p.torch - dt / 70); else if (has(p, 'lamp')) p.torch = 1;
        const t = p.torch, g = p.d.g.position; l.position.set(g.x, g.y + 3, g.z); l.intensity = (.35 + 1.5 * t + .08 * Math.sin(tSec * 13)) * Math.PI; l.distance = 9 + 20 * t;
      });
      pilV.forEach((v, i) => { if (FLG[i]) v.gl.material.opacity = .6 + .15 * Math.sin(tSec * 2 + i); });
    },
    good(p) { p.torch = 1; }, // trả lời đúng: thắp lại đuốc
    warn(p) { return dark(p) ? 'Đuốc sắp tắt! Trả lời đúng một câu để thắp lại.' : ''; },
    evt(t) { /* đá rơi: mỗi 110 giây đổi lượt, lượt chẵn chắn một cột chưa sáng (cùng cột trên mọi máy) */
      const { EVT, FLG, hAt, started, SFX, toast } = G, sl = Math.floor(t / 110);
      if (sl === EVT.slot) return;
      EVT.slot = sl; const un = FLG.map((v, i) => v ? -1 : i).filter(i => i >= 0); blk = un.length && sl % 2 === 0 ? un[(Math.imul(sl, 2654435761) >>> 0) % un.length] : -1;
      if (rockPile) {
        rockPile.visible = blk >= 0;
        if (blk >= 0) { const L = PIL[blk]; rockPile.position.set(L.x + 2.2, hAt(L.x, L.z), L.z + 2.2); if (started) { SFX.rumble(); toast('Đá rơi chắn một cột pha lê! Tới đó bấm Dọn đá.'); } }
      }
    },
    cand(p, q) {
      const FLG = G.FLG;
      if (blk >= 0 && !FLG[blk]) { const L = PIL[blk]; if (Math.hypot(q.x - L.x, q.z - L.z) < 4.6) return { type: 'rocks', pos: at(L), lbl: 'Dọn đá' }; }
      for (let i = 0; i < PIL.length; i++) { const L = PIL[i]; if (!FLG[i] && i !== blk && Math.hypot(q.x - L.x, q.z - L.z) < 4.2) return { type: 'pillar', pos: at(L), o: i, lbl: 'Thắp sáng cột' }; }
    },
    act(p, c) {
      const { EVT, ask, makeQ, world, toast } = G;
      if (c.type === 'rocks') { const sl = EVT.slot; ask(p, makeQ('g', p), ok => { if (ok) world('rocks', sl, p.i); else toast('Đá nặng quá. Thử lại nhé!', p.i); }); }
      else if (c.type === 'pillar') { const i = c.o; ask(p, makeCmpQ(p, i), ok => { if (ok) world('flag', i, p.i); else toast('Cột chưa sáng. Nhìn kỹ các viên pha lê nhé!', p.i); }); }
      else return false;
      return true;
    },
    world(k, i, p) {
      if (k !== 'rocks') return undefined;
      const { EVT, FX, SFX, hAt, toast } = G;
      if (EVT.slot !== i || blk < 0) return true;
      const L = PIL[blk]; FX.dust(L.x, hAt(L.x, L.z), L.z, 14); SFX.rumble(); blk = -1; rockPile.visible = false; p.stars += 10; toast(p.name + ' dọn xong đá! Cột pha lê lại thắp được rồi.');
      return true;
    },
    guide() { const FLG = G.FLG; return PIL.filter((q, i) => !FLG[i]); },
  };
});
