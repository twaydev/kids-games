/* Chương 12: Phòng khám Khủng long. Khủng long trên đảo bị ốm, nằm rải khắp đảo rộng (nửa ở giữa, nửa ở vành xa).
   Mỗi ca 3 bước: tới chỗ bệnh nhân "Khám bệnh" (nghe bệnh nhân kể, chọn chỗ đau), về phòng khám (clinic) "Lấy thuốc"
   ở tủ thuốc (chọn đúng thứ giúp được / lời khuyên đúng), mang tới "Chữa bệnh" (+20 sao). Thứ tự ca cố định (ORD) nên
   mọi máy online cùng một bệnh nhân; số ca đã chữa là `shells` chung. Khóa riêng của chương: cx.k = bước của ca này
   (0 chưa khám, 1 đã khám chờ lấy thuốc, 2 đã có thuốc). */
(function () {
  /* 10 chỗ đau: hình, chữ (đáp án bước 1 là hình) */
  const PART = { tooth: '🦷', leg: '🦵', head: '🤕', hand: '✋', nose: '👃', eye: '👁️', tummy: '🤢', foot: '🦶', arm: '💪', ear: '👂' };
  /* 10 ca: màu (tiếng Anh, Starters), chỗ đau, bệnh nhân kể theo cấp (s/m/f), thứ giúp được (hình + chữ) và lời khuyên (m/f).
     Mỗi ca một thứ giúp được riêng để câu bước 2 chỉ có một đáp án đúng. */
  const CASE = [
    { c: 'green', hex: 0x5fae4a, p: 'tooth', s: 'My tooth hurts.', m: "I've got a toothache.", f: "I ate lots of sweets and I didn't brush my teeth. Now my tooth hurts.",
      e: '🪥', w: 'a toothbrush', am: 'Go to the dentist.', af: "You should go to the dentist and you shouldn't eat so many sweets." },
    { c: 'blue', hex: 0x4a86d8, p: 'leg', s: 'My leg hurts.', m: 'I fell over and hurt my leg.', f: "I fell off my bike in the park. Now I can't walk because my leg hurts.",
      e: '🛏️', w: 'a bed', am: 'Stay in bed today.', af: "You should stay in bed and you shouldn't ride your bike today." },
    { c: 'red', hex: 0xd8483a, p: 'head', s: 'My head hurts.', m: "I've got a headache.", f: 'I played football in the hot sun all morning without a hat. Now my head hurts.',
      e: '💊', w: 'some medicine', am: 'Take some medicine.', af: "You should take some medicine and you shouldn't play in the sun without a hat." },
    { c: 'yellow', hex: 0xf0c83a, p: 'hand', s: 'My hand hurts.', m: 'I cut my hand.', f: 'I was helping my dad in the kitchen and I cut my hand with a knife.',
      e: '🩹', w: 'a plaster', am: 'Put a plaster on it.', af: 'You should wash it and put a plaster on it.' },
    { c: 'purple', hex: 0x9a62c8, p: 'nose', s: 'My nose hurts.', m: "I've got a cold.", f: "I played in the snow without my coat. Now I've got a cold and my nose is red.",
      e: '🍵', w: 'a hot drink', am: 'Drink something hot.', af: "You should drink something hot and you shouldn't go out without your coat." },
    { c: 'orange', hex: 0xf08a3a, p: 'eye', s: 'My eye hurts.', m: "I can't see the board at school.", f: "I can't read the words in my book. Everything looks very small.",
      e: '👓', w: 'some glasses', am: 'Wear some glasses.', af: 'You should go to the eye doctor and wear glasses.' },
    { c: 'pink', hex: 0xf08ab8, p: 'tummy', s: 'My tummy hurts.', m: "I've got a stomach-ache.", f: "I ate three pieces of chocolate cake at the party. Now I've got a stomach-ache.",
      e: '💧', w: 'some water', am: 'Drink some water.', af: "You should drink some water and you shouldn't eat so much cake." },
    { c: 'brown', hex: 0x9a6a3e, p: 'foot', s: 'My foot hurts.', m: 'My shoes are too small.', f: "I walked to school in my old shoes. They're too small and now my foot hurts.",
      e: '👟', w: 'some new shoes', am: 'Buy some bigger shoes.', af: 'You should buy some bigger shoes.' },
    { c: 'grey', hex: 0x9a9a9e, p: 'arm', s: 'My arm hurts.', m: 'I hurt my arm.', f: 'I fell out of a tree in the garden and hurt my arm.',
      e: '🧊', w: 'some ice', am: 'Put some ice on it.', af: "You should put some ice on it and you shouldn't climb trees today." },
    { c: 'white', hex: 0xf2f0ea, p: 'ear', s: 'My ear hurts.', m: "I've got an earache.", f: "It was very windy at the beach yesterday. Now I've got an earache.",
      e: '🧣', w: 'a warm scarf', am: 'Wear a warm scarf.', af: "You should wear a warm scarf and you shouldn't stay in the wind." },
  ];
  /* thứ tự ca: xen gần (chẵn) và xa (lẻ) để bé đi khắp đảo rộng */
  const ORD = [2, 5, 3, 0, 6, 1, 4, 9, 8, 7];
  const NEAR = new Set([2, 3, 6, 4, 8]);                        // 5 ca nằm ở giữa đảo, 5 ca ở vành xa
  const DIRS = ['north', 'east', 'south', 'west'];
  const ill = (k, d) => 'The ' + CASE[k].c + ' dinosaur is ill. It\'s in the ' + d + '.';
  const T = globalThis.DINO_TTS = globalThis.DINO_TTS || [];
  CASE.forEach((c, k) => {
    T.push(c.s, c.m, c.f, c.am, c.af, 'You need ' + c.w + '.', c.s.replace('.', '') + '. What do I need?', c.m + ' What should I do?', c.f + " What's the best advice?");
    DIRS.forEach(d => T.push(ill(k, d)));
  });
  T.push('Thank you, doctor!');

  DinoCh(12, G => {
    const $ = s => document.querySelector(s);
    const CL = { x: 18, z: -20 }, CAB = { x: 18, z: -13.4 };       // phòng khám, tủ thuốc trước cửa
    const A = [];                                                 // bệnh nhân: {c, k, g, b, s, x, z, dir, ph, ok}
    let K = 0, beam = null, tt = 0;                               // K: bước của ca hiện tại
    const tgt = () => G.shells < CASE.length ? ORD[G.shells] : -1;
    const lvOf = p => p.lv || G.LK;
    const shuffle = a => G.shuffle([...a]);
    const others = (k, f, n = 3) => shuffle(CASE.map((c, j) => j).filter(j => j !== k)).slice(0, n).map(j => f(CASE[j]));

    /* ---------- câu hỏi ---------- */
    function qDx(p, k) { // bước 1: nghe bệnh nhân kể, chọn chỗ đau (hình)
      const c = CASE[k], lv = lvOf(p), say = c[lv[0]] || c.s, e = PART[c.p];
      const opts = shuffle([e, ...shuffle(Object.values(PART).filter(x => x !== e)).slice(0, 3)]);
      return { id: 'clin-dx-' + lv + '-' + k, label: say + ' → ' + c.p, tag: 'Khám bệnh', listen: say, q: 'Nghe bệnh nhân kể rồi chọn chỗ đau.', sq: 'Listen to the patient and choose where it hurts.', opts, ans: e,
        ansTxt: e + ' ' + c.p, pics: 1, say, time: lv === 'flyers' ? 40 : 32 };
    }
    function qRx(p, k) { // bước 2: ở tủ thuốc chọn thứ giúp được (Starters, hình) hoặc lời khuyên đúng
      const c = CASE[k], lv = lvOf(p);
      if (lv === 'starters') {
        const q = c.s.replace('.', '') + '. What do I need?', opts = shuffle([c.e, ...others(k, x => x.e)]);
        return { id: 'clin-rx-s-' + k, label: c.s + ' → ' + c.w, tag: 'Tủ thuốc', listen: q, q: 'Bệnh nhân cần gì?', sq: 'What does the patient need?', opts, ans: c.e, ansTxt: c.e + ' ' + c.w, pics: 1,
          say: 'You need ' + c.w + '.', time: 30 };
      }
      if (lv === 'movers') {
        const q = c.m + ' What should I do?';
        return { id: 'clin-rx-m-' + k, label: q + ' → ' + c.am, tag: 'Tủ thuốc', q, opts: shuffle([c.am, ...others(k, x => x.am)]), ans: c.am, say: c.am, time: 32 };
      }
      return { id: 'clin-rx-f-' + k, label: c.f + ' → ' + c.af, tag: 'Tủ thuốc', passage: c.f, q: "What's the best advice?", opts: shuffle([c.af, ...others(k, x => x.af)]),
        ans: c.af, say: c.af, time: 50 };
    }

    /* ---------- dựng bệnh nhân: mọi khối là con của b, compactRig gộp còn 1 draw call ---------- */
    function dino(c) {
      const { THREE, mesh, S } = G, g = new THREE.Group(), b = new THREE.Group(); g.add(b);
      const m = (geo, col, x, y, z) => mesh(geo, col, x, y, z, b), sp = (r, col, x, y, z, sx = 1, sy = 1, sz = 1) => { const o = m(S(r, 10, 8), col, x, y, z); o.scale.set(sx, sy, sz); return o; };
      const belly = c.c === 'white' ? 0xd8d4cc : 0xf2e6c8, dk = new THREE.Color(c.hex).multiplyScalar(.7).getHex();
      sp(1, c.hex, 0, 1.1, 0, .7, .62, 1.05); sp(.8, belly, 0, .98, .22, .7, .55, .9);
      { const n = m(new THREE.CylinderGeometry(.26, .36, .9, 8), c.hex, 0, 1.7, .78); n.rotation.x = .5; }
      sp(.42, c.hex, 0, 2.15, 1.15, .9, .82, 1.15); sp(.24, belly, 0, 1.98, 1.5, .9, .6, .8);
      for (const s of [-1, 1]) { sp(.07, 0x161616, s * .24, 2.28, 1.42); sp(.03, 0xffffff, s * .24 + .02, 2.31, 1.48); }
      { const t = m(new THREE.ConeGeometry(.36, 1.6, 8), c.hex, 0, 1.0, -1.45); t.rotation.x = -1.85; }
      for (let i = 0; i < 4; i++) { const pl = m(new THREE.ConeGeometry(.16, .36, 4), dk, 0, 1.75 - i * .06, .35 - i * .42); pl.rotation.x = -.15; }
      for (const [x, z] of [[-.36, .45], [.36, .45], [-.36, -.45], [.36, -.45]]) m(new THREE.CylinderGeometry(.16, .14, .8, 7), dk, x, .4, z);
      if (G.V2) G.V2.compactRig(g, { colors: true });
      g.scale.setScalar(1.4);
      const bl = G.blobShadow(g, 1.2); bl.visible = G.SHADOWLESS;
      return { g, b };
    }
    /* bong bóng trên đầu: 🤒 lúc ốm, ❤️ lúc khỏe (mỗi hình một ảnh dùng chung) */
    const TX = {};
    function bub(e) {
      if (TX[e]) return TX[e]; const c = document.createElement('canvas'); c.width = c.height = 96; const x = c.getContext('2d');
      x.fillStyle = '#fff'; x.strokeStyle = '#c8323a'; x.lineWidth = 5; x.beginPath(); x.arc(48, 44, 38, 0, 6.29); x.fill(); x.stroke();
      x.beginPath(); x.moveTo(38, 80); x.lineTo(48, 94); x.lineTo(58, 80); x.fill();
      x.font = '46px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(e, 48, 46);
      return TX[e] = new G.THREE.SpriteMaterial({ map: new G.THREE.CanvasTexture(c), transparent: true, depthWrite: false, toneMapped: false });
    }
    const dirOf = (x, z) => DIRS[((Math.round(Math.atan2(x, -z) / (Math.PI / 2)) % 4) + 4) % 4]; // bắc là -z
    /* chỗ nằm của bệnh nhân: theo hạt giống chung, gần thì trong đảo cũ, xa thì ở vành mới */
    function spotOf(k) { // hướng rải đều theo thứ tự ca (góc vàng), gần thì trong đảo cũ, xa thì ở vành mới
      const { rnd, hAt, LAKE, solids, WATER_Y } = G, near = NEAR.has(k), lo = near ? 22 : G.WR0 + 10, hi = Math.max(lo + 4, near ? G.WR0 - 12 : G.WR - 18), a0 = ORD.indexOf(k) * 2.4;
      let x = 0, z = 0;
      for (let t = 0; t < 60; t++) {
        const a = a0 + (rnd() - .5) * (.6 + t * .05), d = lo + rnd() * (hi - lo); x = Math.cos(a) * d; z = Math.sin(a) * d;
        if (hAt(x, z) > WATER_Y + .4 && Math.hypot(x - LAKE.x, z - LAKE.z) > LAKE.shore + 3 && !G.nearLmk(x, z, 7) && !G.nearNest(x, z, 5)
          && !solids.some(o => Math.hypot(o.x - x, o.z - z) < o.r + 3)) break;
      }
      return [x, z];
    }
    /* ---------- khung "Phòng khám" (#tmap) ---------- */
    const clinUpd = force => {
      const { started, NET, P, shells, goalN, SFX, say } = G, box = $('#tmap'); if (!started) { box.hidden = true; return; }
      const t = tgt(); box.hidden = shells >= goalN();
      $('#tmT').textContent = 'Phòng khám Khủng long'; $('#tmN').textContent = Math.min(shells, goalN()) + '/' + goalN() + ' bệnh nhân đã khỏi';
      const L = $('#tmL'), sig = shells + ':' + K; if (sig === box.dataset.sig && !force) return; box.dataset.sig = sig; L.innerHTML = '';
      if (t < 0) return; const a = A[t], c = CASE[t];
      const row = (s, en) => { const r = document.createElement('p'), tx = document.createElement('span'); tx.textContent = s; r.append(tx);
        if (en) { const b = document.createElement('button'); b.textContent = 'Nghe'; b.onclick = () => { SFX.init(); say(en); }; r.append(b); } L.appendChild(r); };
      if (K === 0) row(ill(t, a.dir), ill(t, a.dir));
      else if (K === 1) row('Đã khám: đau ' + PART[c.p] + ' (' + c.p + '). Về phòng khám (clinic) lấy thuốc ở tủ thuốc.');
      else row('Đã có ' + c.e + ' (' + c.w + '). Mang tới cho khủng long ' + c.c + ' ở phía ' + a.dir + '.');
    };

    return {
      intro: 'Khủng long trên đảo bị ốm! Tìm bệnh nhân, khám bệnh, lấy thuốc ở phòng khám rồi mang tới chữa.',
      lmk: { clinic: { x: CL.x, z: CL.z, n: 'clinic', h: 8 } },
      slots: { cab: [CAB.x, CAB.z, 5], amb: [CL.x + 10, CL.z + 5, 5] },
      tone: [.24, .3, .36, .7, .74, .14, .7, .24],
      tuft: 0x72b048,
      flowers: 800,
      crit: ['rabbit', 'chick', 'beetle', 'frog', 'rabbit', 'mouse'],
      landmarks() { /* phòng khám, tủ thuốc, xe cứu thương, 3 lều cứu thương ở vành xa: dựng trước khi gộp mesh tĩnh */
        const { THREE, mesh, scene, hAt, solids } = G;
        const grp = (x, z, ry) => { const g = new THREE.Group(); g.position.set(x, hAt(x, z), z); g.rotation.y = ry || 0; scene.add(g); return g; };
        const box = (w, h, d, c, x, y, z, p) => mesh(new THREE.BoxGeometry(w, h, d), c, x, y, z, p);
        const cross = (s, x, y, z, p, c = 0xd8323a) => { box(s, s * .3, .1, c, x, y, z, p); box(s * .3, s, .1, c, x, y, z, p); };
        // phòng khám: nhà trắng mái xanh, chữ thập đỏ, cửa kính, bậc thềm
        { const g = grp(CL.x, CL.z); box(10, 4.6, 7, 0xf4f2ee, 0, 2.3, 0, g); box(10.6, .5, 7.6, 0x5aa0c8, 0, 4.85, 0, g); box(10.3, .3, 7.3, 0xd8d4cc, 0, .15, 0, g);
          box(6, 1.4, .2, 0xf4f2ee, 0, 5.7, 3.4, g); cross(1, 0, 5.7, 3.52, g);
          box(2.2, 3, .12, 0x9ad0e8, 0, 1.6, 3.52, g); box(.12, 3, .14, 0xf4f2ee, 0, 1.6, 3.56, g);
          for (const s of [-1, 1]) { box(1.8, 1.4, .1, 0x9ad0e8, s * 3.4, 2.6, 3.52, g); box(.4, 4.3, .4, 0xe8e2d8, s * 4.9, 2.2, 3.4, g); }
          box(3.4, .25, 1.4, 0xd8d4cc, 0, .12, 4.2, g);
          // giường bệnh ngoài hiên
          box(2.4, .2, 1.1, 0xf4f2ee, -3.6, .7, 4.6, g); box(2.4, .12, 1.1, 0x8ac8e8, -3.6, .84, 4.6, g); box(.6, .2, .9, 0xffffff, -4.4, .98, 4.6, g);
          for (const [x, z] of [[-4.7, 4.15], [-2.5, 4.15], [-4.7, 5.05], [-2.5, 5.05]]) box(.1, .7, .1, 0xa0a0a8, x, .35, z, g);
          solids.push({ x: CL.x, z: CL.z, r: 5.4 }); }
        // tủ thuốc trước cửa: tủ gỗ, cửa kính, chữ thập
        { const g = grp(CAB.x + 3.6, CAB.z - .4, 0); box(1.8, 2.4, .9, 0xf4f2ee, 0, 1.2, 0, g); box(1.5, .9, .06, 0x9ad0e8, 0, 1.6, .46, g);
          for (const [x, c] of [[-.45, 0xd8483a], [0, 0x4a86d8], [.45, 0xf0c83a]]) box(.3, .3, .2, c, x, 1.55, .3, g);
          cross(.5, 0, .6, .47, g); solids.push({ x: CAB.x + 3.6, z: CAB.z - .4, r: 1.2 }); }
        // xe cứu thương
        { const g = grp(CL.x + 10, CL.z + 5, -.4); box(4.2, 1.8, 2, 0xf4f2ee, 0, 1.3, 0, g); box(1.4, 1.2, 1.9, 0xf4f2ee, 2.6, 1, 0, g); box(.06, .8, 1.6, 0x9ad0e8, 3.32, 1.25, 0, g);
          box(4.22, .3, 2.02, 0xd8323a, 0, .9, 0, g); box(.5, .25, .5, 0x4aa0ff, .4, 2.32, 0, g);
          for (const s of [-1, 1]) cross(.7, -.4, 1.5, s * 1.02, g);
          for (const [x, z] of [[-1.3, 1], [1.3, 1], [2.6, 1], [-1.3, -1], [1.3, -1], [2.6, -1]]) { const w = mesh(new THREE.CylinderGeometry(.42, .42, .3, 12), 0x2a2a2e, x, .42, z, g); w.rotation.x = Math.PI / 2; }
          solids.push({ x: CL.x + 10, z: CL.z + 5, r: 2.6 }); }
        // 3 lều cứu thương trắng ở vành xa: mốc chỉ đường trên đảo rộng
        if (G.WR > G.WR0 + 20) for (let i = 0; i < 3; i++) {
          const a = .5 + i * 2.09, r = (G.WR0 + G.WR) / 2, x = Math.cos(a) * r, z = Math.sin(a) * r, g = grp(x, z, -a);
          const tn = mesh(new THREE.ConeGeometry(3, 3.2, 4), 0xf4f2ee, 0, 1.6, 0, g); tn.rotation.y = Math.PI / 4;
          cross(.9, 0, 1.4, 1.12, g); mesh(new THREE.CylinderGeometry(.06, .06, 2, 5), 0x8a8a8a, 0, 3.6, 0, g); box(.8, .5, .04, 0xd8323a, .42, 4.3, 0, g);
          solids.push({ x, z, r: 2.6 });
        }
      },
      build() { /* 10 bệnh nhân (động, không gộp vào cảnh tĩnh) và cột sáng chỉ bệnh nhân hiện tại */
        const { scene, hAt, rnd, THREE } = G;
        CASE.forEach((c, k) => {
          const o = dino(c), [x, z] = spotOf(k);
          o.g.position.set(x, hAt(x, z), z); o.g.rotation.y = rnd() * 6.28; scene.add(o.g);
          const s = new THREE.Sprite(bub('🤒')); s.scale.setScalar(2); s.position.y = 3.8; o.g.add(s);
          A.push({ c, k, ...o, s, x, z, dir: dirOf(x, z), ph: rnd() * 6, ok: 0 });
          if (G.DYNC) G.DYNC.push(o.g);
        });
        beam = new THREE.Mesh(new THREE.CylinderGeometry(.6, 1.1, 40, 10, 1, true), new THREE.MeshBasicMaterial({ color: 0xff7a7a, transparent: true, opacity: .3,
          blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
        beam.visible = false; scene.add(beam);
      },
      tick(dt) {
        const { hAt, shells } = G; tt += dt; const t = tgt();
        A.forEach((a, i) => {
          const ok = ORD.indexOf(a.k) < shells, b = a.b, g = a.g.position;
          if (ok !== !!a.ok) { a.ok = ok ? 1 : 0; a.s.material = bub(ok ? '❤️' : '🤒'); }
          if (ok) { // khỏe: đứng dậy, nhảy nhẹ, đi vòng quanh chỗ cũ
            const w = tt * .35 + a.ph, tx = a.x + Math.cos(w) * 2.5, tz = a.z + Math.sin(w) * 2.5, dx = tx - g.x, dz = tz - g.z;
            g.x += dx * Math.min(1, dt * 2); g.z += dz * Math.min(1, dt * 2); g.y = hAt(g.x, g.z); if (Math.hypot(dx, dz) > .05) a.g.rotation.y = Math.atan2(dx, dz);
            b.rotation.z = 0; b.position.y = Math.abs(Math.sin(tt * 5 + a.ph)) * .25; a.s.position.y = 3.8;
          } else { // ốm: nằm nghiêng, thở chậm
            b.rotation.z = 1.25; b.position.y = -.25 + Math.sin(tt * 1.4 + a.ph) * .03; a.s.position.y = 2.6 + Math.sin(tt * 2 + a.ph) * .1;
          }
          a.s.visible = a.g.userData.inL !== false;
        });
        if (beam) { const a = t >= 0 && A[t]; beam.visible = !!a && K !== 1; if (a) beam.position.set(a.g.position.x, a.g.position.y + 20, a.g.position.z); }
      },
      mapUpd: clinUpd,
      cand(p, q, k) {
        const { shells, goalN, dist, hAt } = G; if (shells >= goalN()) return; const t = tgt();
        if (K === 1 && Math.hypot(q.x - CAB.x - 3.6, q.z - CAB.z) < 5 * k) return { type: 'cab', pos: { x: CAB.x + 3.6, y: hAt(CAB.x + 3.6, CAB.z), z: CAB.z }, o: t, lbl: 'Lấy thuốc' };
        for (const a of A) if (!a.ok && dist(q, a.g.position) < 4 * k) return { type: 'pat', pos: a.g.position, o: a.k, lbl: a.k === t && K === 2 ? 'Chữa bệnh' : 'Khám bệnh' };
      },
      act(p, c) {
        const { toast, ask, world, P } = G, t = tgt();
        if (c.type === 'pat') {
          const a = A[t];
          if (c.o !== t) { toast('Bạn này chờ tới lượt nhé. Giờ cần khám khủng long ' + CASE[t].c + ' ở phía ' + a.dir + '.', p.i); return true; }
          if (K === 1) { toast('Đã khám rồi! Về phòng khám (clinic) lấy thuốc ở tủ thuốc nhé.', p.i); return true; }
          if (K === 2) { world('cure', G.shells, p.i); return true; }
          ask(p, qDx(p, t), ok => { if (!ok) { toast('Chưa đúng chỗ đau. Nghe bệnh nhân kể lại nhé!', p.i); return; } world('dx', G.shells, p.i); });
        } else if (c.type === 'cab') {
          ask(p, qRx(p, t), ok => { if (!ok) { toast('Chưa đúng thuốc. Thử lại nhé!', p.i); return; } world('rx', G.shells, p.i); });
        } else return false;
        return true;
      },
      world(k, i, p, pi) {
        if (k !== 'dx' && k !== 'rx' && k !== 'cure') return undefined;
        const { floatText, castleUpd, toast, goalN, FX, SFX, say, has } = G, t = tgt();
        if (i !== G.shells || t < 0) return true; const a = A[t], c = CASE[t];
        if (k === 'dx') { if (K !== 0) return true; K = 1; SFX.pop(G.panOf(a.g.position)); toast(p.name + ' khám xong: khủng long ' + c.c + ' đau ' + PART[c.p] + '. Về phòng khám lấy thuốc nhé!'); }
        else if (k === 'rx') { if (K !== 1) return true; K = 2; SFX.good(); toast(p.name + ' lấy được ' + c.e + ' ' + c.w + '. Mang tới cho bệnh nhân!'); }
        else {
          if (K !== 2) return true; K = 0; G.shells++; const n = 20 + (has(p, 'steth') ? 10 : 0); p.stars += n; floatText(p.d.g.position, '+' + n + ' sao', '#ffd23f', p.i);
          FX.sparkle(a.g.position.x, a.g.position.y + 1.5, a.g.position.z); SFX.good(); say('Thank you, doctor!'); castleUpd();
          toast(p.name + ' chữa khỏi cho khủng long ' + c.c + '! ' + Math.min(G.shells, goalN()) + '/' + goalN());
        }
        clinUpd(true); return true;
      },
      dbg: () => ({ t: tgt(), K, CAB: { x: CAB.x + 3.6, z: CAB.z }, A: A.map(a => ({ c: a.c.c, p: a.c.p, pe: PART[a.c.p], e: a.c.e, am: a.c.am, af: a.c.af, ok: a.ok, x: a.g.position.x, z: a.g.position.z, dir: a.dir })) }), // cho test E2E
      snap() { return { k: K }; },
      apply(cx) { if (cx && typeof cx.k === 'number') { K = cx.k; clinUpd(true); } },
      guide(p) {
        const t = tgt(); if (t < 0) return [];
        if (K === 1) return [{ x: CAB.x + 3.6, z: CAB.z }];
        const a = A[t]; return a ? [{ x: a.g.position.x, z: a.g.position.z }] : [];
      },
    };
  });
})();
