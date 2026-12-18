/* Chương 14: Trường Khủng long. Thầy Tê giác (Mr Rhino) đứng trước trường ở giữa đảo, nhờ mang đồ dùng tới đúng phòng học.
   Bốn phòng học là bốn ngôi nhà rải trên đảo rộng: phòng mĩ thuật (art room) và thư viện (library) ở gần,
   phòng nhạc (music room) và nhà thể thao (sports hall) ở vành đất mới. Mỗi việc 2 bước: ở kệ đồ trước trường "Đếm đồ"
   (đếm đúng số đồ: Starters đếm hình tới 20, Movers/Flyers tính số tới 100) rồi mang tới đúng phòng "Mang vào lớp"
   (trả lời câu nội quy của phòng: must/mustn't...), xong +20 sao. Thứ tự việc cố định (ORD), số việc xong là `shells` chung.
   Khóa riêng của chương: cx.k = bước của việc hiện tại (0 chưa đếm, 1 đang mang). */
(function () {
  const NUM = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen',
    'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'];
  const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety', 'a hundred'];
  const word = n => n <= 20 ? NUM[n] : n % 10 ? TENS[n / 10 | 0] + '-' + NUM[n % 10] : TENS[n / 10];
  /* 4 phòng: tên tiếng Anh, hình, câu nội quy theo cấp [câu có ___, đáp án, 3 sai] */
  const ROOM = {
    art: { n: 'art room', e: '🎨', c: 0xf08a3a, q: {
      starters: ['We draw and ___ pictures in the art room.', 'paint', 'swim', 'sleep', 'cook'],
      movers: ['After the art lesson, you must wash your ___.', 'hands', 'ears', 'feet', 'teeth'],
      flyers: ['You ___ put the paints away at the end of the lesson.', 'have to', "mustn't", "don't have to", "can't"] } },
    music: { n: 'music room', e: '🎵', c: 0x9a62c8, q: {
      starters: ['We sing ___ in the music room.', 'songs', 'books', 'apples', 'balls'],
      movers: ['In the music room, we play the ___.', 'piano', 'football', 'computer', 'kitchen'],
      flyers: ['You ___ touch the instruments with dirty hands.', "mustn't", 'must', 'have to', 'should'] } },
    lib: { n: 'library', e: '📚', c: 0x4a86d8, q: {
      starters: ['We read ___ in the library.', 'books', 'balls', 'beds', 'cakes'],
      movers: ['In the library, you must be ___.', 'quiet', 'loud', 'wet', 'hungry'],
      flyers: ['You ___ eat or drink in the library.', "mustn't", 'must', 'have to', 'should'] } },
    gym: { n: 'sports hall', e: '⚽', c: 0x5fae4a, q: {
      starters: ['We play ___ in the sports hall.', 'basketball', 'the piano', 'with paints', 'in bed'],
      movers: ['In the sports hall, we run and ___.', 'jump', 'sleep', 'read', 'paint'],
      flyers: ['You ___ wear sports shoes in the sports hall.', 'have to', "mustn't", "don't have to", "can't"] } },
  };
  /* 8 việc: đồ (số nhiều), hình, phòng. Số lượng ra theo cấp lúc đếm. */
  const JOB = [
    { w: 'pencils', e: '✏️', r: 'art' }, { w: 'books', e: '📕', r: 'lib' }, { w: 'balls', e: '⚽', r: 'gym' }, { w: 'drums', e: '🥁', r: 'music' },
    { w: 'paints', e: '🖌️', r: 'art' }, { w: 'guitars', e: '🎸', r: 'music' }, { w: 'comics', e: '📗', r: 'lib' }, { w: 'rackets', e: '🏸', r: 'gym' },
  ];
  /* số đồ của việc i (cố định để mọi máy cùng đáp án): Starters 3–12 (đếm hình), Movers hộp x 10 + lẻ, Flyers bớt đi */
  const CNT = i => ({ s: 3 + (i * 5) % 10, b: 2 + i % 4, o: (i * 3) % 10, t: 20 + (i * 7) % 30 });
  const say = (i, lv) => {
    const j = JOB[i], r = ROOM[j.r];
    if (lv === 'starters') return 'Take the ' + j.w + ' to the ' + r.n + '.';
    if (lv === 'movers') return 'Please count the ' + j.w + ' and take them to the ' + r.n + '.';
    return "Mr Rhino says: 'The " + r.n + " needs some " + j.w + ". You must count them first.'";
  };
  const T = globalThis.DINO_TTS = globalThis.DINO_TTS || [];
  JOB.forEach((j, i) => ['starters', 'movers', 'flyers'].forEach(lv => T.push(say(i, lv))));
  Object.values(ROOM).forEach(r => Object.values(r.q).forEach(q => T.push(q[0].replace('___', q[1]), q[0].replace('___', 'blank'))));
  T.push('Thank you! Well done!');
  const ORD = [0, 3, 1, 2, 5, 6, 4, 7];

  DinoCh(14, G => {
    const $ = s => document.querySelector(s);
    const SCH = { x: -6, z: 30 }, SHELF = { x: 2, z: 22.5 }, TCH = { x: -3, z: 23 };
    const POS = {};                                                 // phòng: {x, z} đặt trong landmarks theo đảo rộng
    let K = 0, rhino = null, box = null, beam = null, tt = 0;
    const tgt = () => G.shells < JOB.length ? ORD[G.shells] : -1;
    const lvOf = p => p.lv || G.LK;
    const dirOf = (x, z) => ['north', 'east', 'south', 'west'][((Math.round(Math.atan2(x, -z) / (Math.PI / 2)) % 4) + 4) % 4];

    /* ---------- câu hỏi ---------- */
    function qCount(p, i) {
      const j = JOB[i], lv = lvOf(p), c = CNT(i);
      if (lv === 'starters') {
        const n = c.s, a = NUM[n], o = G.shuffle([n - 2, n - 1, n + 1, n + 2].filter(x => x > 0 && x <= 20)).slice(0, 3).map(x => NUM[x]);
        return { id: 'sch-c-s-' + i, label: n + ' ' + j.w + ' → ' + a, tag: 'Đếm đồ', passage: j.e.repeat(n), q: 'How many ' + j.w + ' are there?', opts: G.shuffle([a, ...o]), ans: a,
          say: 'There are ' + a + ' ' + j.w + '.', time: 35 };
      }
      if (lv === 'movers') {
        const n = c.b * 10 + c.o, a = word(n), o = G.shuffle([n + 10, n - 10, c.b + c.o + 10, n + 1].filter(x => x > 0 && x !== n && x <= 100)).slice(0, 3).map(word);
        const t = 'There are ' + NUM[c.b] + ' boxes of ' + j.w + '. There are ten ' + j.w + ' in each box' + (c.o ? ' and ' + NUM[c.o] + ' more on the table.' : '.');
        return { id: 'sch-c-m-' + i, label: t + ' → ' + a, tag: 'Đếm đồ', passage: t, q: 'How many ' + j.w + ' are there?', opts: G.shuffle([a, ...o]), ans: a, say: t + ' There are ' + a + '.', time: 45 };
      }
      const n = 10 + (i * 9) % 40, all = c.t + n, a = word(n), o = G.shuffle([all, c.t, n + 10, n - 5].filter(x => x > 0 && x !== n && x <= 100)).slice(0, 3).map(word);
      const t = 'There were ' + word(all) + ' ' + j.w + ' in the cupboard. The children took ' + word(c.t) + ' to their classroom.';
      return { id: 'sch-c-f-' + i, label: t + ' → ' + a, tag: 'Đếm đồ', passage: t, q: 'How many ' + j.w + ' are in the cupboard now?', opts: G.shuffle([a, ...o]), ans: a,
        say: 'There are ' + a + ' ' + j.w + ' in the cupboard now.', time: 50 };
    }
    function qRule(p, k) {
      const lv = lvOf(p), [s, a, ...d] = ROOM[k].q[lv];
      return { id: 'sch-r-' + lv + '-' + k, label: s.replace('___', a), tag: 'Nội quy', q: s, opts: G.shuffle([a, ...d]), ans: a, say: s.replace('___', a), time: 30 };
    }

    /* ---------- dựng: chữ/hình trên biển (canvas nhỏ, một ảnh cho mỗi biển) ---------- */
    function signTex(e, t, bg) {
      const c = document.createElement('canvas'); c.width = 256; c.height = 128; const x = c.getContext('2d');
      x.fillStyle = bg; x.fillRect(0, 0, 256, 128); x.fillStyle = '#fff'; x.fillRect(6, 6, 244, 116); x.fillStyle = bg;
      x.font = '64px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(e, 62, 66);
      x.font = 'bold 30px sans-serif'; x.fillStyle = '#222'; x.fillText(t, 170, 66);
      const tx = new G.THREE.CanvasTexture(c); tx.colorSpace = G.THREE.SRGBColorSpace; return tx;
    }
    function rhinoMesh() {
      const { THREE, mesh, S } = G, g = new THREE.Group(), b = new THREE.Group(); g.add(b);
      const sp = (r, c, x, y, z, sx = 1, sy = 1, sz = 1) => { const o = mesh(S(r, 12, 10), c, x, y, z, b); o.scale.set(sx, sy, sz); return o; };
      const gr = 0x9a9aa4;
      sp(1, gr, 0, 1.6, 0, .9, .85, 1.25); sp(.6, gr, 0, 2.1, 1.2, .9, .85, 1.1);
      { const h = mesh(new THREE.ConeGeometry(.2, .7, 8), 0xf2ead8, 0, 2.5, 1.75, b); h.rotation.x = .5; }
      for (const s of [-1, 1]) { sp(.07, 0x161616, s * .32, 2.35, 1.6); sp(.14, gr, s * .38, 2.65, 1.0, .6, 1, .4); }
      for (const s of [-1, 1]) { const gl = mesh(new THREE.TorusGeometry(.16, .03, 6, 14), 0x2a2a2e, s * .3, 2.35, 1.68, b); gl.rotation.y = 0; }
      mesh(new THREE.BoxGeometry(1.75, .9, 1.4), 0x2f5f9e, 0, 1.75, .3, b);          // áo thầy giáo
      mesh(new THREE.BoxGeometry(.2, .5, .06), 0xd8483a, 0, 2, 1.02, b);             // cà vạt
      for (const [x, z] of [[-.5, .65], [.5, .65], [-.5, -.65], [.5, -.65]]) mesh(new THREE.CylinderGeometry(.26, .24, 1, 8), gr, x, .5, z, b);
      if (G.V2) G.V2.compactRig(g, { colors: true });
      return { g, b };
    }

    /* ---------- khung "Trường Khủng long" (#tmap) ---------- */
    const panelUpd = force => {
      const { started, NET, P, shells, goalN, SFX, say: spk } = G, bx = $('#tmap'); if (!started) { bx.hidden = true; return; }
      const t = tgt(); bx.hidden = shells >= goalN();
      $('#tmT').textContent = 'Trường Khủng long'; $('#tmN').textContent = Math.min(shells, goalN()) + '/' + goalN() + ' việc thầy nhờ';
      const ps = NET.role ? [P[NET.me]] : P.filter(p => !p.off), L = $('#tmL'), sig = shells + ':' + K + ':' + ps.map(p => lvOf(p)).join('|');
      if (sig === bx.dataset.sig && !force) return; bx.dataset.sig = sig; L.innerHTML = ''; if (t < 0) return;
      const j = JOB[t], r = ROOM[j.r], seen = new Set();
      const row = (s, en) => { const p = document.createElement('p'), tx = document.createElement('span'); tx.textContent = s; p.append(tx);
        if (en) { const b = document.createElement('button'); b.textContent = 'Nghe'; b.onclick = () => { SFX.init(); spk(en); }; p.append(b); } L.appendChild(p); };
      if (K === 0) ps.forEach(p => { const lv = lvOf(p); if (seen.has(lv)) return; seen.add(lv); const s = say(t, lv); row(s, s); });
      else row('Đang mang ' + j.e + ' ' + j.w + ' tới ' + r.e + ' ' + r.n + ' (phía ' + dirOf(POS[j.r].x, POS[j.r].z) + ').');
    };

    return {
      intro: 'Thầy Tê giác cần giúp! Đếm đồ ở kệ trước trường rồi mang tới đúng phòng học.',
      lmk: { school: { x: SCH.x, z: SCH.z, n: 'school', h: 10 } },
      slots: (() => { const o = { shelf: [SHELF.x, SHELF.z, 5], tch: [TCH.x, TCH.z, 5] }; // sân trường trống cây
        for (let x = -14; x <= 14; x += 5) for (let z = -8; z <= 10; z += 5) o['y' + x + '_' + z] = [SCH.x + x, SCH.z - z, 5]; return o; })(),
      tone: [.12, .2, .3, .74, .8, .12, .74, .22],
      tuft: 0x6aa83a,
      flowers: 900,
      crit: ['rabbit', 'chick', 'beetle', 'mouse', 'frog'],
      landmarks() { /* trường chính, kệ đồ, 4 phòng học (2 gần, 2 ở vành mới): tĩnh, gộp mesh */
        const { THREE, mesh, scene, hAt, solids, WR0, WR } = G;
        const grp = (x, z, ry) => { const g = new THREE.Group(); g.position.set(x, hAt(x, z), z); g.rotation.y = ry || 0; scene.add(g); return g; };
        const bx = (w, h, d, c, x, y, z, p) => mesh(new THREE.BoxGeometry(w, h, d), c, x, y, z, p);
        const roof = (w, d, h, c, y, p) => { const rg = new THREE.CylinderGeometry(1, 1, 1, 3); rg.rotateZ(Math.PI / 2); rg.rotateX(-Math.PI / 2); const r = mesh(rg, c, 0, y + h / 3, 0, p); r.scale.set(w * 1.04, h / 1.5, d / 1.73 * 1.08); return r; };
        // trường chính: nhà vàng 2 tầng, mái đỏ, tháp chuông, cửa quay ra kệ đồ (+z hướng về giữa đảo)
        { const g = grp(SCH.x, SCH.z, Math.PI); bx(14, 7, 7, 0xf0d070, 0, 3.5, 0, g); roof(14, 7, 3, 0xc8483a, 7, g);
          bx(3, 3, 3, 0xf0d070, 0, 9.5, 0, g); mesh(new THREE.ConeGeometry(2.4, 2.4, 4), 0xc8483a, 0, 12.2, 0, g).rotation.y = Math.PI / 4;
          mesh(new THREE.CylinderGeometry(.55, .45, .7, 10), 0xd8b040, 0, 9.4, 1.55, g);
          bx(2.4, 3.2, .15, 0x7a4a2a, 0, 1.6, 3.55, g); for (const x of [-5, -2.6, 2.6, 5]) for (const y of [2.2, 5.2]) bx(1.5, 1.5, .12, 0x9ad0e8, x, y, 3.55, g);
          bx(16, .3, 9, 0xd8d4cc, 0, .15, 0, g); solids.push({ x: SCH.x - 4.5, z: SCH.z, r: 4 }, { x: SCH.x + 4.5, z: SCH.z, r: 4 });
          // cột cờ
          mesh(new THREE.CylinderGeometry(.07, .07, 7, 6), 0xd8d4cc, 8.5, 3.5, 4, g); bx(.04, 1, 1.6, 0xd8483a, 8.5, 6.4, 3.2, g); }
        // kệ đồ dùng: tủ gỗ mở, có hộp màu
        { const g = grp(SHELF.x, SHELF.z, Math.PI); bx(3.2, 2.2, .12, 0xa0703a, 0, 1.1, -.45, g); for (const x of [-1.55, 1.55]) bx(.12, 2.2, 1, 0xa0703a, x, 1.1, 0, g); for (const y of [.05, .95, 2.15]) bx(3.2, .1, 1, 0x7a5028, 0, y, 0, g);
          for (let i = 0; i < 4; i++) { bx(.6, .5, .6, [0xd8483a, 0x4a86d8, 0xf0c83a, 0x5fae4a][i], -1.1 + i * .73, 1.3, .1, g); bx(.6, .45, .6, [0x5fae4a, 0xf08a3a, 0x9a62c8, 0xd8483a][i], -1.1 + i * .73, .5, .1, g); }
          solids.push({ x: SHELF.x, z: SHELF.z, r: 1.6 }); }
        // 4 phòng học: art/lib ở giữa đảo, music/gym ở vành mới (đảo rộng); hướng cửa nhìn về giữa đảo
        const far = (WR0 + WR) / 2, spots = { art: [30, -26], lib: [-36, -18], music: [-far * .72, far * .66], gym: [far * .8, far * .45] };
        Object.entries(spots).forEach(([k, [x, z]]) => {
          const r = ROOM[k], a = Math.atan2(-x, -z), g = grp(x, z, a); POS[k] = { x, z };
          bx(8, 4.4, 6, 0xf4f2ee, 0, 2.2, 0, g); roof(8, 6, 2.4, r.c, 4.4, g); bx(8.4, .3, 6.4, r.c, 0, .15, 0, g);
          bx(1.8, 2.8, .12, 0x7a4a2a, 0, 1.4, 3.05, g); for (const s of [-1, 1]) bx(1.4, 1.2, .1, 0x9ad0e8, s * 2.6, 2.4, 3.05, g);
          // biển tên có hình: mesh riêng (không gộp, userData.dyn) để giữ ảnh
          const sg = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 2.2), new THREE.MeshBasicMaterial({ map: signTex(r.e, r.n, '#' + r.c.toString(16).padStart(6, '0')) }));
          g.updateMatrixWorld(true); sg.position.copy(g.localToWorld(new THREE.Vector3(0, 5.2, 3.2))); sg.rotation.y = a; sg.userData.dyn = 1; scene.add(sg);
          solids.push({ x, z, r: 4.6 });
        });
      },
      build() { /* thầy Tê giác, thùng đồ trên lưng người mang, cột sáng chỉ đường (động) */
        const { scene, hAt, THREE, mesh } = G;
        rhino = rhinoMesh(); rhino.g.position.set(TCH.x, hAt(TCH.x, TCH.z), TCH.z); rhino.g.rotation.y = Math.PI * .1; scene.add(rhino.g);
        box = new THREE.Group(); mesh(new THREE.BoxGeometry(1, .7, .8), 0xc8a070, 0, 0, 0, box); mesh(new THREE.BoxGeometry(1.02, .12, .82), 0x9a7048, 0, .2, 0, box);
        box.visible = false; scene.add(box);
        beam = new THREE.Mesh(new THREE.CylinderGeometry(.7, 1.2, 46, 10, 1, true), new THREE.MeshBasicMaterial({ color: 0x7ad0ff, transparent: true, opacity: .3,
          blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); beam.visible = false; scene.add(beam);
      },
      tick(dt) {
        const { hAt, P } = G; tt += dt; const t = tgt();
        if (rhino) { rhino.b.position.y = Math.max(0, Math.sin(tt * 2.2)) * .06; rhino.b.rotation.y = Math.sin(tt * .7) * .25; }
        // thùng đồ bay theo người gần phòng cần tới nhất (chỉ là hình, không phải luật)
        if (box) { box.visible = K === 1 && t >= 0; if (box.visible) { const r = POS[JOB[t].r], p = P.filter(q => !q.off).sort((a, b) => Math.hypot(a.d.g.position.x - r.x, a.d.g.position.z - r.z) - Math.hypot(b.d.g.position.x - r.x, b.d.g.position.z - r.z))[0];
          if (p) { const q = p.d.g.position; box.position.set(q.x, q.y + 4.2 + Math.sin(tt * 3) * .1, q.z); box.rotation.y = tt; } } }
        if (beam) { beam.visible = K === 1 && t >= 0; if (beam.visible) { const r = POS[JOB[t].r]; beam.position.set(r.x, hAt(r.x, r.z) + 23, r.z); } }
      },
      mapUpd: panelUpd,
      cand(p, q, k) {
        const { shells, goalN, hAt } = G; if (shells >= goalN()) return; const t = tgt();
        if (Math.hypot(q.x - SHELF.x, q.z - SHELF.z) < 4.5 * k) return { type: 'shelf', pos: { x: SHELF.x, y: hAt(SHELF.x, SHELF.z), z: SHELF.z }, o: t, lbl: K === 0 ? 'Đếm đồ' : 'Đã đếm rồi' };
        for (const [kk, r] of Object.entries(POS)) if (Math.hypot(q.x - r.x, q.z - r.z) < 7.5 * k) return { type: 'room', pos: { x: r.x, y: hAt(r.x, r.z), z: r.z }, o: kk, lbl: 'Mang vào ' + ROOM[kk].n };
      },
      act(p, c) {
        const { toast, ask, world } = G, t = tgt();
        if (c.type === 'shelf') {
          if (K !== 0) { toast('Đã đếm rồi! Mang ' + JOB[t].w + ' tới ' + ROOM[JOB[t].r].n + ' nhé.', p.i); return true; }
          ask(p, qCount(p, t), ok => { if (!ok) { toast('Đếm lại nhé!', p.i); return; } world('cnt', G.shells, p.i); });
        } else if (c.type === 'room') {
          if (K !== 1) { toast('Tới kệ đồ trước trường (school) đếm đồ trước đã!', p.i); return true; }
          if (c.o !== JOB[t].r) { G.SFX.bad(); toast('Đây là ' + ROOM[c.o].n + '. ' + JOB[t].w + ' phải mang tới ' + ROOM[JOB[t].r].n + '!', p.i); return true; }
          ask(p, qRule(p, c.o), ok => { if (!ok) { toast('Nhớ nội quy của phòng nhé. Thử lại!', p.i); return; } world('deliv', G.shells, p.i); });
        } else return false;
        return true;
      },
      world(k, i, p) {
        if (k !== 'cnt' && k !== 'deliv') return undefined;
        const { toast, goalN, floatText, FX, SFX, say: spk, castleUpd, has } = G, t = tgt();
        if (i !== G.shells || t < 0) return true; const j = JOB[t], r = ROOM[j.r];
        if (k === 'cnt') { if (K !== 0) return true; K = 1; SFX.pop(); toast(p.name + ' đếm xong ' + j.e + ' ' + j.w + '. Mang tới ' + r.e + ' ' + r.n + '!'); }
        else {
          if (K !== 1) return true; K = 0; G.shells++; const n = 20 + (has(p, 'satchel') ? 5 : 0); p.stars += n; floatText(p.d.g.position, '+' + n + ' sao', '#ffd23f', p.i);
          const q = POS[j.r]; FX.sparkle(q.x, G.hAt(q.x, q.z) + 3, q.z); SFX.good(); spk('Thank you! Well done!'); castleUpd();
          toast(p.name + ' mang ' + j.w + ' tới ' + r.n + '! ' + Math.min(G.shells, goalN()) + '/' + goalN());
        }
        panelUpd(true); return true;
      },
      dbg: () => ({ t: tgt(), K, SHELF, POS, job: tgt() >= 0 ? JOB[tgt()] : null }), // cho test E2E
      snap() { return { k: K }; },
      apply(cx) { if (cx && typeof cx.k === 'number') { K = cx.k; panelUpd(true); } },
      guide() {
        const t = tgt(); if (t < 0) return [];
        if (K === 1) { const r = POS[JOB[t].r]; return [{ x: r.x, z: r.z }]; }
        return [{ x: SHELF.x, z: SHELF.z }];
      },
    };
  });
})();
