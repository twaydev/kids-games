/* Chương 17: Đêm nhạc Khủng long. Nhạc trưởng ở sân khấu cần đủ ban nhạc cho buổi hòa nhạc tối nay, nhưng 8 nhạc công
   đi tập ở khắp đảo rộng (4 bạn ở giữa đảo, 4 bạn ở vành đất mới). Thẻ đọc lời nhạc trưởng (Starters nói tên nhạc cụ,
   Movers/Flyers là câu đố), bé đi tìm bằng TAI: bạn cần tìm đang tập đàn, càng tới gần càng nghe to, nốt nhạc bay lên
   trên đầu bạn đó. Gặp đúng bạn thì trả lời câu hỏi để mời lên sân khấu (+20 sao); gặp nhầm bạn thì được nhắc.
   Thứ tự cố định (ORD), số bạn đã lên là `shells` chung. Đủ mục tiêu thì cả ban chơi một bài. Không có khóa riêng. */
(function () {
  /* 8 nhạc công: nhạc cụ (tiếng Anh), hình, màu, ngôi (he/she), lời nhạc trưởng theo cấp, câu Flyers riêng */
  const MUS = [
    { w: 'drums', e: '🥁', c: 0xd8483a, he: 1, s: 'Find the dinosaur with the drums.', m: 'I need someone who plays an instrument you hit with two sticks.', f: 'Please find the musician whose instrument is the loudest in the band. You hit it with sticks.',
      fq: ['The drums are ___ than the flute.', 'louder', 'loud', 'more loud', 'loudest'] },
    { w: 'guitar', e: '🎸', c: 0x5fae4a, he: 0, s: 'Find the dinosaur with the guitar.', m: 'I need someone who plays an instrument with six strings.', f: "Please find the musician who plays an instrument with strings but doesn't use a bow.",
      fq: ['She plays the guitar ___ than her brother.', 'better', 'gooder', 'more good', 'best'] },
    { w: 'piano', e: '🎹', c: 0x4a86d8, he: 1, s: 'Find the dinosaur with the piano.', m: 'I need someone who plays an instrument with black and white keys.', f: 'Please find the musician whose instrument is too heavy to carry. It has got black and white keys.',
      fq: ['The piano is the ___ instrument in the band.', 'heaviest', 'heavier', 'most heavy', 'heavyest'] },
    { w: 'trumpet', e: '🎺', c: 0xf0c83a, he: 0, s: 'Find the dinosaur with the trumpet.', m: 'I need someone who blows into a shiny yellow instrument.', f: 'Please find the musician who blows into a short metal instrument. You often hear it in a parade.',
      fq: ['She played the trumpet ___ that the baby woke up.', 'so loudly', 'so loud', 'such loudly', 'too loudly'] },
    { w: 'violin', e: '🎻', c: 0x9a62c8, he: 1, s: 'Find the dinosaur with the violin.', m: 'I need someone who plays a small wooden instrument under the chin.', f: 'Please find the musician who plays a wooden instrument with strings and a bow.',
      fq: ['He has played the violin ___ he was five.', 'since', 'for', 'from', 'during'] },
    { w: 'saxophone', e: '🎷', c: 0xf08a3a, he: 0, s: 'Find the dinosaur with the saxophone.', m: 'I need someone who plays a curved gold instrument. You blow into it.', f: 'Please find the musician who plays a curved metal instrument which is popular in jazz.',
      fq: ['If I had a saxophone, I ___ play jazz every day.', 'would', 'will', 'am', 'did'] },
    { w: 'microphone', e: '🎤', c: 0xf08ab8, he: 1, s: 'Find the dinosaur who sings.', m: 'I need someone who sings into a microphone.', f: "Please find the musician who doesn't need an instrument because he uses his voice.",
      fq: ['He sang ___ beautifully that everyone clapped.', 'so', 'such', 'very', 'too'] },
    { w: 'banjo', e: '🪕', c: 0x3ab0a0, he: 0, s: 'Find the dinosaur with the banjo.', m: 'I need someone who plays a round instrument with strings, like a small guitar.', f: 'Please find the musician who plays a round instrument with strings. It looks like a small guitar.',
      fq: ['The banjo is ___ than the guitar.', 'smaller', 'more small', 'smallest', 'small'] },
  ];
  const ORD = [1, 0, 6, 3, 2, 7, 4, 5];
  const NEAR = new Set([1, 0, 6, 3]);
  const PENTA = [262, 294, 330, 392, 440, 523, 587, 659];          // nốt ngũ cung (C D E G A C D E)
  const T = globalThis.DINO_TTS = globalThis.DINO_TTS || [];
  MUS.forEach(m => { const P = m.he ? 'He' : 'She'; T.push(m.s, m.m, m.f, 'Thank you! See you on the stage!');
    if (m.w !== 'microphone') T.push('I can play the ' + m.w + '.', P + ' plays the ' + m.w + ' every day.'); else T.push('I can sing.', P + ' sings every day.');
    T.push(m.fq[0].replace('___', m.fq[1])); });
  T.push("Let's play music together!", 'Listen! The music is getting louder.');

  DinoCh(17, G => {
    const $ = s => document.querySelector(s);
    const ST = { x: 16, z: -26 };                                   // sân khấu (mặt quay về phía nam, +z)
    const A = [];                                                   // nhạc công: {m, g, b, ins, x, z, ph}
    let tt = 0, nt = 0, notes = null, near = '', show = 0;
    const tgt = () => G.shells < MUS.length ? ORD[G.shells] : -1;
    const lvOf = p => p.lv || G.LK;
    const me = () => { const { NET, P } = G; return NET.role ? P[NET.me] : P.find(p => !p.off); };
    const spot = j => { const r = j < 4 ? 0 : 1, k = j % 4; return { x: ST.x - 4.5 + k * 3, z: ST.z - 1.2 - r * 2.4, y: 1.2 + r * .5 }; };
    const hear = p => (G.has(p, 'headph') ? 70 : 45);              // bán kính nghe thấy tiếng tập đàn

    function qJoin(p, i) {
      const m = MUS[i], lv = lvOf(p), P = m.he ? 'He' : 'She';
      if (lv === 'starters') {
        if (m.w === 'microphone') { const o = ['sing', 'swim', 'sleep', 'cook'];
          return { id: 'band-s-' + i, label: 'I can sing.', tag: 'Mời lên sân khấu', passage: m.e, q: 'I can ___.', opts: G.shuffle(o), ans: 'sing', say: 'I can sing.', time: 28 }; }
        const o = G.shuffle(MUS.filter(x => x !== m && x.w !== 'microphone').map(x => x.w)).slice(0, 3);
        return { id: 'band-s-' + i, label: 'I can play the ' + m.w + '.', tag: 'Mời lên sân khấu', passage: m.e, q: 'I can play the ___.', opts: G.shuffle([m.w, ...o]), ans: m.w, say: 'I can play the ' + m.w + '.', time: 28 };
      }
      if (lv === 'movers') {
        const pl = m.w === 'microphone' ? [P + ' sings every day.', P + ' sing every day.', P + ' is sing every day.', P + ' singing every day.']
          : [P + ' plays the ' + m.w + ' every day.', P + ' play the ' + m.w + ' every day.', P + ' is play the ' + m.w + ' every day.', P + ' playing the ' + m.w + ' every day.'];
        return { id: 'band-m-' + i, label: pl[0], tag: 'Mời lên sân khấu', passage: m.e, q: 'Which sentence is right?', opts: G.shuffle(pl.slice()), ans: pl[0], say: pl[0], time: 32 };
      }
      const [q, ans, ...w] = m.fq;
      return { id: 'band-f-' + i, label: q.replace('___', ans), tag: 'Mời lên sân khấu', passage: m.e, q, opts: G.shuffle([ans, ...w]), ans, say: q.replace('___', ans), time: 34 };
    }

    /* nhạc cụ cầm trước ngực (gộp vào rig) */
    function ins(w, par) {
      const { THREE, mesh } = G, g = new THREE.Group(); g.position.set(0, 1.25, 1.05); par.add(g);
      const cy = (rt, rb, h, c, x, y, z, s) => mesh(new THREE.CylinderGeometry(rt, rb, h, s || 12), c, x, y, z, g);
      const bx = (a, b, c2, col, x, y, z) => mesh(new THREE.BoxGeometry(a, b, c2), col, x, y, z, g);
      if (w === 'drums') { const d = cy(.45, .45, .4, 0xd8483a, 0, -.2, .25); d.rotation.x = .3; cy(.46, .46, .05, 0xf4f2ee, 0, 0, .19).rotation.x = .3;
        for (const s of [-1, 1]) { const st = cy(.03, .03, .6, 0xe8d8b0, s * .3, .25, .2, 5); st.rotation.z = s * .6; } }
      else if (w === 'guitar') { const b = cy(.32, .36, .14, 0xc86a2a, 0, -.15, .1, 14); b.rotation.x = Math.PI / 2; cy(.1, .1, .16, 0x3a2a1a, 0, -.12, .12, 10).rotation.x = Math.PI / 2;
        const n = bx(.1, .8, .06, 0x6a4a2a, .35, .25, .1); n.rotation.z = -.9; }
      else if (w === 'piano') { g.position.set(0, .9, 1.5); bx(1.6, .5, .7, 0x2a2a2e, 0, 0, 0); bx(1.5, .06, .3, 0xf4f2ee, 0, .28, .22);
        for (let k = 0; k < 5; k++) bx(.08, .06, .16, 0x161616, -.6 + k * .3, .32, .16); for (const x of [-.7, .7]) bx(.1, .7, .1, 0x2a2a2e, x, -.55, 0); }
      else if (w === 'trumpet') { const t = cy(.05, .05, .7, 0xe8c040, 0, .1, .25, 8); t.rotation.x = Math.PI / 2; const bl = cy(.22, .05, .3, 0xe8c040, 0, .1, .7, 12); bl.rotation.x = Math.PI / 2; }
      else if (w === 'violin') { g.position.set(.25, 1.75, .95); const b = cy(.2, .24, .1, 0x9a4a1a, 0, 0, 0, 12); b.rotation.z = Math.PI / 2; b.rotation.y = .4; const n = bx(.06, .06, .5, 0x3a2a1a, -.05, 0, .35); n.rotation.y = .4;
        const bw = cy(.015, .015, .9, 0xe8d8b0, -.2, .15, .1, 4); bw.rotation.z = 1.1; }
      else if (w === 'saxophone') { const t = cy(.07, .12, .8, 0xe8b030, 0, -.05, .2, 10); t.rotation.x = -.2; const bl = cy(.18, .1, .25, 0xe8b030, 0, -.45, .35, 12); bl.rotation.x = -1.2; }
      else if (w === 'microphone') { cy(.03, .03, 1.6, 0x3a3a3e, 0, -.55, .45, 6); mesh(G.S(.12, 10, 8), 0x2a2a2e, 0, .3, .45, g); }
      else if (w === 'banjo') { const b = cy(.3, .3, .1, 0xf4f2ee, 0, -.15, .1, 16); b.rotation.x = Math.PI / 2; cy(.33, .33, .08, 0xb08040, 0, -.15, .08, 16).rotation.x = Math.PI / 2;
        const n = bx(.08, .8, .05, 0x6a4a2a, .3, .25, .1); n.rotation.z = -.9; }
      return g;
    }
    function dino(m) {
      const { THREE, mesh, S } = G, g = new THREE.Group(), b = new THREE.Group(); g.add(b);
      const sp = (r, col, x, y, z, sx = 1, sy = 1, sz2 = 1) => { const o = mesh(S(r, 10, 8), col, x, y, z, b); o.scale.set(sx, sy, sz2); return o; };
      const c = m.c, belly = 0xf2e6c8, dk = new THREE.Color(c).multiplyScalar(.72).getHex();
      sp(1, c, 0, 1.1, 0, .62, .6, .85); sp(.8, belly, 0, 1.05, .25, .55, .5, .7);
      { const n = mesh(new THREE.CylinderGeometry(.22, .3, .7, 8), c, 0, 1.75, .5, b); n.rotation.x = .4; }
      sp(.4, c, 0, 2.2, .78, .9, .85, 1.1); sp(.22, belly, 0, 2.05, 1.12, .9, .6, .8);
      for (const s of [-1, 1]) { sp(.07, 0x161616, s * .22, 2.32, 1.08); sp(.025, 0xffffff, s * .22 + .02, 2.35, 1.14); }
      { const t = mesh(new THREE.ConeGeometry(.32, 1.4, 8), c, 0, 1.0, -1.15, b); t.rotation.x = -1.85; }
      for (const [x, z] of [[-.32, .35], [.32, .35], [-.32, -.35], [.32, -.35]]) mesh(new THREE.CylinderGeometry(.15, .13, .8, 7), dk, x, .4, z, b);
      // nơ cổ đen (trang phục biểu diễn)
      for (const s of [-1, 1]) { const w = mesh(new THREE.ConeGeometry(.1, .2, 4), 0x161616, s * .1, 1.72, .82, b); w.rotation.z = s * Math.PI / 2; }
      ins(m.w, b);
      if (G.V2) G.V2.compactRig(g, { colors: true });
      g.scale.setScalar(1.2);
      const bl = G.blobShadow(g, 1); bl.visible = G.SHADOWLESS;
      return { g, b };
    }

    const panelUpd = force => {
      const { started, NET, P, shells, goalN, SFX, say } = G, box = $('#tmap'); if (!started) { box.hidden = true; return; }
      const t = tgt(); box.hidden = shells >= goalN();
      $('#tmT').textContent = 'Đêm nhạc Khủng long'; $('#tmN').textContent = Math.min(shells, goalN()) + '/' + goalN() + ' nhạc công lên sân khấu';
      const ps = NET.role ? [P[NET.me]] : P.filter(p => !p.off), L = $('#tmL'), sig = shells + ':' + near + ':' + ps.map(lvOf).join('|');
      if (sig === box.dataset.sig && !force) return; box.dataset.sig = sig; L.innerHTML = ''; if (t < 0) return;
      const m = MUS[t], seen = new Set();
      const row = (s, en) => { const r = document.createElement('p'), tx = document.createElement('span'); tx.textContent = s; r.append(tx);
        if (en) { const b = document.createElement('button'); b.textContent = 'Nghe'; b.onclick = () => { SFX.init(); say(en); }; r.append(b); } L.appendChild(r); };
      ps.forEach(p => { const lv = lvOf(p); if (seen.has(lv)) return; seen.add(lv); row(m[lv[0]], m[lv[0]]); });
      row(near === 'n' ? '🎶 Rất gần rồi! Nhìn nốt nhạc bay lên.' : near === 'm' ? '🎵 Nghe thấy tiếng nhạc rồi, đi về phía tiếng to hơn.' : 'Lắng nghe: tới gần bạn đang tập đàn sẽ nghe tiếng nhạc.');
    };

    /* cả ban chơi một đoạn nhạc ngắn khi đủ mục tiêu (mỗi bạn trên sân khấu một nốt) */
    function concert() {
      const { SFX, FX, hAt, say } = G; show = 6; say("Let's play music together!");
      const mel = [0, 2, 4, 3, 5, 4, 2, 0, 1, 2, 4, 7];
      mel.forEach((k, i) => SFX.note(PENTA[k], .32, .28, 0, i * .26));
      for (let i = 0; i < 5; i++) setTimeout(() => FX.sparkle(ST.x - 4 + i * 2, hAt(ST.x, ST.z) + 3, ST.z - 1), i * 300);
    }

    return {
      intro: 'Tối nay có hòa nhạc! Nghe lời nhạc trưởng, lắng tai tìm nhạc công đang tập đàn khắp đảo và mời lên sân khấu.',
      lmk: { stage: { x: ST.x, z: ST.z, n: 'stage', h: 7 } },
      slots: (() => { const o = {}; for (let x = -12; x <= 12; x += 4) for (let z = -6; z <= 12; z += 4) o['s' + x + '_' + z] = [ST.x + x, ST.z + z, 5]; return o; })(),
      tone: [.82, .9, .06, .66, .78, .14, .7, .26],
      tuft: 0x62a844,
      flowers: 1100,
      crit: ['bird', 'rabbit', 'beetle', 'bird', 'frog'],
      landmarks() { /* sân khấu, mái vòm, loa, cột đèn, ghế khán giả: tĩnh, gộp mesh */
        const { THREE, mesh, scene, hAt } = G;
        const g = new THREE.Group(); g.position.set(ST.x, hAt(ST.x, ST.z), ST.z); scene.add(g);
        const bx = (w, h, d, c, x, y, z) => mesh(new THREE.BoxGeometry(w, h, d), c, x, y, z, g);
        bx(14, 1.2, 7, 0x8a5a3a, 0, .6, -1.5); bx(14.2, .15, 7.2, 0xb07a4a, 0, 1.25, -1.5);        // sàn gỗ
        bx(4, .4, 1.2, 0x8a5a3a, 0, .2, 2.6); bx(4, .4, .8, 0x8a5a3a, 0, .6, 2.2);                 // bậc lên
        bx(14, 6, .4, 0x3a2a5a, 0, 4.2, -5);                                                          // vách sau tím đậm
        for (const s of [-1, 1]) { bx(.6, 7.5, .6, 0xd8483a, s * 7, 3.75, -4.8); bx(.6, 7.5, .6, 0xd8483a, s * 7, 3.75, 1.8); }
        { const r = bx(15.4, .45, 8.4, 0xd8483a, 0, 7.75, -1.5); r.rotation.x = -.06; bx(15.6, .5, .5, 0xffd23f, 0, 7.4, 2.6);   // mái + viền vàng
          for (let i = 0; i < 13; i++) { const c = mesh(new THREE.ConeGeometry(.6, .9, 4), i % 2 ? 0xffd23f : 0xd8483a, -7.2 + i * 1.2, 6.75, 2.6, g); c.rotation.x = Math.PI; c.rotation.y = Math.PI / 4; } }
        // nốt nhạc lớn trên vách sau
        for (const [x, c] of [[-3.5, 0xffd23f], [0, 0x7fc8ff], [3.5, 0xff8ab0]]) { mesh(G.S(.55, 12, 8), c, x, 3.4, -4.7, g).scale.set(1.2, .9, .4); bx(.16, 2.4, .2, c, x + .55, 4.5, -4.7); bx(.8, .25, .2, c, x + .9, 5.6, -4.7); }
        // loa hai bên
        for (const s of [-1, 1]) { bx(1.6, 2.6, 1.3, 0x2a2a2e, s * 8.6, 1.3, .8); for (const y of [.8, 1.9]) { const c = mesh(new THREE.CylinderGeometry(.45, .45, .1, 14), 0x5a5a62, s * 8.6, y, 1.47, g); c.rotation.x = Math.PI / 2; } }
        // ghế khán giả: 3 hàng băng ghế
        for (let r = 0; r < 3; r++) for (const s of [-1, 1]) { bx(5, .25, .8, 0x6a8ac8, s * 3.6, .55, 8 + r * 2.4); for (const x of [-2, 2]) bx(.2, .5, .6, 0x4a4a52, s * 3.6 + x, .25, 8 + r * 2.4); }
        // cột đèn chiếu
        for (const s of [-1, 1]) { bx(.2, 6, .2, 0x4a4a52, s * 10, 3, 5); const l = mesh(new THREE.CylinderGeometry(.35, .5, .7, 10), 0x2a2a2e, s * 10, 6.1, 5, g); l.rotation.x = -.8; l.rotation.z = s * .5; }
      },
      build() { /* 8 nhạc công rải khắp đảo, nốt nhạc bay trên đầu bạn cần tìm (động) */
        const { scene, hAt, rnd, THREE, mesh, WR0, WR } = G;
        MUS.forEach((m, i) => {
          const nr = NEAR.has(i), lo = nr ? 26 : WR0 + 10, hi = Math.max(lo + 4, nr ? WR0 - 12 : WR - 18), a0 = ORD.indexOf(i) * 2.4 + 1;
          let x = 0, z = 0; for (let t = 0; t < 60; t++) { const a = a0 + (rnd() - .5) * (.6 + t * .05), d = lo + rnd() * (hi - lo); x = Math.cos(a) * d; z = Math.sin(a) * d;
            if (Math.hypot(x - ST.x, z - ST.z) > 18 && hAt(x, z) > G.WATER_Y + .4 && Math.hypot(x - G.LAKE.x, z - G.LAKE.z) > G.LAKE.shore + 3 && !G.nearLmk(x, z, 7) && !G.solids.some(o => Math.hypot(o.x - x, o.z - z) < o.r + 3)) break; }
          const o = dino(m); o.g.position.set(x, hAt(x, z), z); o.g.rotation.y = rnd() * 6.28; scene.add(o.g);
          A.push({ m, ...o, x, z, ry: o.g.rotation.y, ph: rnd() * 6 }); if (G.DYNC) G.DYNC.push(o.g);
        });
        notes = new THREE.Group(); notes.userData.n = [];
        for (let i = 0; i < 3; i++) { const n = new THREE.Group(), c = [0xffd23f, 0x7fc8ff, 0xff8ab0][i];
          mesh(G.S(.42, 10, 8), c, 0, 0, 0, n, { emissive: c, emissiveIntensity: .5 }).scale.set(1.25, .9, .6); mesh(new THREE.BoxGeometry(.13, 1.3, .13), c, .46, .65, 0, n, { emissive: c, emissiveIntensity: .5 });
          notes.add(n); notes.userData.n.push(n); }
        notes.visible = false; scene.add(notes);
      },
      tick(dt) {
        const { hAt, shells, SFX, started, paused } = G; tt += dt; const t = tgt();
        A.forEach((a, i) => {
          const j = ORD.indexOf(i), there = j < shells, g = a.g.position;
          if (there) { const s = spot(j), y = hAt(ST.x, ST.z) + s.y; g.x += (s.x - g.x) * Math.min(1, dt * 3); g.z += (s.z - g.z) * Math.min(1, dt * 3); g.y += (y - g.y) * Math.min(1, dt * 3);
            a.g.rotation.y = 0; a.b.position.y = Math.abs(Math.sin(tt * (show > 0 ? 7 : 3) + a.ph)) * (show > 0 ? .3 : .1); a.b.rotation.z = Math.sin(tt * 2 + a.ph) * .08; }
          else { a.b.position.y = Math.max(0, Math.sin(tt * 3 + a.ph)) * .08; a.b.rotation.z = i === t ? Math.sin(tt * 4) * .1 : 0; }
        });
        if (show > 0) show -= dt;
        // nốt nhạc bay lên trên đầu bạn cần tìm, tiếng tập đàn to dần khi tới gần
        if (notes) { notes.visible = t >= 0; if (notes.visible) { const a = A[t]; notes.position.set(a.x, hAt(a.x, a.z) + 3.4, a.z);
          notes.userData.n.forEach((n, k) => { const u = (tt * .5 + k / 3) % 1; n.position.set(Math.sin(u * 6 + k) * .8, u * 4, Math.cos(u * 5 + k) * .4); n.scale.setScalar(.6 + Math.sin(u * Math.PI) * .7); }); } }
        const p = me(); let nn = '';
        if (p && t >= 0 && started && !paused) { const a = A[t], q = p.d.g.position, d = Math.hypot(q.x - a.x, q.z - a.z), R = hear(p);
          nn = d < 15 ? 'n' : d < R ? 'm' : '';
          if (d < R && (nt -= dt) <= 0) { nt = .45 + d / 60; const v = .05 + .3 * (1 - d / R) ** 2, pan = Math.max(-1, Math.min(1, (a.x - q.x) / 25));
            SFX.note(PENTA[(Math.floor(tt * 2.2) + t) % PENTA.length] * (MUS[t].w === 'drums' ? .5 : 1), .3, v, pan, 0, MUS[t].w === 'drums' ? 'sine' : MUS[t].w === 'microphone' ? 'sine' : 'triangle'); } }
        if (nn !== near) { near = nn; panelUpd(); }
      },
      mapUpd: panelUpd,
      cand(p, q, k) {
        const { shells, goalN, dist } = G; if (shells >= goalN()) return;
        for (let i = 0; i < A.length; i++) { const a = A[i]; if (ORD.indexOf(i) < shells) continue; if (dist(q, a.g.position) < 4 * k) return { type: 'band', pos: a.g.position, o: i, lbl: 'Mời lên sân khấu' }; }
      },
      act(p, c) {
        if (c.type !== 'band') return false;
        const { toast, ask, world } = G, t = tgt();
        if (c.o !== t) { G.SFX.bad(); toast('Bạn này chơi ' + MUS[c.o].e + ' ' + MUS[c.o].w + '. Nhạc trưởng đang cần bạn khác, nghe lại lời nhắn nhé!', p.i); return true; }
        ask(p, qJoin(p, t), ok => { if (!ok) { toast('Thử lại nhé!', p.i); return; } world('join', G.shells, p.i); });
        return true;
      },
      world(k, i, p) {
        if (k !== 'join') return undefined;
        const { toast, goalN, floatText, FX, SFX, say, castleUpd, has } = G, t = tgt();
        if (i !== G.shells || t < 0) return true; const m = MUS[t], a = A[t];
        G.shells++; const n = 20 + (has(p, 'headph') ? 5 : 0); p.stars += n; floatText(p.d.g.position, '+' + n + ' sao', '#ffd23f', p.i);
        FX.sparkle(a.g.position.x, a.g.position.y + 2, a.g.position.z); SFX.good(); say('Thank you! See you on the stage!'); castleUpd();
        toast('Bạn chơi ' + m.e + ' ' + m.w + ' lên sân khấu! ' + Math.min(G.shells, goalN()) + '/' + goalN());
        if (G.shells >= goalN()) setTimeout(concert, 1500);
        panelUpd(true); return true;
      },
      dbg: () => ({ t: tgt(), near, ST, A: A.map(a => ({ w: a.m.w, e: a.m.e, x: a.g.position.x, z: a.g.position.z })) }),
      guide() { const t = tgt(); if (t < 0) return []; const a = A[t]; return [{ x: a.x, z: a.z }]; },
    };
  });
})();
