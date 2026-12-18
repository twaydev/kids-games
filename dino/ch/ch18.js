/* Chương 18: Sa mạc Nắng. Cả đảo hóa sa mạc, các mạch nước đã bị cát lấp. Thẻ đọc lời chỉ đường (hướng north/south/
   east/west và dấu hiệu: tảng đá, xương rồng, lều cũ, lạc đà, cây cọ, kim tự tháp, giếng cổ, con thuyền nằm trên cát).
   Bé tìm đúng dấu hiệu, "Đào tìm nước", trả lời đúng thì mạch nước phun lên thành ốc đảo nhỏ (+20 sao). Đào nhầm chỗ
   chỉ có cát và tốn nước. Trời nóng: bình nước của bé vơi dần khi đi xa ốc đảo; hết nước thì chạy chậm, về ốc đảo giữa
   đảo hoặc ốc đảo đã tìm thấy để uống. Thứ tự cố định (ORD), số ốc đảo đã tìm là `shells` chung. Không có khóa riêng. */
(function () {
  /* 8 dấu hiệu: từ, hình, góc (độ) và bán kính cố định (4 ở giữa đảo, 4 ở vành đất mới), lời chỉ đường theo cấp, câu Movers/Flyers */
  const SITE = [
    { w: 'rock', e: '🪨', a: 30, r: 45, s: 'Find the big rock in the {d}.', m: 'Look for a big grey rock in the {d}. The water is next to it.', f: 'Walk to the {d}. The water is hidden next to a rock which is bigger than a car.',
      mq: ['The water is ___ the rock.', 'next to', 'next', 'near of', 'beside of'], fq: ['The rock is ___ than a car.', 'bigger', 'more big', 'biggest', 'big'] },
    { w: 'cactus', e: '🌵', a: 140, r: 58, s: 'Find the tall cactus in the {d}.', m: 'Look for a tall green cactus in the {d}. Be careful, it is sharp!', f: 'Walk to the {d}. The water is under the tallest cactus on the island.',
      mq: ['The cactus is green and ___.', 'sharp', 'soft', 'sharply', 'sharpest'], fq: ['It is the ___ cactus on the island.', 'tallest', 'taller', 'most tall', 'tall'] },
    { w: 'tent', e: '⛺', a: 235, r: 48, s: 'Find the old tent in the {d}.', m: 'Look for an old orange tent in the {d}. Nobody lives there now.', f: 'Walk to the {d}. Somebody left an old tent there many years ago.',
      mq: ['Nobody ___ in the tent now.', 'lives', 'live', 'living', 'is live'], fq: ['Somebody ___ the tent there many years ago.', 'left', 'leaved', 'leaves', 'has leave'] },
    { w: 'camel', e: '🐫', a: 320, r: 58, s: 'Find the camel in the {d}.', m: 'Look for a camel in the {d}. It is sleeping in the sun.', f: 'Walk to the {d}. A camel, which can walk for days without water, is resting there.',
      mq: ['The camel is ___ in the sun.', 'sleeping', 'sleep', 'sleeps', 'slept'], fq: ['A camel can walk for days ___ water.', 'without', 'with', 'no', 'not'] },
    { w: 'palm tree', e: '🌴', a: 80, r: 120, s: 'Find the palm tree in the {d}.', m: 'Look for a palm tree with coconuts in the {d}.', f: 'Walk to the {d}. The water is under a palm tree that has got three coconuts.',
      mq: ['The palm tree has got three ___.', 'coconuts', 'coconut', 'coconutes', 'a coconut'], fq: ['The water is under a palm tree ___ has got three coconuts.', 'that', 'who', 'where', 'what'] },
    { w: 'pyramid', e: '🔺', a: 190, r: 135, s: 'Find the pyramid in the {d}.', m: 'Look for a small yellow pyramid in the {d}. It is very old.', f: 'Walk to the {d}. People built a small pyramid there a long time ago.',
      mq: ['The pyramid is very ___.', 'old', 'oldest', 'older', 'olds'], fq: ['The pyramid ___ a long time ago.', 'was built', 'built', 'was build', 'is building'] },
    { w: 'well', e: '🪣', a: 290, r: 125, s: 'Find the old well in the {d}.', m: 'Look for an old well in the {d}. There is a bucket next to it.', f: 'Walk to the {d}. The water is in an old well which has got a bucket.',
      mq: ['There ___ a bucket next to the well.', 'is', 'are', 'be', 'am'], fq: ['The well ___ dry for many years.', 'has been', 'have been', 'is been', 'was being'] },
    { w: 'boat', e: '⛵', a: 20, r: 150, s: 'Find the old boat in the {d}.', m: 'Look for an old boat in the {d}. It is in the sand, not in the sea!', f: 'Walk to the {d}. There is a boat there, although there is no sea nearby.',
      mq: ['The boat is in the ___, not in the sea.', 'sand', 'sandy', 'sands', 'a sand'], fq: ['There is a boat there, ___ there is no sea.', 'although', 'because', 'so', 'unless'] },
  ];
  SITE.forEach(s => { const a = s.a * Math.PI / 180; s.x = Math.cos(a) * s.r; s.z = Math.sin(a) * s.r; });
  const ORD = [1, 3, 0, 2, 5, 7, 4, 6];
  const W0 = { x: 16, z: 16 };                                      // ốc đảo giữa đảo (uống nước)
  const DIRS = ['north', 'east', 'south', 'west'];
  const dirOf = (x, z) => DIRS[((Math.round(Math.atan2(x, -z) / (Math.PI / 2)) % 4) + 4) % 4];
  SITE.forEach(s => { s.d = dirOf(s.x, s.z); });
  const fill = (t, s) => t.replace('{d}', s.d);
  const T = globalThis.DINO_TTS = globalThis.DINO_TTS || [];
  SITE.forEach(s => { T.push(fill(s.s, s), fill(s.m, s), fill(s.f, s), "It's a " + s.w + '.', s.mq[0].replace('___', s.mq[1]), s.fq[0].replace('___', s.fq[1])); });
  T.push('Water! We found water!', "I'm thirsty!");

  DinoCh(18, G => {
    const $ = s => document.querySelector(s);
    const WT = {};                                                  // bình nước theo người chơi (0..100)
    let tt = 0, warned = {}, pools = [], wlv = -1;
    const tgt = () => G.shells < SITE.length ? ORD[G.shells] : -1;
    const lvOf = p => p.lv || G.LK;
    const me = () => { const { NET, P } = G; return NET.role ? P[NET.me] : P.find(p => !p.off); };
    const mine = p => !G.NET.role || p.i === G.NET.me;
    const wet = p => { const q = p.d.g.position; if (Math.hypot(q.x - W0.x, q.z - W0.z) < 7) return 1;
      for (let j = 0; j < G.shells && j < SITE.length; j++) { const s = SITE[ORD[j]]; if (Math.hypot(q.x - s.x, q.z - s.z) < 6) return 1; } return 0; };
    const wOf = p => (WT[p.i] == null ? 100 : WT[p.i]);

    function qDig(p, i) {
      const s = SITE[i], lv = lvOf(p);
      if (lv === 'starters') { const o = G.shuffle(SITE.filter(x => x !== s).map(x => x.w)).slice(0, 3);
        return { id: 'des-s-' + i, label: "It's a " + s.w + '.', tag: 'Đào tìm nước', passage: s.e, q: "It's a ___.", opts: G.shuffle([s.w, ...o]), ans: s.w, say: "It's a " + s.w + '.', time: 28 }; }
      const [q, ans, ...w] = lv === 'movers' ? s.mq : s.fq;
      return { id: 'des-' + lv[0] + '-' + i, label: q.replace('___', ans), tag: 'Đào tìm nước', passage: s.e, q, opts: G.shuffle([ans, ...w]), ans, say: q.replace('___', ans), time: lv === 'flyers' ? 34 : 30 };
    }

    /* dấu hiệu tĩnh (gộp mesh) */
    function sign(s, g) {
      const { THREE, mesh, S } = G, bx = (a, b, c, col, x, y, z) => mesh(new THREE.BoxGeometry(a, b, c), col, x, y, z, g);
      const cy = (rt, rb, h, col, x, y, z, n) => mesh(new THREE.CylinderGeometry(rt, rb, h, n || 10), col, x, y, z, g);
      if (s.w === 'rock') { mesh(new THREE.DodecahedronGeometry(2.6, 0), 0x9a8a7a, 0, 1.6, 0, g).scale.set(1.3, .9, 1.1); mesh(new THREE.DodecahedronGeometry(1.2, 0), 0x8a7a6a, 2.4, .7, 1, g); }
      else if (s.w === 'cactus') { cy(.5, .55, 5.5, 0x4a9a4a, 0, 2.75, 0); for (const k of [-1, 1]) { cy(.32, .32, 1.6, 0x4a9a4a, k * 1.05, 2.6 + k * .4, 0); const h = cy(.3, .3, 1, 0x4a9a4a, k * .55, 2 + k * .4, 0); h.rotation.z = Math.PI / 2; }
        mesh(S(.5, 10, 6), 0x4a9a4a, 0, 5.5, 0, g); mesh(S(.25, 8, 6), 0xff6a9a, 0, 5.95, 0, g); }
      else if (s.w === 'tent') { const t = mesh(new THREE.ConeGeometry(2.4, 2.8, 4), 0xe8823a, 0, 1.4, 0, g); t.rotation.y = Math.PI / 4; bx(.9, 1.4, .1, 0x5a3a2a, 0, .7, 1.66); cy(.05, .05, 3.4, 0x6a4a2a, 0, 1.7, 0, 5); }
      else if (s.w === 'camel') { const c = 0xc8a060; mesh(S(1, 12, 8), c, 0, 1.3, 0, g).scale.set(1.5, .75, .85); mesh(S(.55, 10, 8), c, -.3, 2, 0, g); mesh(S(.55, 10, 8), c, .5, 2, 0, g);
        const n = cy(.22, .3, 1.2, c, 1.7, 1.7, 0, 8); n.rotation.z = -.6; mesh(S(.35, 10, 8), c, 2.1, 2.3, 0, g).scale.set(1.4, .8, .8);
        for (const [x, z] of [[-.9, -.5], [-.9, .5], [.9, -.5], [.9, .5]]) { const l = cy(.14, .14, 1, c, x, .35, z, 6); l.rotation.z = Math.PI / 2; } }
      else if (s.w === 'palm tree') { for (let k = 0; k < 6; k++) cy(.32 - k * .02, .34 - k * .02, 1, 0x9a7048, Math.sin(k * .3) * .3, .5 + k, 0, 8);
        for (let k = 0; k < 6; k++) { const a = k / 6 * 6.28, l = mesh(new THREE.ConeGeometry(.5, 3, 4), 0x4aa04a, Math.cos(a) * 1.4 + .5, 6, Math.sin(a) * 1.4, g); l.rotation.set(Math.sin(a) * 1.2, 0, -Math.cos(a) * 1.2); l.scale.set(1, 1, .3); }
        for (let k = 0; k < 3; k++) mesh(S(.25, 8, 6), 0x6a4a2a, .5 + Math.cos(k * 2.1) * .35, 5.7, Math.sin(k * 2.1) * .35, g); }
      else if (s.w === 'pyramid') { const p = mesh(new THREE.ConeGeometry(4.2, 4.6, 4), 0xe0c070, 0, 2.3, 0, g); p.rotation.y = Math.PI / 4; bx(1, 1.3, .3, 0x6a5030, 0, .65, 2.9); }
      else if (s.w === 'well') { cy(1.3, 1.4, 1.1, 0xb8a080, 0, .55, 0, 14); cy(1, 1, .05, 0x2a3a4a, 0, 1.1, 0, 14); for (const x of [-1.1, 1.1]) bx(.18, 2.4, .18, 0x6a4a2a, x, 1.2, 0);
        bx(2.6, .16, .16, 0x6a4a2a, 0, 2.4, 0); { const r = mesh(new THREE.ConeGeometry(1.8, .9, 4), 0xa05a3a, 0, 2.9, 0, g); r.rotation.y = Math.PI / 4; } cy(.3, .22, .45, 0x7a8a9a, 1.7, .25, .6, 10); }
      else if (s.w === 'boat') { bx(4.6, .9, 1.8, 0x8a5a3a, 0, .5, 0); bx(4.8, .2, 2, 0xa06a42, 0, 1, 0); cy(.08, .08, 4, 0x6a4a2a, 0, 3, 0, 6); const sl = mesh(new THREE.ConeGeometry(1.2, 2.8, 3), 0xf4ece0, .7, 3, 0, g); sl.scale.set(1, 1, .1); }
    }

    const panelUpd = force => {
      const { started, NET, P, shells, goalN, SFX, say } = G, box = $('#tmap'); if (!started) { box.hidden = true; return; }
      const t = tgt(); box.hidden = shells >= goalN();
      $('#tmT').textContent = 'Sa mạc Nắng'; $('#tmN').textContent = Math.min(shells, goalN()) + '/' + goalN() + ' ốc đảo';
      const ps = NET.role ? [P[NET.me]] : P.filter(p => !p.off), L = $('#tmL'), m = me(), lvW = m ? Math.ceil(wOf(m) / 20) : 5;
      const sig = shells + ':' + lvW + ':' + ps.map(lvOf).join('|');
      if (sig === box.dataset.sig && !force) return; box.dataset.sig = sig; L.innerHTML = ''; if (t < 0) return;
      const s = SITE[t], seen = new Set();
      const row = (tx0, en) => { const r = document.createElement('p'), tx = document.createElement('span'); tx.textContent = tx0; r.append(tx);
        if (en) { const b = document.createElement('button'); b.textContent = 'Nghe'; b.onclick = () => { SFX.init(); say(en); }; r.append(b); } L.appendChild(r); };
      ps.forEach(p => { const lv = lvOf(p); if (seen.has(lv)) return; seen.add(lv); const x = fill(s[lv[0]], s); row(x, x); });
      row('Bình nước: ' + ('💧'.repeat(lvW) || '—') + (lvW === 0 ? ' Hết nước! Về ốc đảo uống nước.' : lvW <= 1 ? ' Sắp hết nước!' : ''));
    };

    return {
      intro: 'Đảo hóa sa mạc rồi! Nghe lời chỉ đường, tìm đúng dấu hiệu để đào mạch nước. Nhớ về ốc đảo uống nước khi bình nước vơi.',
      lmk: { oasis: { x: W0.x, z: W0.z, n: 'oasis', h: 5 } },
      slots: (() => { const o = {}; SITE.forEach((s, i) => { for (const [dx, dz] of [[0, 0], [4, 0], [-4, 0], [0, 4], [0, -4]]) o['d' + i + '_' + dx + '_' + dz] = [s.x + dx, s.z + dz, 5]; }); return o; })(),
      // cảnh chung: sa mạc vàng cát, cây thưa (nhiều cọ), ít cỏ, ít hoa, nắng chói vàng, núi xa màu cát
      tone: [.95, .95, .95, .2, .95, .75, .95, .1],
      tuft: 0xb8a860,
      flowers: 120,
      crit: ['mouse', 'beetle', 'rabbit', 'beetle', 'mouse'],
      ground: 0xe0b872,
      tint: [0xe4bf7c, .84, .1],
      smooth: 1,
      mt: 0xd8b070,
      rock: 0xc89a60,
      grassK: .1,
      palm: .7,
      trees: [40, 8],
      glare: 0xffe0a0,
      env() { /* hơi nóng vàng nhạt, trời xanh nhạt */
        const { scene, sky } = G; scene.fog.color.set(0xf2dcb0); scene.fog.near = 70; scene.fog.far = 220;
        sky.material.uniforms.mid.value.set(0xbfe0f0); sky.material.uniforms.bot.value.set(0xf4e2b8); sky.material.uniforms.top.value.set(0x5a9ad6);
      },
      landmarks() { /* 8 dấu hiệu, ốc đảo giữa đảo, đụn cát rải khắp đảo: tĩnh, gộp mesh */
        const { THREE, mesh, scene, hAt, rnd, WR, WR0 } = G;
        const grp = (x, z, ry) => { const g = new THREE.Group(); g.position.set(x, hAt(x, z), z); g.rotation.y = ry || 0; scene.add(g); return g; };
        SITE.forEach((s, i) => sign(s, grp(s.x, s.z, (i * 1.3) % 6.28)));
        { const g = grp(W0.x, W0.z); const pl = mesh(new THREE.CylinderGeometry(3.2, 3.4, .12, 20), 0x4aa8d8, 0, .06, 0, g, { roughness: .2 }); pl.scale.set(1, 1, .8);
          mesh(new THREE.CylinderGeometry(3.7, 3.9, .08, 20), 0x7ab85a, 0, .02, 0, g).scale.set(1, 1, .8);
          for (const [x, z, h] of [[-3.4, -1, 5], [3.2, .8, 6], [.5, -3.2, 4.5]]) { for (let k = 0; k < 5; k++) mesh(new THREE.CylinderGeometry(.22, .25, h / 5, 7), 0x9a7048, x + Math.sin(k * .3) * .2, h / 10 + k * h / 5, z, g);
            for (let k = 0; k < 5; k++) { const a = k / 5 * 6.28, l = mesh(new THREE.ConeGeometry(.4, 2.4, 4), 0x4aa04a, x + Math.cos(a) * 1.1, h + .2, z + Math.sin(a) * 1.1, g); l.rotation.set(Math.sin(a) * 1.2, 0, -Math.cos(a) * 1.2); l.scale.set(1, 1, .3); } } }
        // đụn cát thấp: 14 ở giữa, phần thêm ở vành mới (giữ dòng rnd)
        for (let n = 0; n < 14 * Math.min(3, G.AK); n++) { const far = n >= 14, a = rnd() * 6.28, d = far ? WR0 + rnd() * (WR - WR0 - 14) : 22 + rnd() * (WR0 - 30), x = Math.cos(a) * d, z = Math.sin(a) * d;
          if (Math.hypot(x - G.LAKE.x, z - G.LAKE.z) < G.LAKE.shore + 4 || G.nearLmk(x, z, 8) || G.nearNest(x, z, 8) || hAt(x, z) < G.WATER_Y + .5) continue;
          const g = grp(x, z, a); mesh(G.S(1, 12, 6), 0xe2c27e, 0, -.3, 0, g).scale.set(4 + rnd() * 3, 1.2 + rnd() * .8, 2.5 + rnd() * 2); }
      },
      build() { /* mạch nước ở từng dấu hiệu, hiện khi tìm thấy (động) */
        const { THREE, mesh, scene, hAt } = G;
        SITE.forEach((s, i) => { const g = new THREE.Group(), a = (i * 1.3) % 6.28, x = s.x + Math.cos(a) * 3.6, z = s.z - Math.sin(a) * 3.6;
          g.position.set(x, hAt(x, z), z); mesh(new THREE.CylinderGeometry(1.8, 2, .1, 16), 0x4aa8d8, 0, .08, 0, g, { roughness: .2 });
          const jet = mesh(new THREE.CylinderGeometry(.12, .35, 2, 8, 1, true), 0xbfe8ff, 0, 1, 0, g, { transparent: true, opacity: .7 }); g.userData.jet = jet;
          g.visible = false; scene.add(g); pools.push(g); if (G.DYNC) G.DYNC.push(g); });
      },
      tick(dt) {
        const { shells, P, toast, has, started, paused } = G; tt += dt;
        pools.forEach((g, i) => { const j = ORD.indexOf(i); g.visible = j < shells; if (g.visible) g.userData.jet.scale.y = 1 + Math.sin(tt * 6 + i) * .2; });
        if (!started || paused) return;
        P.filter(p => !p.off && mine(p)).forEach(p => {
          let w = wOf(p); const near = wet(p);
          if (near) w = Math.min(100, w + dt * 50);
          else if (shells < G.goalN()) w = Math.max(0, w - dt * (100 / 75) * (has(p, 'canteen') ? .6 : 1));
          WT[p.i] = w;
          if (w <= 0 && !warned[p.i]) { warned[p.i] = 1; G.SFX.bad(); G.say("I'm thirsty!"); toast(p.name + ' hết nước rồi! Về ốc đảo uống nước nhé.', p.i); }
          if (w > 30) warned[p.i] = 0;
        });
        const m = me(), lv = m ? Math.ceil(wOf(m) / 20) : 5; if (lv !== wlv) { wlv = lv; panelUpd(); }
      },
      spd(p) { return wOf(p) <= 0 ? .55 : 1; },
      mapUpd: panelUpd,
      cand(p, q, k) {
        const { shells, goalN } = G; if (shells >= goalN()) return;
        for (let i = 0; i < SITE.length; i++) { const s = SITE[i]; if (ORD.indexOf(i) < shells) continue;
          if (Math.hypot(q.x - s.x, q.z - s.z) < 6.5 * k) return { type: 'dig', pos: { x: s.x, y: G.hAt(s.x, s.z), z: s.z }, o: i, lbl: 'Đào tìm nước' }; }
      },
      act(p, c) {
        if (c.type !== 'dig') return false;
        const { toast, ask, world } = G, t = tgt();
        if (c.o !== t) { G.SFX.bad(); G.cheer(p, false); WT[p.i] = Math.max(0, wOf(p) - 10); toast('Chỉ có cát thôi! Đây là ' + SITE[c.o].e + ' ' + SITE[c.o].w + '. Nghe lại lời chỉ đường nhé.', p.i); return true; }
        ask(p, qDig(p, t), ok => { if (!ok) { toast('Thử lại nhé!', p.i); return; } world('dig', G.shells, p.i); });
        return true;
      },
      world(k, i, p) {
        if (k !== 'dig') return undefined;
        const { toast, goalN, floatText, FX, SFX, say, castleUpd, has } = G, t = tgt();
        if (i !== G.shells || t < 0) return true; const s = SITE[t];
        G.shells++; const n = 20 + (has(p, 'canteen') ? 5 : 0); p.stars += n; floatText(p.d.g.position, '+' + n + ' sao', '#ffd23f', p.i); WT[p.i] = 100;
        FX.sparkle(s.x, G.hAt(s.x, s.z) + 1.5, s.z); FX.splash ? FX.splash(s.x, G.hAt(s.x, s.z), s.z) : 0; SFX.splash(); SFX.good(); say('Water! We found water!'); castleUpd();
        toast('Tìm thấy mạch nước ở ' + s.e + ' ' + s.w + '! ' + Math.min(G.shells, goalN()) + '/' + goalN());
        panelUpd(true); return true;
      },
      dbg: () => ({ t: tgt(), W0, WT: { ...WT }, S: SITE.map(s => ({ w: s.w, x: s.x, z: s.z, d: s.d, h: G.hAt(s.x, s.z) })), WY: G.WATER_Y, LAKE: G.LAKE }),
      guide() { const t = tgt(); if (t < 0) return []; const s = SITE[t]; return [{ x: s.x, z: s.z }]; },
    };
  });
})();
