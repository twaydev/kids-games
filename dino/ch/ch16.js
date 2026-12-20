/* Chương 16: Tiệc Sinh nhật Bà. Hôm nay sinh nhật Bà (Grandma)! Cả nhà khủng long đang ở khắp đảo rộng: bố mẹ, anh chị ở
   giữa đảo, cô chú, anh họ, ông ở vành đất mới. Mỗi người muốn một món quà mới chịu tới tiệc. Mỗi lượt 2 bước:
   ở bàn quà cạnh bàn tiệc "Chọn quà" (nghe lời nhắn, chọn đúng món bằng hình), mang tới đúng người "Tặng quà"
   (trả lời câu whose / 's / would like), người đó vui vẻ về ngồi vào bàn tiệc (+20 sao). Thứ tự cố định (ORD),
   số người đã tới là `shells` chung. Khóa riêng: cx.k = bước (0 chưa chọn quà, 1 đang mang quà). */
(function () {
  /* 8 người: tên (tiếng Anh), màu, món muốn, lời nhắn theo cấp (Movers/Flyers là câu đố, không nói tên món) */
  const FAM = [
    { n: 'mum', c: 0xf08ab8, g: '💐', w: 'flowers', s: 'Mum would like some flowers.', m: 'Mum loves pretty things from the garden. They smell nice.', f: "Mum said: 'I'd like something colourful from the garden to put in a vase.'" },
    { n: 'dad', c: 0x4a86d8, g: '📷', w: 'camera', s: 'Dad would like a camera.', m: 'Dad wants to take photos at the party.', f: "Dad said: 'I'd like something to take photos of Grandma's party with.'" },
    { n: 'brother', c: 0x5fae4a, g: '🪁', w: 'kite', s: 'Your brother would like a kite.', m: 'Your brother likes flying things in the park on windy days.', f: "Your brother said: 'I'd like something I can fly when it's windy.'" },
    { n: 'sister', c: 0xf0c83a, g: '🧸', w: 'teddy bear', s: 'Your sister would like a teddy bear.', m: 'Your sister wants a soft toy animal to sleep with.', f: "Your sister said: 'I'd like a soft brown toy to take to bed with me.'" },
    { n: 'aunt', c: 0x9a62c8, g: '📕', w: 'book', s: 'Your aunt would like a book.', m: 'Your aunt loves reading stories.', f: "Your aunt said: 'I'd like something with lots of pages and an exciting story.'" },
    { n: 'uncle', c: 0xd8483a, g: '🎸', w: 'guitar', s: 'Your uncle would like a guitar.', m: 'Your uncle wants to play music and sing songs.', f: "Your uncle said: 'I'd like an instrument with strings to play at the party.'" },
    { n: 'cousin', c: 0xf08a3a, g: '🤖', w: 'robot', s: 'Your cousin would like a robot.', m: 'Your cousin likes toys that can walk and talk.', f: "Your cousin said: 'I'd like a toy that moves and talks like a machine.'" },
    { n: 'grandpa', c: 0x9a9a9e, g: '🎂', w: 'cake', s: 'Grandpa would like a cake.', m: "Grandpa wants something sweet with candles for Grandma's birthday.", f: "Grandpa said: 'I'd like something sweet with candles on top for Grandma.'" },
  ];
  const ORD = [2, 4, 0, 6, 3, 5, 1, 7];
  const NEAR = new Set([0, 1, 2, 3]);
  const DIRS = ['north', 'east', 'south', 'west'];
  const who = f => ['mum', 'dad', 'grandpa'].includes(f.n) ? f.n[0].toUpperCase() + f.n.slice(1) : 'your ' + f.n;
  const whoC = f => { const s = who(f); return s[0].toUpperCase() + s.slice(1); };
  const T = globalThis.DINO_TTS = globalThis.DINO_TTS || [];
  FAM.forEach(f => { T.push(f.s, f.m, f.f, 'Here is your ' + f.w + '.', 'Thank you! See you at the party!'); DIRS.forEach(d => T.push(whoC(f) + " is in the " + d + '.')); });
  T.push('Happy birthday, Grandma!');

  DinoCh(16, G => {
    const $ = s => document.querySelector(s);
    const TB = { x: -14, z: 22 }, GIFT = { x: -4, z: 18 };          // bàn tiệc, bàn quà
    const A = [];                                                   // người nhà: {f, g, b, x, z, dir, at}
    let K = 0, tt = 0, beam = null, gma = null, gift = null;
    const tgt = () => G.shells < FAM.length ? ORD[G.shells] : -1;
    const lvOf = p => p.lv || G.LK;
    const dirOf = (x, z) => DIRS[((Math.round(Math.atan2(x, -z) / (Math.PI / 2)) % 4) + 4) % 4];
    const seat = j => { const a = j / FAM.length * Math.PI * 2; return { x: TB.x + Math.cos(a) * 4.2, z: TB.z + Math.sin(a) * 2.8, ry: Math.atan2(-Math.cos(a), -Math.sin(a)) }; };

    function qGift(p, i) {
      const f = FAM[i], lv = lvOf(p), say = f[lv[0]], opts = G.shuffle([f.g, ...G.shuffle(FAM.filter(x => x !== f).map(x => x.g)).slice(0, 3)]);
      return { id: 'bday-g-' + lv + '-' + i, label: say + ' → ' + f.w, tag: 'Chọn quà', listen: say, q: 'Nghe lời nhắn rồi chọn món quà.', sq: 'Listen to the message and choose the present.', opts, ans: f.g, ansTxt: f.g + ' ' + f.w, pics: 1,
        say: whoC(f) + ' would like ' + (f.w === 'flowers' ? 'some flowers' : 'a ' + f.w) + '.', time: lv === 'flyers' ? 40 : 32 };
    }
    function qGive(p, i) {
      const f = FAM[i], lv = lvOf(p);
      if (lv === 'starters') { const o = G.shuffle(FAM.filter(x => x !== f).map(x => x.w)).slice(0, 3);
        return { id: 'bday-s-' + i, label: 'Here is your ' + f.w + '.', tag: 'Tặng quà', passage: f.g, q: 'Here is your ___.', opts: G.shuffle([f.w, ...o]), ans: f.w, say: 'Here is your ' + f.w + '.', time: 28 }; }
      if (lv === 'movers') { const n = f.n, ans = "It's my " + n + "'s.";
        return { id: 'bday-m-' + i, label: 'Whose ' + f.w + ' is this? ' + ans, tag: 'Tặng quà', passage: f.g, q: 'Whose ' + f.w + ' is this?', opts: G.shuffle([ans, "It's my " + n + '.', "It my " + n + "'s.", "Its my " + n + 's.']), ans, say: ans, time: 30 }; }
      const ans = "Yes, I'd love one! Thank you!";
      return { id: 'bday-f-' + i, label: 'Would you like a present? ' + ans, tag: 'Tặng quà', passage: f.g, q: "'Would you like a present?' What does " + who(f) + ' say?',
        opts: G.shuffle([ans, "Yes, I'd like.", 'Yes, I like it one.', "Yes, I'm like."]), ans, say: ans, time: 32 };
    }

    function dino(f, sz) {
      const { THREE, mesh, S } = G, g = new THREE.Group(), b = new THREE.Group(); g.add(b);
      const sp = (r, col, x, y, z, sx = 1, sy = 1, sz2 = 1) => { const o = mesh(S(r, 10, 8), col, x, y, z, b); o.scale.set(sx, sy, sz2); return o; };
      const c = f.c, belly = 0xf2e6c8, dk = new THREE.Color(c).multiplyScalar(.72).getHex();
      sp(1, c, 0, 1.1, 0, .62, .6, .85); sp(.8, belly, 0, 1.05, .25, .55, .5, .7);
      { const n = mesh(new THREE.CylinderGeometry(.22, .3, .7, 8), c, 0, 1.75, .5, b); n.rotation.x = .4; }
      sp(.4, c, 0, 2.2, .78, .9, .85, 1.1); sp(.22, belly, 0, 2.05, 1.12, .9, .6, .8);
      for (const s of [-1, 1]) { sp(.07, 0x161616, s * .22, 2.32, 1.08); sp(.025, 0xffffff, s * .22 + .02, 2.35, 1.14); }
      { const t = mesh(new THREE.ConeGeometry(.32, 1.4, 8), c, 0, 1.0, -1.15, b); t.rotation.x = -1.85; }
      for (const [x, z] of [[-.32, .35], [.32, .35], [-.32, -.35], [.32, -.35]]) mesh(new THREE.CylinderGeometry(.15, .13, .8, 7), dk, x, .4, z, b);
      // mũ tiệc nhọn sọc màu (ai cũng đội)
      mesh(new THREE.ConeGeometry(.22, .55, 10), 0xffd23f, 0, 2.75, .7, b); mesh(G.S(.08, 6, 4), 0xff5a8a, 0, 3.05, .7, b);
      if (f.n === 'grandma') { for (const s of [-1, 1]) { const gl = mesh(new THREE.TorusGeometry(.13, .025, 6, 12), 0xc8a040, s * .22, 2.3, 1.16, b); } mesh(new THREE.TorusGeometry(.42, .08, 6, 16), 0xf4f2ee, 0, 1.6, .45, b).rotation.x = 1.2; }
      if (G.V2) G.V2.compactRig(g, { colors: true });
      g.scale.setScalar(sz || 1.2);
      const bl = G.blobShadow(g, 1); bl.visible = G.SHADOWLESS;
      return { g, b };
    }

    const panelUpd = force => {
      const { started, NET, P, shells, goalN, SFX, say } = G, box = $('#tmap'); if (!started) { box.hidden = true; return; }
      const t = tgt(); box.hidden = shells >= goalN();
      $('#tmT').textContent = 'Tiệc Sinh nhật Bà'; $('#tmN').textContent = Math.min(shells, goalN()) + '/' + goalN() + ' người đã tới tiệc';
      const ps = NET.role ? [P[NET.me]] : P.filter(p => !p.off), L = $('#tmL'), sig = shells + ':' + K + ':' + ps.map(lvOf).join('|');
      if (sig === box.dataset.sig && !force) return; box.dataset.sig = sig; L.innerHTML = ''; if (t < 0) return;
      const f = FAM[t], a = A[t], seen = new Set();
      const row = (s, en) => { const r = document.createElement('p'), tx = document.createElement('span'); tx.textContent = s; r.append(tx);
        if (en) { const b = document.createElement('button'); b.textContent = 'Nghe'; b.onclick = () => { SFX.init(); say(en); }; r.append(b); } L.appendChild(r); };
      if (K === 0) ps.forEach(p => { const lv = lvOf(p); if (seen.has(lv)) return; seen.add(lv); row(f[lv[0]], f[lv[0]]); }), row('Tới bàn quà cạnh bàn tiệc để chọn quà.');
      else { const s = whoC(f) + ' is in the ' + a.dir + '.'; row('Đã có ' + f.g + ' ' + f.w + '. ' + s, s); }
    };

    return {
      intro: 'Hôm nay sinh nhật Bà! Chọn đúng quà rồi mang tới cho từng người trong nhà để mời họ về dự tiệc.',
      lmk: { party: { x: TB.x, z: TB.z, n: 'party', h: 7 } },
      slots: (() => { const o = {}; for (let x = -10; x <= 16; x += 5) for (let z = -8; z <= 8; z += 5) o['p' + x + '_' + z] = [TB.x + x, TB.z + z, 5]; return o; })(),
      tone: [.9, .95, .04, .7, .8, .12, .72, .24],
      tuft: 0x6aae44,
      flowers: 1300,
      crit: ['rabbit', 'chick', 'beetle', 'chick', 'mouse'],
      landmarks() { /* bàn tiệc dài, bánh kem, cổng hoa, dây cờ, bàn quà: tĩnh, gộp mesh */
        const { THREE, mesh, scene, hAt } = G;
        const grp = (x, z, ry) => { const g = new THREE.Group(); g.position.set(x, hAt(x, z), z); g.rotation.y = ry || 0; scene.add(g); return g; };
        const bx = (w, h, d, c, x, y, z, p) => mesh(new THREE.BoxGeometry(w, h, d), c, x, y, z, p);
        { const g = grp(TB.x, TB.z); mesh(new THREE.CylinderGeometry(1, 1, .12, 24), 0xf4f2ee, 0, 1, 0, g).scale.set(3.4, 1, 2.1); mesh(new THREE.CylinderGeometry(1, 1, .3, 24), 0xff9ac0, 0, .88, 0, g).scale.set(3.45, 1, 2.15);
          for (const [x, z] of [[-2, -1], [2, -1], [-2, 1], [2, 1]]) mesh(new THREE.CylinderGeometry(.08, .08, 1, 6), 0x8a6a4a, x, .5, z, g);
          // bánh kem 3 tầng, nến
          mesh(new THREE.CylinderGeometry(.7, .7, .45, 16), 0xf6e0c0, 0, 1.3, 0, g); mesh(new THREE.CylinderGeometry(.5, .5, .4, 16), 0xff8ab0, 0, 1.72, 0, g); mesh(new THREE.CylinderGeometry(.32, .32, .35, 16), 0xf6e0c0, 0, 2.1, 0, g);
          for (let i = 0; i < 5; i++) { const a = i / 5 * 6.28; mesh(new THREE.CylinderGeometry(.03, .03, .28, 5), [0xff5a5a, 0x4aa0ff, 0xffd23f, 0x5fd06a, 0xb87ae0][i], Math.cos(a) * .2, 2.42, Math.sin(a) * .2, g); mesh(G.S(.05, 6, 4), 0xffc040, Math.cos(a) * .2, 2.6, Math.sin(a) * .2, g, { emissive: 0xff9a20, emissiveIntensity: 1 }); }
          for (let i = 0; i < 8; i++) { const a = i / 8 * 6.28; mesh(new THREE.CylinderGeometry(.3, .3, .06, 10), 0xffffff, Math.cos(a) * 2.6, 1.08, Math.sin(a) * 1.5, g); } }
        // cổng hoa và dây cờ màu
        { const g = grp(TB.x + 10, TB.z + 1, 0); for (const s of [-1, 1]) mesh(new THREE.CylinderGeometry(.15, .15, 3.6, 6), 0xf4f2ee, s * 2.2, 1.8, 0, g);
          const ar = mesh(new THREE.TorusGeometry(2.2, .25, 8, 20, Math.PI), 0x5fae4a, 0, 3.6, 0, g);
          for (let i = 0; i < 9; i++) { const a = i / 8 * Math.PI; mesh(G.S(.28, 8, 6), [0xff5a8a, 0xffd23f, 0xffffff][i % 3], Math.cos(a) * 2.2, 3.6 + Math.sin(a) * 2.2, .2, g); } }
        { /* dây cờ: 12 cột quanh bàn tiệc, dây nối đỉnh cột, mỗi đoạn treo 2 lá cờ tam giác */
          const N = 12, pt = i => { const a = i / N * 6.28; return { x: TB.x + Math.cos(a) * 7.5, z: TB.z + Math.sin(a) * 5.8 }; }, H = 2.9, g = grp(0, 0); g.position.y = 0;
          for (let i = 0; i < N; i++) { const p0 = pt(i), p1 = pt(i + 1), y0 = hAt(p0.x, p0.z), y1 = hAt(p1.x, p1.z);
            mesh(new THREE.CylinderGeometry(.06, .06, H + .1, 5), 0xd8d4cc, p0.x, y0 + H / 2, p0.z, g);
            const dx = p1.x - p0.x, dz = p1.z - p0.z, L = Math.hypot(dx, dz), r = mesh(new THREE.CylinderGeometry(.025, .025, L, 4), 0xf4f2ee, (p0.x + p1.x) / 2, (y0 + y1) / 2 + H - .1, (p0.z + p1.z) / 2, g);
            r.rotation.set(0, -Math.atan2(dz, dx), Math.PI / 2);
            for (const k of [1 / 3, 2 / 3]) { const fl = mesh(new THREE.ConeGeometry(.28, .5, 3), [0xff5a5a, 0x4aa0ff, 0xffd23f, 0x5fd06a, 0xff8ab0][(i * 2 + (k > .5 ? 1 : 0)) % 5], p0.x + dx * k, y0 + (y1 - y0) * k + H - .42, p0.z + dz * k, g);
              fl.rotation.set(Math.PI, Math.atan2(dx, dz), 0); } } }
        // bàn quà: khăn đỏ, hộp quà
        { const g = grp(GIFT.x, GIFT.z, -.3); bx(3, .1, 1.4, 0xd8483a, 0, 1, 0, g); for (const x of [-1.3, 1.3]) for (const z of [-.6, .6]) bx(.1, 1, .1, 0x8a6a4a, x, .5, z, g);
          for (let i = 0; i < 4; i++) { const c = [0x4a86d8, 0xf0c83a, 0x9a62c8, 0x5fae4a][i]; bx(.55, .45, .55, c, -1.05 + i * .7, 1.28, 0, g); bx(.58, .08, .12, 0xffffff, -1.05 + i * .7, 1.3, 0, g); bx(.12, .47, .58, 0xffffff, -1.05 + i * .7, 1.28, 0, g); } }
      },
      build() { /* Bà ngồi ở bàn tiệc; 8 người nhà rải khắp đảo; hộp quà bay theo người mang; cột sáng (động) */
        const { scene, hAt, rnd, THREE, mesh, WR0, WR } = G;
        gma = dino({ n: 'grandma', c: 0xc8a0d8 }, 1.25); { const s = seat(-.5); gma.g.position.set(TB.x - 4.6, hAt(TB.x - 4.6, TB.z), TB.z); gma.g.rotation.y = Math.PI / 2; scene.add(gma.g); }
        FAM.forEach((f, i) => {
          const near = NEAR.has(i), lo = near ? 24 : WR0 + 10, hi = Math.max(lo + 4, near ? WR0 - 12 : WR - 18), a0 = ORD.indexOf(i) * 2.4;
          let x = 0, z = 0; for (let t = 0; t < 60; t++) { const a = a0 + (rnd() - .5) * (.6 + t * .05), d = lo + rnd() * (hi - lo); x = Math.cos(a) * d; z = Math.sin(a) * d;
            if (Math.hypot(x - TB.x, z - TB.z) > 16 && hAt(x, z) > G.WATER_Y + .4 && Math.hypot(x - G.LAKE.x, z - G.LAKE.z) > G.LAKE.shore + 3 && !G.nearLmk(x, z, 7) && !G.solids.some(o => Math.hypot(o.x - x, o.z - z) < o.r + 3)) break; }
          const o = dino(f); o.g.position.set(x, hAt(x, z), z); o.g.rotation.y = rnd() * 6.28; scene.add(o.g);
          A.push({ f, ...o, x, z, dir: dirOf(x, z), ph: rnd() * 6, at: 0 }); if (G.DYNC) G.DYNC.push(o.g);
        });
        gift = new THREE.Group(); mesh(new THREE.BoxGeometry(.8, .7, .8), 0xff5a8a, 0, 0, 0, gift); mesh(new THREE.BoxGeometry(.84, .14, .2), 0xffd23f, 0, 0, 0, gift); mesh(new THREE.BoxGeometry(.2, .74, .84), 0xffd23f, 0, 0, 0, gift);
        gift.visible = false; scene.add(gift);
        beam = new THREE.Mesh(new THREE.CylinderGeometry(.7, 1.2, 46, 10, 1, true), new THREE.MeshBasicMaterial({ color: 0xff9ad0, transparent: true, opacity: .3, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
        beam.visible = false; scene.add(beam);
      },
      tick(dt) {
        const { hAt, shells, P } = G; tt += dt; const t = tgt();
        A.forEach((a, i) => {
          const j = ORD.indexOf(i), there = j < shells, g = a.g.position;
          if (there) { const s = seat(j); g.x += (s.x - g.x) * Math.min(1, dt * 3); g.z += (s.z - g.z) * Math.min(1, dt * 3); g.y = hAt(g.x, g.z); a.g.rotation.y = s.ry; a.b.position.y = Math.abs(Math.sin(tt * 4 + a.ph)) * .15; }
          else { a.b.position.y = Math.max(0, Math.sin(tt * 1.5 + a.ph)) * .06; a.b.rotation.y = Math.sin(tt * .4 + a.ph) * .4; }
        });
        if (gma) gma.b.rotation.z = Math.sin(tt * 1.2) * .05;
        if (gift) { gift.visible = K === 1 && t >= 0; if (gift.visible) { const a = A[t], p = P.filter(q => !q.off).sort((u, v) => Math.hypot(u.d.g.position.x - a.x, u.d.g.position.z - a.z) - Math.hypot(v.d.g.position.x - a.x, v.d.g.position.z - a.z))[0];
          if (p) { const q = p.d.g.position; gift.position.set(q.x, q.y + 4.2 + Math.sin(tt * 3) * .1, q.z); gift.rotation.y = tt; } } }
        if (beam) { beam.visible = K === 1 && t >= 0; if (beam.visible) { const a = A[t]; beam.position.set(a.x, hAt(a.x, a.z) + 23, a.z); } }
      },
      mapUpd: panelUpd,
      cand(p, q, k) {
        const { shells, goalN, hAt, dist } = G; if (shells >= goalN()) return; const t = tgt();
        if (Math.hypot(q.x - GIFT.x, q.z - GIFT.z) < 4.5 * k) return { type: 'gift', pos: { x: GIFT.x, y: hAt(GIFT.x, GIFT.z), z: GIFT.z }, o: t, lbl: 'Chọn quà' };
        for (let i = 0; i < A.length; i++) { const a = A[i]; if (ORD.indexOf(i) < shells) continue; if (dist(q, a.g.position) < 4 * k) return { type: 'give', pos: a.g.position, o: i, lbl: 'Tặng quà' }; }
      },
      act(p, c) {
        const { toast, ask, world } = G, t = tgt();
        if (c.type === 'gift') {
          if (K === 1) { toast('Đã chọn quà rồi! Mang ' + FAM[t].g + ' tới cho ' + who(FAM[t]) + ' nhé.', p.i); return true; }
          ask(p, qGift(p, t), ok => { if (!ok) { toast('Chưa đúng món. Nghe lại lời nhắn nhé!', p.i); return; } world('pick', G.shells, p.i); });
        } else if (c.type === 'give') {
          if (K !== 1) { toast('Tới bàn quà chọn quà trước đã!', p.i); return true; }
          if (c.o !== t) { G.SFX.bad(); toast('Đây là ' + who(FAM[c.o]) + '. Quà này dành cho ' + who(FAM[t]) + ' ở phía ' + A[t].dir + '!', p.i); return true; }
          ask(p, qGive(p, t), ok => { if (!ok) { toast('Thử lại nhé!', p.i); return; } world('give', G.shells, p.i); });
        } else return false;
        return true;
      },
      world(k, i, p) {
        if (k !== 'pick' && k !== 'give') return undefined;
        const { toast, goalN, floatText, FX, SFX, say, castleUpd, has } = G, t = tgt();
        if (i !== G.shells || t < 0) return true; const f = FAM[t], a = A[t];
        if (k === 'pick') { if (K !== 0) return true; K = 1; SFX.pop(); toast(p.name + ' chọn đúng ' + f.g + ' ' + f.w + '. Mang tới cho ' + who(f) + ' (phía ' + a.dir + ')!'); }
        else {
          if (K !== 1) return true; K = 0; G.shells++; const n = 20 + (has(p, 'bow') ? 5 : 0); p.stars += n; floatText(p.d.g.position, '+' + n + ' sao', '#ffd23f', p.i);
          FX.sparkle(a.g.position.x, a.g.position.y + 2, a.g.position.z); SFX.good(); say('Thank you! See you at the party!'); castleUpd();
          toast(whoC(f) + ' về dự tiệc! ' + Math.min(G.shells, goalN()) + '/' + goalN());
          if (G.shells >= goalN()) setTimeout(() => say('Happy birthday, Grandma!'), 1800);
        }
        panelUpd(true); return true;
      },
      dbg: () => ({ t: tgt(), K, GIFT, A: A.map(a => ({ n: a.f.n, g: a.f.g, w: a.f.w, x: a.g.position.x, z: a.g.position.z, dir: a.dir })) }),
      snap() { return { k: K }; },
      apply(cx) { if (cx && typeof cx.k === 'number') { K = cx.k; panelUpd(true); } },
      guide() {
        const t = tgt(); if (t < 0) return [];
        if (K === 1) { const a = A[t]; return [{ x: a.x, z: a.z }]; }
        return [{ x: GIFT.x, z: GIFT.z }];
      },
    };
  });
})();
