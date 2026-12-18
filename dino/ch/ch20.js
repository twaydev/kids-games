/* Chương 20: Đảo Bão (chặng cuối phần 2). Bạch tuộc Bão khuấy biển làm đảo chìm trong mưa gió, sấm chớp, tàu thuyền
   lạc đường. 8 ngọn hải đăng quanh đảo đã tắt (4 ở giữa đảo, 4 ở mép biển của vành đất mới). Bé tới hải đăng bất kỳ,
   trả lời câu ôn tập (mọi chương) để thắp đèn (+15 sao). Đủ mục tiêu thì Bạch tuộc Bão trồi lên ở biển phía bắc: cả đội
   ra mỏm đá ven biển đấu 3 vòng (Từ vựng, Nghe, Xếp câu) bằng tiến độ đấu chung của lõi (DR, khóa `dr`, như Rồng lửa
   chương 10). Thắng thì bão tan, bạch tuộc thành bạn, nhận giấy khen phần 2.
   Khóa riêng: cx.m = các hải đăng đã thắp (bitmask), để máy chơi chung biết ngọn nào đã sáng. */
(function () {
  /* 8 hải đăng: góc (độ), bán kính (k = 1: theo bán kính đảo WR, trừ lề k2) */
  const LH = [[20, 46], [110, 52], [200, 48], [290, 54], [65, -14], [155, -14], [245, -14], [335, -14]];
  const WX20 = { rain: .999, heavy: 1 };                         // mưa bão suốt; thắng thì tạnh
  const T = globalThis.DINO_TTS = globalThis.DINO_TTS || [];
  T.push('The lighthouse is shining!', 'The storm is over! Thank you, friends!');

  DinoCh(20, G => {
    const $ = s => document.querySelector(s);
    const B = [];                                                   // hải đăng: {x, z, lamp, glow, beam}
    let sea = null, foam = null, mask = 0, oct = null, tt = 0, flash = 0, nf = 6, calm = 0, AR = null, OC = null;
    const goalMet = () => G.shells >= G.goalN();
    const pos = i => { const [a, r] = LH[i], d = r > 0 ? r : G.WR + r, t = a * Math.PI / 180; return { x: Math.cos(t) * d, z: Math.sin(t) * d }; };
    const lit = i => (mask >> i) & 1;
    /* câu ôn tập: một loại câu bất kỳ của các chương trước (như chương 10) */
    const makeReview = p => {
      const { makeQ, makeCountQ, makeOrderQ, makeFlyQ } = G;
      const f = [() => makeQ('v', p), () => makeQ('g', p), () => makeQ('l', p), () => makeCountQ(p), () => makeOrderQ(p), () => makeFlyQ(p, 0), () => makeQ('r', p)][Math.random() * 7 | 0], q = f();
      q.tag = 'Ôn tập · ' + q.tag; q.time = Math.max(20, Math.round(q.time * .8)); return q;
    };
    const octWake = () => {
      if (!oct || oct.g.visible) return; oct.g.visible = true; G.SFX.roar(G.panOf(oct.g.position)); G.SFX.rumble();
      G.toast('Bạch tuộc Bão trồi lên ở biển phía bắc! Cả đội ra mỏm đá ven biển đấu 3 vòng: Từ vựng, Nghe, Xếp câu.'); $('#goalL').textContent = 'Bạch tuộc Bão';
    };
    const octHurt = quiet => {
      if (!oct) return; const { DR, FX, SFX } = G; oct.g.scale.setScalar(1 - DR.r * .15);
      if (DR.r >= 3) { oct.head.material.color.set(0xff9ac8); calmDown(); }
      if (!quiet) { const g = oct.g.position; FX.sparkle(g.x, g.y + 6, g.z); SFX.splash(); SFX.rumble(); }
    };
    function calmDown() { /* bão tan: hết mưa, hết sấm chớp, bạch tuộc hồng lên vẫy tay */
      if (calm) return; calm = 1; WX20.rain = .001;
      const { sky } = G, U = sky.material.uniforms; U.top.value.set(0x4a8ad8); U.mid.value.set(0xa8d4f0); U.bot.value.set(0xd8eef6);
      G.scene.fog.color.set(0xc8e0ee); G.scene.fog.near = 60; G.scene.fog.far = 220;
    }

    const panelUpd = force => {
      const { started, shells, goalN, DR, drNeed } = G, box = $('#tmap'); if (!started) { box.hidden = true; return; }
      box.hidden = DR.r >= 3;
      $('#tmT').textContent = 'Đảo Bão';
      $('#tmN').textContent = goalMet() ? 'Đấu Bạch tuộc Bão: vòng ' + Math.min(DR.r + 1, 3) + '/3' : Math.min(shells, goalN()) + '/' + goalN() + ' hải đăng đã sáng';
      const L = $('#tmL'), sig = shells + ':' + mask + ':' + DR.r + ':' + DR.h;
      if (sig === box.dataset.sig && !force) return; box.dataset.sig = sig; L.innerHTML = '';
      const row = s => { const r = document.createElement('p'), tx = document.createElement('span'); tx.textContent = s; r.append(tx); L.appendChild(r); };
      if (!goalMet()) { row('Thắp đèn hải đăng: tới ngọn nào cũng được, trả lời câu ôn tập.'); row('Còn tắt: ' + LH.map((_, i) => lit(i) ? '' : '🗼').join('') + '  ·  Đã sáng: ' + LH.map((_, i) => lit(i) ? '💡' : '').join('')); }
      else { row('Ra mỏm đá ven biển phía bắc, đấu Bạch tuộc Bão.'); row('Vòng ' + Math.min(DR.r + 1, 3) + ': ' + ['Từ vựng', 'Nghe', 'Xếp câu'][Math.min(DR.r, 2)] + ' · ' + DR.h + '/' + drNeed() + ' câu đúng'); }
    };

    return {
      intro: 'Bạch tuộc Bão làm cả đảo chìm trong mưa gió! Thắp sáng các ngọn hải đăng bằng câu ôn tập, rồi cả đội đấu Bạch tuộc Bão.',
      mixThemes: true,
      lmk: { cape: { x: 0, z: -163, n: 'cape', h: 6 } },           // mỏm đá = AR (bán kính đảo WR ≈ 179 trừ 16)
      slots: (() => { const o = {}; LH.forEach(([a, r], i) => { if (r > 0) { const t = a * Math.PI / 180; o['lh' + i] = [Math.cos(t) * r, Math.sin(t) * r, 5]; } }); return o; })(),
      wx: WX20,
      // đảo giữa biển: bờ dốc xuống biển ở mép đảo (WR), biển bão xám xanh quanh đảo
      coast: 1, noFar: 1,
      lift(x, z, d) { const e = G.WR - 8; return d > e ? -(d - e) * .35 : 0; },
      sea() {
        const { THREE, scene, WATER_Y, WR, V2CH, V2 } = G;
        sea = new THREE.Mesh(new THREE.PlaneGeometry(1000, 1000), new THREE.MeshStandardMaterial({ color: 0x3a6a8a, roughness: .2, metalness: .2, transparent: true, opacity: .94 }));
        sea.rotation.x = -Math.PI / 2; sea.position.y = WATER_Y - .05; scene.add(sea); if (V2CH) V2.waterMat(sea.material, 1000, { tile: 8, deep: 0x1a3a5a, strength: 1 });
        foam = new THREE.Mesh(new THREE.RingGeometry(WR - 4, WR + 1, 160), new THREE.MeshBasicMaterial({ color: 0xe8f0f4, transparent: true, opacity: .45, depthWrite: false }));
        foam.rotation.x = -Math.PI / 2; foam.position.y = WATER_Y; scene.add(foam);
      },
      tone: [.12, .2, .3, .6, .66, .14, .62, .22],
      tuft: 0x4a7a4a,
      flowers: 250,
      crit: ['frog', 'beetle', 'mouse', 'frog'],
      atmo() { /* trời bão: mây xám tím, sương dày, nắng yếu */
        const { scene, sky, sun, HEMI } = G;
        scene.fog.color.set(0x5a6472); scene.fog.near = 30; scene.fog.far = 150; const U = sky.material.uniforms; U.top.value.set(0x2a2f3e); U.mid.value.set(0x5a6070); U.bot.value.set(0x6a7480);
        sun.intensity = .7; HEMI.intensity = .6; HEMI.color.set(0xb8c4d8);
      },
      landmarks() { /* 8 hải đăng (thân sọc đỏ trắng, ban công), mỏm đá ven biển: tĩnh, gộp mesh */
        const { THREE, mesh, scene, hAt, WR } = G;
        AR = { x: 0, z: -(WR - 16) }; OC = { x: 0, z: -(WR + 10) };
        LH.forEach((_, i) => { const p = pos(i), g = new THREE.Group(); g.position.set(p.x, hAt(p.x, p.z), p.z); scene.add(g);
          mesh(new THREE.CylinderGeometry(1.8, 2.1, .6, 12), 0x8a8a92, 0, .3, 0, g);
          for (let k = 0; k < 5; k++) mesh(new THREE.CylinderGeometry(1.25 - k * .12, 1.37 - k * .12, 1.4, 12), k % 2 ? 0xf4f2ee : 0xd8483a, 0, 1.3 + k * 1.4, 0, g);
          mesh(new THREE.CylinderGeometry(1.2, 1.2, .2, 14), 0x3a3a42, 0, 8.1, 0, g); mesh(new THREE.ConeGeometry(.9, 1, 12), 0xd8483a, 0, 9.8, 0, g); });
        { const g = new THREE.Group(); g.position.set(AR.x, hAt(AR.x, AR.z), AR.z); scene.add(g);
          for (let k = 0; k < 9; k++) { const a = k / 9 * 6.28; mesh(new THREE.DodecahedronGeometry(1 + (k % 3) * .4, 0), 0x6a6a72, Math.cos(a) * 9, .3, Math.sin(a) * 6 - 2, g); } }
      },
      build() { /* đèn hải đăng (động, sáng khi thắp), Bạch tuộc Bão ngoài biển (ẩn tới khi đủ mục tiêu) */
        const { THREE, mesh, scene, hAt, dotTex, S } = G;
        LH.forEach((_, i) => { const p = pos(i), y = hAt(p.x, p.z);
          const lamp = mesh(new THREE.CylinderGeometry(.7, .7, 1.2, 12), new THREE.MeshStandardMaterial({ color: 0xd8dce4, roughness: .3, emissive: 0xffd060, emissiveIntensity: 0 }), p.x, y + 8.8, p.z, scene);
          const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTex, color: 0xffd880, transparent: true, opacity: .8, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); glow.scale.setScalar(9); glow.position.set(p.x, y + 8.8, p.z); glow.visible = false; scene.add(glow);
          const beam = new THREE.Mesh(new THREE.ConeGeometry(2.6, 22, 12, 1, true), new THREE.MeshBasicMaterial({ color: 0xfff0b0, transparent: true, opacity: .16, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
          beam.geometry.translate(0, -11, 0); beam.rotation.z = Math.PI / 2; const bg = new THREE.Group(); bg.position.set(p.x, y + 8.8, p.z); bg.add(beam); bg.visible = false; scene.add(bg);
          B.push({ ...p, lamp, glow, beam: bg }); if (G.DYNC) G.DYNC.push(lamp);
        });
        // Bạch tuộc Bão: đầu tròn tím, mắt to, 8 xúc tu 3 đốt vẫy
        const g = new THREE.Group(); g.position.set(OC.x, G.WATER_Y - .5, OC.z); g.rotation.y = 0;
        const head = mesh(S(1, 20, 14), 0x7a4ac8, 0, 7, 0, g); head.scale.set(4.2, 5, 4); head.material = head.material.clone();
        for (const s of [-1, 1]) { mesh(S(1.1, 14, 10), 0xfff4e0, s * 1.7, 6.4, 3.4, g); mesh(S(.55, 12, 8), 0x161616, s * 1.7, 6.3, 4.3, g); mesh(new THREE.BoxGeometry(1.8, .35, .3), 0x3a1a5a, s * 1.7, 7.8, 3.6, g).rotation.z = -s * .35; }
        const legs = [];
        for (let k = 0; k < 8; k++) { const a = k / 8 * 6.28 + .2, root = new THREE.Group(); root.position.set(Math.cos(a) * 3, 1.2, Math.sin(a) * 3); root.rotation.y = -a; g.add(root);
          let par = root; const segs = [];
          for (let j = 0; j < 3; j++) { const s2 = new THREE.Group(); s2.position.x = j ? 2.6 : 0; par.add(s2); const m = mesh(new THREE.CylinderGeometry(.55 - j * .15, .7 - j * .15, 2.8, 8), 0x8a5ad8, 1.3, 0, 0, s2); m.rotation.z = Math.PI / 2; segs.push(s2); par = s2; }
          legs.push({ root, segs, ph: k * .8 }); }
        g.visible = false; scene.add(g); oct = { g, head, legs };
      },
      tick(dt) {
        const { HEMI, SFX, hAt, DR, started } = G; tt += dt;
        if (sea) { sea.position.y = G.WATER_Y - .05 + Math.sin(tt * (calm ? .8 : 1.6)) * (calm ? .05 : .18); foam.material.opacity = .3 + .2 * Math.sin(tt * 1.6); }
        B.forEach((b, i) => { const on = !!lit(i); b.lamp.material.emissiveIntensity = on ? 1.6 : 0; b.glow.visible = on; b.beam.visible = on; if (on) b.beam.rotation.y = tt * .8 + i; });
        if (oct && oct.g.visible) { const ang = DR.r >= 3;
          oct.g.position.y = G.WATER_Y - .5 + Math.sin(tt * 1.2) * .6; oct.g.rotation.y = Math.sin(tt * .3) * .3;
          oct.legs.forEach(l => { l.root.rotation.z = -.2 + Math.sin(tt * (ang ? 1.2 : 2.2) + l.ph) * .25; l.segs.forEach((s, j) => { if (j) s.rotation.z = .35 + Math.sin(tt * 2.2 + l.ph + j) * .3; }); }); } // xúc tu xòe sát mặt nước, đầu xúc tu cong lên
        // sấm chớp khi còn bão
        if (!calm && started) { if ((nf -= dt) <= 0) { nf = 7 + Math.random() * 8; flash = .35; setTimeout(() => SFX.rumble(), 500); } }
        if (flash > 0) { flash -= dt; HEMI.intensity = .6 + (flash > .2 || (flash > 0 && flash < .1) ? 2.2 : 0); }
        if (goalMet() && oct && !oct.g.visible) octWake();
      },
      shUpd() { if (goalMet()) octWake(); panelUpd(true); },
      drUpd() { if (oct) { oct.g.visible = goalMet(); octHurt(true); } panelUpd(true); },
      mapUpd: panelUpd,
      cand(p, q, k) {
        const { DR, hAt } = G;
        if (goalMet()) { if (DR.r < 3 && AR && Math.hypot(q.x - AR.x, q.z - AR.z) < 12 * k) return { type: 'octo', pos: { x: AR.x, y: hAt(AR.x, AR.z), z: AR.z }, lbl: 'Đấu Bạch tuộc Bão' }; return; }
        for (let i = 0; i < B.length; i++) { const b = B[i]; if (lit(i)) continue; if (Math.hypot(q.x - b.x, q.z - b.z) < 5 * k) return { type: 'lamp', pos: { x: b.x, y: hAt(b.x, b.z), z: b.z }, o: i, lbl: 'Thắp hải đăng' }; }
      },
      act(p, c) {
        const { ask, world, toast, DR, makeQ, makeOrderQ } = G;
        if (c.type === 'lamp') { ask(p, makeReview(p), ok => { if (ok) world('lamp', c.o, p.i); else toast('Gió to quá, đèn chưa sáng. Thử lại nhé!', p.i); }); return true; }
        if (c.type === 'octo') { const r = DR.r;
          ask(p, r === 0 ? makeQ('v', p) : r === 1 ? makeQ('l', p) : makeOrderQ(p), ok => { if (ok) world('storm', r, p.i); else { G.SFX.splash(); toast('Bạch tuộc Bão quất sóng! Cả đội cố lên!', p.i); } });
          return true; }
        return false;
      },
      world(k, i, p) {
        const { FX, SFX, floatText, toast, castleUpd, goalN, has, say } = G;
        if (k === 'lamp') {
          if (lit(i) || goalMet()) return true; mask |= 1 << i; G.shells++; const n = 15 + (has(p, 'trident') ? 5 : 0); p.stars += n; floatText(p.d.g.position, '+' + n + ' sao', '#ffd23f', p.i);
          const b = B[i]; FX.sparkle(b.x, G.hAt(b.x, b.z) + 8, b.z); SFX.good(); say('The lighthouse is shining!'); castleUpd();
          toast('Hải đăng sáng rồi! ' + Math.min(G.shells, goalN()) + '/' + goalN()); if (goalMet()) octWake(); panelUpd(true); return true;
        }
        if (k === 'storm') {
          const { DR, drNeed } = G; if (i !== DR.r) return true; DR.h++; p.stars += 15; const o = oct.g.position; FX.sparkle(o.x, 6, o.z + 4); SFX.good(); floatText(p.d.g.position, '+15 sao', '#ffd23f', p.i);
          if (DR.h >= drNeed()) { DR.r++; DR.h = 0; octHurt(); toast(DR.r < 3 ? 'Bạch tuộc Bão yếu đi! Vòng ' + (DR.r + 1) + ': ' + ['Từ vựng', 'Nghe', 'Xếp câu'][DR.r] + '.' : 'Bão tan rồi! Bạch tuộc Bão thành bạn của đảo.');
            if (DR.r >= 3) setTimeout(() => say('The storm is over! Thank you, friends!'), 1200); }
          panelUpd(true); return true;
        }
        return undefined;
      },
      done() { return G.DR.r >= 3; },
      hud() { const { DR, drNeed } = G; return goalMet() ? 'vòng ' + Math.min(DR.r + 1, 3) + '/3 · ' + DR.h + '/' + drNeed() : ''; },
      misT() { return goalMet() ? 'Đấu Bạch tuộc Bão ở mỏm đá phía bắc' : ''; },
      snap() { return { m: mask }; },
      apply(cx) { if (cx && typeof cx.m === 'number') { mask |= cx.m; panelUpd(true); } },
      dbg: () => ({ mask, AR, OC, B: B.map(b => ({ x: b.x, z: b.z, h: G.hAt(b.x, b.z) })), oct: !!(oct && oct.g.visible), calm, WY: G.WATER_Y, hAR: AR && G.hAt(AR.x, AR.z), hOC: OC && G.hAt(OC.x, OC.z) }),
      guide() { if (goalMet()) return AR ? [{ x: AR.x, z: AR.z }] : []; return B.filter((b, i) => !lit(i)).map(b => ({ x: b.x, z: b.z })); },
    };
  });
})();
