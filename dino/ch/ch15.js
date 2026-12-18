/* Chương 15: Bảo tàng Hóa thạch. 12 chỗ đào (gò đất có xương lộ ra) rải khắp đảo rộng: 6 ở giữa, 6 ở vành đất mới.
   Bấm "Đào xương" là đào được 1 khúc xương (không hỏi, cả đội góp chung vào túi xương). Mang về bảo tàng (museum) giữa đảo
   "Ghép xương": trả lời 1 câu về con khủng long đang ghép (Starters thì hiện tại đơn, Movers was/were + quá khứ, Flyers quá khứ
   bất quy tắc, million...), đúng thì ghép thêm 1 phần. Mỗi bộ xương 3 phần (chân và đuôi, thân, đầu); đủ 3 phần là xong 1 bộ
   (`shells` chung). Khóa riêng: cx.f = [số chỗ đã đào (bitmask), xương đang có, số phần đã ghép]. */
(function () {
  /* 4 bộ xương; mỗi bộ 3 câu theo cấp: [câu có ___, đáp án, 3 sai] (câu i dùng khi ghép phần i) */
  const SK = [
    { n: 'Tyrannosaurus', k: 'trex',
      s: [['It has got very big ___.', 'teeth', 'wings', 'ears', 'hats'], ['It ___ meat.', 'eats', 'sleeps', 'drinks', 'sings'], ['Its arms are very ___.', 'short', 'long', 'blue', 'happy']],
      m: [['It ___ a long time ago.', 'lived', 'lives', 'living', 'live'], ['It ___ very fast on two legs.', 'ran', 'runs', 'running', 'run'], ['Its teeth ___ very big.', 'were', 'was', 'is', 'be']],
      f: [['Scientists ___ its bones in America.', 'found', 'find', 'finding', 'founded'], ['It ___ other dinosaurs.', 'ate', 'eat', 'eaten', 'eating'], ['It lived about 66 ___ years ago.', 'million', 'hundred', 'thousand', 'many']] },
    { n: 'Triceratops', k: 'tri',
      s: [['It has got three ___.', 'horns', 'tails', 'eyes', 'heads'], ['It eats ___.', 'plants', 'fish', 'meat', 'cake'], ['It has got four ___.', 'legs', 'wings', 'arms', 'tails']],
      m: [['It ___ plants every day.', 'ate', 'eats', 'eating', 'eat'], ['Its head ___ very big.', 'was', 'were', 'are', 'be'], ['It ___ in big groups.', 'lived', 'lives', 'living', 'live']],
      f: [['It ___ its horns to fight.', 'used', 'use', 'using', 'uses'], ['It ___ live in the sea.', "didn't", "doesn't", "wasn't", "don't"], ['A boy ___ a Triceratops horn near his house.', 'found', 'find', 'founded', 'finds']] },
    { n: 'Stegosaurus', k: 'steg',
      s: [['It has got a small ___.', 'head', 'tail', 'leg', 'egg'], ['It has got a long ___.', 'tail', 'nose', 'ear', 'hat'], ['It walks on four ___.', 'legs', 'arms', 'hands', 'wings']],
      m: [['It ___ big plates on its back.', 'had', 'has', 'have', 'having'], ['It ___ very slowly.', 'walked', 'walks', 'walking', 'walk'], ['Its brain ___ very small.', 'was', 'were', 'are', 'be']],
      f: [['It lived about 150 ___ years ago.', 'million', 'hundred', 'thousand', 'many'], ['It ___ the spikes on its tail to keep safe.', 'used', 'use', 'using', 'uses'], ['People ___ its bones in 1877.', 'found', 'find', 'finding', 'founded']] },
    { n: 'Diplodocus', k: 'long',
      s: [['It has got a very long ___.', 'neck', 'nose', 'ear', 'hat'], ['It is very ___.', 'big', 'small', 'short', 'young'], ['It eats ___ from tall trees.', 'leaves', 'fish', 'eggs', 'meat']],
      m: [['Its neck ___ very long.', 'was', 'were', 'are', 'be'], ['It ___ leaves from tall trees.', 'ate', 'eats', 'eating', 'eat'], ['It ___ on four big legs.', 'walked', 'walks', 'walking', 'walk']],
      f: [['It ___ to be one of the longest animals on land.', 'used', 'use', 'using', 'uses'], ['It ___ have any sharp teeth.', "didn't", "doesn't", "wasn't", "don't"], ['Scientists think it ___ its tail very fast.', 'moved', 'move', 'moving', 'moves']] },
  ];
  const PARTN = ['chân và đuôi', 'thân', 'đầu'];
  const NDIG = 12;
  const T = globalThis.DINO_TTS = globalThis.DINO_TTS || [];
  SK.forEach(k => ['s', 'm', 'f'].forEach(lv => k[lv].forEach(q => T.push(q[0].replace('___', q[1]), q[0].replace('___', 'blank')))));
  T.push('Find the bones and take them to the museum.', 'Well done! The skeleton is ready.');

  DinoCh(15, G => {
    const $ = s => document.querySelector(s);
    const MU = { x: 18, z: -24 };                                   // bảo tàng; 4 bệ xương trước cửa
    const PL = [-9, -3, 3, 9].map(dx => ({ x: MU.x + dx, z: MU.z + 11 }));
    const D = [];                                                   // chỗ đào: {x, z, g}
    const PART = [];                                                // PART[k][j]: nhóm mesh phần j của bộ k
    let dug = 0, bag = 0, fit = 0, tt = 0, beam = null;
    const lvOf = p => p.lv || G.LK;
    const dirOf = (x, z) => ['north', 'east', 'south', 'west'][((Math.round(Math.atan2(x, -z) / (Math.PI / 2)) % 4) + 4) % 4];
    const nDug = () => { let n = 0; for (let i = 0; i < NDIG; i++) if (dug >> i & 1) n++; return n; };

    function qFit(p) {
      const k = Math.floor(fit / 3), j = fit % 3, lv = lvOf(p), [s, a, ...d] = SK[k][lv[0]][j];
      return { id: 'mus-' + lv + '-' + k + j, label: SK[k].n + ': ' + s.replace('___', a), tag: 'Bảo tàng', q: s, opts: G.shuffle([a, ...d]), ans: a, say: s.replace('___', a), time: 32 };
    }

    /* ---------- dựng bộ xương: mỗi phần một nhóm gộp còn 1 draw call ---------- */
    const BONE = 0xf1e8d2;
    function skeleton(k, x, z) {
      const { THREE, mesh, S, scene, hAt } = G, parts = [0, 1, 2].map(() => { const g = new THREE.Group(); g.position.set(x, hAt(x, z) + .9, z + .6); g.scale.setScalar(1.25); return g; });
      const cyl = (r, l, px, py, pz, rx, rz, p) => { const o = mesh(new THREE.CylinderGeometry(r, r * .85, l, 6), BONE, px, py, pz, p); o.rotation.set(rx || 0, 0, rz || 0); return o; };
      const ball = (r, px, py, pz, p, sx = 1, sy = 1, sz = 1) => { const o = mesh(S(r, 8, 6), BONE, px, py, pz, p); o.scale.set(sx, sy, sz); return o; };
      const big = k === 'long' ? 1.2 : 1, legH = k === 'trex' ? 1.5 : 1.1;
      // phần 0: chân, hông, đuôi
      { const p = parts[0]; ball(.45, 0, legH, -.2, p, 1.2, .7, 1);
        const lg = k === 'trex' ? [[-.35, -.2], [.35, -.2]] : [[-.4, .9], [.4, .9], [-.4, -.6], [.4, -.6]];
        for (const [lx, lz] of lg) { cyl(.09, legH, lx, legH / 2, lz, 0, 0, p); ball(.13, lx, .06, lz + .12, p, 1, .5, 1.6); }
        for (let i = 0; i < 7; i++) ball(.16 - i * .016, 0, legH + .1 - i * (k === 'trex' ? .04 : .12), -.75 - i * .3 * big, p); }
      // phần 1: sống lưng, xương sườn, cổ (gai/tấm lưng)
      { const p = parts[1], len = k === 'long' ? 7 : 4;
        for (let i = 0; i < len; i++) { const zz = -.1 + i * .38; ball(.13, 0, legH + .45 + (k === 'trex' ? i * .12 : 0), zz, p);
          if (i < 4) for (const s of [-1, 1]) { const r = cyl(.04, .9, s * .32, legH + .05, zz, 0, s * .35, p); r.rotation.x = .1; }
          if (k === 'steg' && i < 4) { const pl = mesh(new THREE.ConeGeometry(.28, .6, 4), BONE, 0, legH + .9, zz, p); pl.scale.z = .25; } }
        if (k === 'long') for (let i = 0; i < 6; i++) ball(.14 - i * .006, 0, legH + .6 + i * .3, 1.3 + i * .35, p);
        else if (k !== 'trex') { cyl(.1, .9, 0, legH + .5, 1.6, 1.1, 0, p); } }
      // phần 2: đầu (theo loài)
      { const p = parts[2], hz = k === 'long' ? 3.45 : k === 'trex' ? 1.7 : 2.0, hy = k === 'long' ? legH + 2.3 : k === 'trex' ? legH + 1.4 : legH + .5;
        if (k === 'trex') { ball(.55, 0, hy, hz, p, .8, .7, 1.3); const jw = mesh(new THREE.BoxGeometry(.6, .15, .9), BONE, 0, hy - .45, hz + .25, p); jw.rotation.x = .2;
          for (let i = 0; i < 5; i++) { const t = mesh(new THREE.ConeGeometry(.05, .18, 4), 0xfffaf0, (i - 2) * .12, hy - .35, hz + .7, p); t.rotation.x = Math.PI; } }
        else if (k === 'tri') { ball(.45, 0, hy, hz, p, .9, .8, 1.2); const fr = mesh(new THREE.CylinderGeometry(.9, .9, .08, 12, 1, false, 0, Math.PI), BONE, 0, hy + .35, hz - .35, p); fr.rotation.x = -1.1;
          for (const [hx, hh] of [[-.25, .4], [.25, .4], [0, .25]]) { const h = mesh(new THREE.ConeGeometry(.07, hh * 1.6, 6), 0xfffaf0, hx, hy + (hx ? .3 : -.05), hz + (hx ? .3 : .55), p); h.rotation.x = 1.1; } }
        else if (k === 'steg') ball(.28, 0, hy, hz, p, .8, .7, 1.4);
        else ball(.3, 0, hy, hz, p, .8, .7, 1.4); }
      parts.forEach(g => { if (G.V2) G.V2.compactRig(g, { colors: true }); g.visible = false; scene.add(g); });
      return parts;
    }

    /* ---------- khung "Bảo tàng Hóa thạch" (#tmap) ---------- */
    const panelUpd = force => {
      const { started, shells, goalN, SFX, say } = G, box = $('#tmap'); if (!started) { box.hidden = true; return; }
      box.hidden = shells >= goalN();
      $('#tmT').textContent = 'Bảo tàng Hóa thạch'; $('#tmN').textContent = Math.min(shells, goalN()) + '/' + goalN() + ' bộ xương';
      const L = $('#tmL'), sig = dug + ':' + bag + ':' + fit; if (sig === box.dataset.sig && !force) return; box.dataset.sig = sig; L.innerHTML = '';
      const row = (s, en) => { const r = document.createElement('p'), tx = document.createElement('span'); tx.textContent = s; r.append(tx);
        if (en) { const b = document.createElement('button'); b.textContent = 'Nghe'; b.onclick = () => { SFX.init(); say(en); }; r.append(b); } L.appendChild(r); };
      const k = Math.floor(fit / 3);
      if (k < SK.length) row('Đang ghép: ' + SK[k].n + ', còn thiếu phần ' + PARTN[fit % 3] + '.');
      row('🦴 Đang có ' + bag + ' khúc xương · đã đào ' + nDug() + '/' + NDIG + ' chỗ.', bag ? '' : 'Find the bones and take them to the museum.');
    };
    const showParts = () => PART.forEach((ps, k) => ps.forEach((g, j) => { g.visible = k * 3 + j < fit; }));

    return {
      intro: 'Xương khủng long nằm rải khắp đảo! Đào xương, mang về bảo tàng và ghép thành bộ xương.',
      lmk: { museum: { x: MU.x, z: MU.z, n: 'museum', h: 10 } },
      slots: (() => { const o = {}; PL.forEach((p, i) => { o['pl' + i] = [p.x, p.z, 4]; }); for (let x = -12; x <= 12; x += 6) for (let z = -6; z <= 24; z += 6) o['m' + x + '_' + z] = [MU.x + x, MU.z + z, 5]; return o; })(),
      tone: [.08, .14, .2, .7, .76, .1, .72, .2],
      tuft: 0x7aa840,
      flowers: 700,
      crit: ['lizard', 'beetle', 'rabbit', 'frog', 'mouse'],
      landmarks() { /* bảo tàng kiểu cổ (cột, mái tam giác), bậc thềm, 4 bệ: tĩnh, gộp mesh */
        const { THREE, mesh, scene, hAt, solids } = G;
        const g = new THREE.Group(); g.position.set(MU.x, hAt(MU.x, MU.z), MU.z); scene.add(g);
        const bx = (w, h, d, c, x, y, z) => mesh(new THREE.BoxGeometry(w, h, d), c, x, y, z, g);
        const stone = 0xe8e0d0;
        bx(20, 7, 9, 0xd8cfbc, 0, 3.5, -1); for (let i = 0; i < 3; i++) bx(22 - i, .45, 3 - i * .6, stone, 0, .22 + i * .45, 4.4 + i * .2);
        for (let i = 0; i < 6; i++) mesh(new THREE.CylinderGeometry(.5, .55, 6.4, 10), stone, -8.5 + i * 3.4, 4.3, 4.2, g);
        bx(21, .8, 2.4, stone, 0, 7.8, 3.8); bx(21, .5, 10, 0xc8bea8, 0, 8.4, -.5);
        { const rg = new THREE.CylinderGeometry(1, 1, 1, 3); rg.rotateZ(Math.PI / 2); rg.rotateX(-Math.PI / 2); const r = mesh(rg, 0xd0c6b0, 0, 9.8, 1, g); r.scale.set(21.4, 2.6 / 1.5, 9 / 1.73); }
        bx(3, 4, .2, 0x6a4a2a, 0, 2.6, 3.42);
        // hình bộ xương trên mái (phù điêu)
        for (let i = 0; i < 5; i++) mesh(G.S(.22, 8, 6), 0xf8f2e4, -1.2 + i * .6, 9.6 + Math.sin(i) * .15, 3.1, g);
        solids.push({ x: MU.x - 6, z: MU.z - 1, r: 5 }, { x: MU.x + 6, z: MU.z - 1, r: 5 }, { x: MU.x, z: MU.z - 1, r: 5 });
        // 4 bệ đá trước bảo tàng
        PL.forEach(p => { const b = new THREE.Group(); b.position.set(p.x, hAt(p.x, p.z), p.z); scene.add(b);
          mesh(new THREE.BoxGeometry(4.6, .5, 6.4), 0xb8ae98, 0, .25, 0, b); mesh(new THREE.BoxGeometry(4.2, .4, 6), 0x5a6470, 0, .7, 0, b);
          mesh(new THREE.BoxGeometry(1.4, .5, .1), 0x4a3a2a, 0, .7, 3.02, b); });
      },
      build() { /* chỗ đào, bộ xương, cột sáng chỉ bảo tàng khi có xương (động) */
        const { THREE, mesh, scene, hAt, rnd, freeSpot, WR0, WR } = G;
        for (let i = 0; i < NDIG; i++) {
          const near = i % 2 === 0, lo = near ? 20 : WR0 + 8, hi = Math.max(lo + 4, near ? WR0 - 12 : WR - 18), a0 = i * 2.4;
          let x = 0, z = 0; for (let t = 0; t < 60; t++) { const a = a0 + (rnd() - .5) * (.6 + t * .05), d = lo + rnd() * (hi - lo); x = Math.cos(a) * d; z = Math.sin(a) * d;
            if (hAt(x, z) > G.WATER_Y + .4 && Math.hypot(x - G.LAKE.x, z - G.LAKE.z) > G.LAKE.shore + 3 && !G.nearLmk(x, z, 7) && !G.solids.some(o => Math.hypot(o.x - x, o.z - z) < o.r + 3)) break; }
          const g = new THREE.Group(); g.position.set(x, hAt(x, z), z); g.rotation.y = rnd() * 6;
          { const m = mesh(new THREE.SphereGeometry(1.4, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), 0x8a6a46, 0, -.25, 0, g); m.scale.y = .45; }
          for (const [bx, bz, r] of [[.3, .2, .6], [-.4, -.1, -.4]]) { const b = mesh(new THREE.CylinderGeometry(.08, .08, 1, 6), BONE, bx, .35, bz, g); b.rotation.set(1.2, r, 0); mesh(G.S(.13, 6, 4), BONE, bx, .35 + Math.cos(1.2) * .5, bz + Math.sin(1.2) * .5, g); }
          for (let s = 0; s < 4; s++) mesh(new THREE.DodecahedronGeometry(.18, 0), 0x9a8a72, Math.cos(s * 1.6) * 1.3, .05, Math.sin(s * 1.6) * 1.3, g);
          if (G.V2) G.V2.compactRig(g, { colors: true });
          scene.add(g); D.push({ x, z, g }); if (G.DYNC) G.DYNC.push(g);
        }
        SK.forEach((s, k) => PART.push(skeleton(s.k, PL[k].x, PL[k].z)));
        beam = new THREE.Mesh(new THREE.CylinderGeometry(.8, 1.4, 50, 10, 1, true), new THREE.MeshBasicMaterial({ color: 0xffe0a0, transparent: true, opacity: .28,
          blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); beam.position.set(MU.x, hAt(MU.x, MU.z) + 25, MU.z + 11); scene.add(beam);
        showParts();
      },
      tick(dt) {
        tt += dt;
        D.forEach((d, i) => { const on = !(dug >> i & 1); d.g.visible = on && d.g.userData.inL !== false; });
        if (beam) beam.visible = bag > 0;
      },
      mapUpd: panelUpd,
      cand(p, q, k) {
        const { shells, goalN, hAt, has } = G; if (shells >= goalN()) return;
        if (Math.hypot(q.x - MU.x, q.z - (MU.z + 11)) < 9 * k) return { type: 'fit', pos: { x: MU.x, y: hAt(MU.x, MU.z + 11), z: MU.z + 11 }, o: 0, lbl: 'Ghép xương' };
        const r = (has(p, 'loupe') ? 5.5 : 3.6) * k;
        for (let i = 0; i < D.length; i++) if (!(dug >> i & 1) && Math.hypot(q.x - D[i].x, q.z - D[i].z) < r) return { type: 'dig', pos: { x: D[i].x, y: hAt(D[i].x, D[i].z), z: D[i].z }, o: i, lbl: 'Đào xương' };
      },
      act(p, c) {
        const { toast, ask, world } = G;
        if (c.type === 'dig') { world('dig', c.o, p.i); return true; }
        if (c.type !== 'fit') return false;
        if (!bag) { toast('Chưa có xương! Đi đào ở các gò đất có xương lộ ra nhé.', p.i); return true; }
        ask(p, qFit(p), ok => { if (!ok) { toast('Chưa đúng. Xương vẫn còn trong túi, thử lại nhé!', p.i); return; } world('fit', fit, p.i); });
        return true;
      },
      world(k, i, p) {
        const { toast, floatText, FX, SFX, castleUpd, goalN, say } = G;
        if (k === 'dig') {
          if (dug >> i & 1) return true; dug |= 1 << i; bag++; const d = D[i];
          if (d) { FX.sparkle(d.x, G.hAt(d.x, d.z) + .5, d.z); SFX.pop(G.panOf(d.g.position)); }
          p.stars += 3; floatText(p.d.g.position, '🦴 +3 sao', '#ffd23f', p.i); toast(p.name + ' đào được một khúc xương! Mang về bảo tàng (museum).');
          panelUpd(true); return true;
        }
        if (k !== 'fit') return undefined;
        if (i !== fit || !bag || fit >= SK.length * 3) return true; bag--; fit++; showParts();
        const kk = Math.floor((fit - 1) / 3), pl = PL[kk]; FX.sparkle(pl.x, G.hAt(pl.x, pl.z) + 2, pl.z); SFX.good(); p.stars += 10; floatText(p.d.g.position, '+10 sao', '#ffd23f', p.i);
        if (fit % 3 === 0) { G.shells = fit / 3; p.stars += 10; say('Well done! The skeleton is ready.'); castleUpd(); toast(p.name + ' ghép xong bộ xương ' + SK[kk].n + '! ' + Math.min(G.shells, goalN()) + '/' + goalN()); }
        else toast(p.name + ' ghép thêm phần ' + PARTN[(fit - 1) % 3] + ' cho ' + SK[kk].n + '.');
        panelUpd(true); return true;
      },
      dbg: () => ({ dug, bag, fit, MU, D: D.map(d => ({ x: d.x, z: d.z })), q: fit < 12 ? SK[Math.floor(fit / 3)] : null, j: fit % 3 }), // cho test E2E
      snap() { return { f: [dug, bag, fit] }; },
      apply(cx) { if (cx && Array.isArray(cx.f)) { [dug, bag, fit] = cx.f; showParts(); panelUpd(true); } },
      guide(p) {
        if (G.shells >= G.goalN()) return [];
        if (bag && (!D.length || nDug() >= NDIG || bag >= 2)) return [{ x: MU.x, z: MU.z + 11 }];
        // chỗ đào chưa đào gần nhất
        const q = p.d.g.position; let best = null, bd = 1e9;
        D.forEach((d, i) => { if (dug >> i & 1) return; const dd = Math.hypot(d.x - q.x, d.z - q.z); if (dd < bd) { bd = dd; best = d; } });
        return best ? [{ x: best.x, z: best.z }] : bag ? [{ x: MU.x, z: MU.z + 11 }] : [];
      },
    };
  });
})();
