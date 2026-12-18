/* Chương 19: Rừng Đêm Kể chuyện. Trời tối, trăng sao và đom đóm. Bác Cú ngồi bên đống lửa trại, quyển truyện "The Lost
   Star" bị gió thổi bay 8 trang khắp khu rừng (5 trang ở giữa đảo, 3 trang ở vành đất mới). Mỗi trang treo cạnh một
   lồng đèn; đàn đom đóm và cột sáng mờ chỉ chỗ trang cần tìm. Tới nơi "Đọc trang truyện", nghe/đọc trang đó và trả lời
   câu hỏi đọc hiểu (+20 sao); trang bay về quyển truyện, bác Cú đọc lại. Thứ tự cố định theo số trang, số trang đã tìm
   là `shells` chung. Đủ mục tiêu mà còn trang thì bác Cú kể nốt phần cuối. Không có khóa riêng. */
(function () {
  /* 8 trang: lời truyện (chung mọi cấp), câu hỏi Starters / Movers / Flyers [câu, đáp án, nhiễu x3] */
  const PG = [
    { t: 'One night, a little star fell out of the sky. It landed in the dark forest and started to cry.',
      s: ['What fell out of the sky?', 'a star', 'a moon', 'a bird', 'a ball'], m: ['Where did the star land?', 'in the forest', 'in the sea', 'on a house', 'in a cave'],
      f: ['What did the star do after it landed?', 'It started to cry.', 'It started to sing.', 'It went to sleep.', 'It flew home.'] },
    { t: "A little green dinosaur heard the star crying. 'Don't be sad,' he said. 'I will help you.'",
      s: ['What colour is the dinosaur?', 'green', 'red', 'blue', 'yellow'], m: ['What did the dinosaur hear?', 'the star crying', 'a bird singing', 'the wind', 'a dog barking'],
      f: ['What did the dinosaur promise?', 'to help the star', 'to find some food', 'to go to sleep', 'to call his mum'] },
    { t: "They walked to the river. A wise old frog sat on a rock. 'Climb the tallest tree,' said the frog.",
      s: ['Who sat on the rock?', 'a frog', 'a fish', 'a cat', 'a duck'], m: ['Where did they walk to?', 'the river', 'the beach', 'the school', 'the farm'],
      f: ['What did the frog tell them to do?', 'Climb the tallest tree.', 'Swim across the river.', 'Go back home.', 'Wait until morning.'] },
    { t: 'The dinosaur could not climb the tree because he was too heavy. A squirrel laughed and climbed it quickly.',
      s: ['Who climbed the tree?', 'a squirrel', 'a dinosaur', 'a frog', 'a bear'], m: ["Why couldn't the dinosaur climb the tree?", 'He was too heavy.', 'He was too small.', 'He was tired.', 'He was scared.'],
      f: ['How did the squirrel climb the tree?', 'quickly', 'slowly', 'badly', 'carefully'] },
    { t: "From the top of the tree, the squirrel saw a hill. 'The sky is closest on that hill!' she shouted.",
      s: ['What did the squirrel see?', 'a hill', 'a lake', 'a car', 'a house'], m: ['Where is the sky closest?', 'on the hill', 'in the river', 'under the tree', 'in the cave'],
      f: ['How did the squirrel say the words?', 'She shouted them.', 'She whispered them.', 'She sang them.', 'She wrote them.'] },
    { t: "They climbed the hill together. The wind was cold, but the star was warm and bright in the dinosaur's hands.",
      s: ['Was the wind cold?', 'Yes, it was.', "No, it wasn't.", 'Yes, it is.', "No, it isn't."], m: ['What was warm and bright?', 'the star', 'the wind', 'the hill', 'the squirrel'],
      f: ['Where was the star while they climbed?', "in the dinosaur's hands", "in the squirrel's bag", "on the frog's head", 'in the sky'] },
    { t: "At the top, an owl was waiting. 'Throw the star up high,' said the owl, 'and make a wish.'",
      s: ['Who was waiting at the top?', 'an owl', 'a frog', 'a fish', 'a horse'], m: ['What did the owl tell them to do?', 'throw the star up high', 'eat the star', 'hide the star', 'sell the star'],
      f: ['What else did the owl tell them to do?', 'make a wish', 'go to bed', 'climb down', 'sing a song'] },
    { t: 'The dinosaur threw the star, and it flew back into the sky. Now every night it shines a little brighter for him.',
      s: ['Where did the star go?', 'into the sky', 'into the sea', 'into a box', 'into the river'], m: ['Who threw the star?', 'the dinosaur', 'the owl', 'the frog', 'the squirrel'],
      f: ['Why does the star shine brighter every night?', 'to thank the dinosaur', 'because it is hot', 'because it is lost', 'to wake the owl'] },
  ];
  const NEAR = 5;                                                   // 5 trang đầu ở giữa đảo, 3 trang cuối ở vành mới
  const T = globalThis.DINO_TTS = globalThis.DINO_TTS || [];
  PG.forEach(p => T.push(p.t, ...['s', 'm', 'f'].map(k => p[k][0]), ...['s', 'm', 'f'].map(k => p[k][1])));
  T.push('The Lost Star. The end.', 'Thank you! Let me read this page.');

  DinoCh(19, G => {
    const $ = s => document.querySelector(s);
    const CF = { x: 14, z: -12 };                                   // lửa trại, bác Cú và quyển truyện
    const A = [];                                                   // trang truyện: {g, lamp, glow, paper, x, z}
    let tt = 0, ft = 0, beacon = null, fire = null, owl = null, told = 0;
    const tgt = () => G.shells < PG.length ? G.shells : -1;
    const lvOf = p => p.lv || G.LK;

    function qPage(p, i) {
      const P = PG[i], lv = lvOf(p), [q, ans, ...w] = P[lv[0]];
      return { id: 'story-' + lv[0] + '-' + i, label: P.t + ' ' + q + ' ' + ans, tag: 'Trang ' + (i + 1), passage: P.t, listen: lv === 'starters' ? P.t : undefined,
        q, opts: G.shuffle([ans, ...w]), ans, say: ans, time: lv === 'starters' ? 40 : 45 };
    }

    const panelUpd = force => {
      const { started, shells, goalN, SFX, say } = G, box = $('#tmap'); if (!started) { box.hidden = true; return; }
      const t = tgt(); box.hidden = shells >= goalN();
      $('#tmT').textContent = 'Rừng Đêm Kể chuyện'; $('#tmN').textContent = Math.min(shells, goalN()) + '/' + goalN() + ' trang truyện';
      const L = $('#tmL'), sig = String(shells);
      if (sig === box.dataset.sig && !force) return; box.dataset.sig = sig; L.innerHTML = ''; if (t < 0) return;
      const row = (s, en) => { const r = document.createElement('p'), tx = document.createElement('span'); tx.textContent = s; r.append(tx);
        if (en) { const b = document.createElement('button'); b.textContent = 'Nghe'; b.onclick = () => { SFX.init(); say(en); }; r.append(b); } L.appendChild(r); };
      row('Tìm trang ' + (t + 1) + ': theo đàn đom đóm tới lồng đèn đang sáng.');
      if (t > 0) row('Trang ' + t + ': ' + PG[t - 1].t, PG[t - 1].t);
    };

    /* bác Cú kể nốt các trang còn lại khi đã đủ mục tiêu */
    function ending() {
      const { say } = G; if (told) return; told = 1;
      const rest = PG.slice(G.shells).map(p => p.t);
      say([...rest, 'The Lost Star. The end.'].join(' '));
    }

    return {
      intro: 'Trời tối rồi! Gió thổi bay các trang truyện của bác Cú. Theo đàn đom đóm tìm từng trang, đọc và trả lời để ghép lại câu chuyện.',
      lmk: { camp: { x: CF.x, z: CF.z, n: 'campfire', h: 5 } },
      slots: (() => { const o = {}; for (let x = -8; x <= 8; x += 4) for (let z = -8; z <= 8; z += 4) o['c' + x + '_' + z] = [CF.x + x, CF.z + z, 4]; return o; })(),
      wx: { moon: 1, stars: 1, ffly: 1 },
      // cảnh chung: rừng thông xanh đậm, cỏ tối, ít hoa, thú nhỏ ban đêm
      tone: [.6, .66, .7, .1, .2, .62, .68, .15],
      tuft: 0x3a6a4a,
      flowers: 300,
      crit: ['mouse', 'frog', 'beetle', 'rabbit', 'frog'],
      atmo() { /* đêm trăng: trời xanh đen, sương xanh, ánh trăng lạnh */
        const { scene, sky, sun, HEMI, sunDisc } = G;
        scene.fog.color.set(0x16203a); scene.fog.near = 26; scene.fog.far = 120; const U = sky.material.uniforms; U.top.value.set(0x060a1e); U.mid.value.set(0x1c2a52); U.bot.value.set(0x16203a);
        sun.color.set(0xa8bcff); sun.intensity = .5; HEMI.color.set(0x8aa0e8); HEMI.intensity = .5; sunDisc.visible = false;
      },
      landmarks() { /* lửa trại (đá, củi), khúc gỗ ngồi, gốc cây có quyển truyện lớn, cột cho bác Cú: tĩnh, gộp mesh */
        const { THREE, mesh, scene, hAt } = G;
        const g = new THREE.Group(); g.position.set(CF.x, hAt(CF.x, CF.z), CF.z); scene.add(g);
        for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28; mesh(new THREE.DodecahedronGeometry(.35, 0), 0x7a7a82, Math.cos(a) * 1.2, .2, Math.sin(a) * 1.2, g); }
        for (let i = 0; i < 4; i++) { const l = mesh(new THREE.CylinderGeometry(.12, .14, 1.3, 7), 0x6a4428, Math.cos(i * 1.57) * .35, .18, Math.sin(i * 1.57) * .35, g); l.rotation.set(Math.PI / 2, -i * 1.57, .35); }
        for (const [a, ry] of [[.6, 0], [2.2, 0], [3.9, 0], [5.3, 0]]) { const l = mesh(new THREE.CylinderGeometry(.4, .4, 2.6, 10), 0x7a5232, Math.cos(a) * 4, .4, Math.sin(a) * 4, g); l.rotation.set(Math.PI / 2, 0, -a + Math.PI / 2); }
        // gốc cây, quyển truyện lớn mở ra
        mesh(new THREE.CylinderGeometry(1.1, 1.3, 1.2, 12), 0x6a4428, -5.5, .6, -2.5, g);
        for (const s of [-1, 1]) { const pg = mesh(new THREE.BoxGeometry(1.1, .08, 1.4), 0xf4ecd8, -5.5 + s * .56, 1.28, -2.5, g); pg.rotation.z = -s * .12; }
        mesh(new THREE.BoxGeometry(2.3, .06, 1.5), 0x8a2a2a, -5.5, 1.22, -2.5, g);
        // cột gỗ cho bác Cú
        mesh(new THREE.CylinderGeometry(.18, .22, 3, 7), 0x6a4428, -3.6, 1.5, -4.2, g); mesh(new THREE.BoxGeometry(1.4, .14, .3), 0x6a4428, -3.6, 3, -4.2, g);
      },
      build() { /* lửa (động), bác Cú, 8 lồng đèn + trang giấy, cột sáng chỉ đường (động) */
        const { scene, hAt, rnd, THREE, mesh, S, WR0, WR, dotTex } = G;
        // lửa: 3 hình nón phát sáng chập chờn + quầng sáng
        fire = new THREE.Group(); fire.position.set(CF.x, hAt(CF.x, CF.z) + .3, CF.z);
        for (const [x, z, r, h, c] of [[0, 0, .5, 1.5, 0xff6a1a], [.28, .15, .32, 1, 0xffa030], [-.25, -.12, .3, 1.1, 0xffa030], [0, .1, .22, .8, 0xffe070]]) mesh(new THREE.ConeGeometry(r, h, 7), c, x, h / 2, z, fire, { emissive: c, emissiveIntensity: 1.3 });
        { const gl = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTex, color: 0xff9a40, transparent: true, opacity: .55, blending: THREE.AdditiveBlending, depthWrite: false })); gl.scale.setScalar(9); gl.position.y = 1; fire.add(gl); }
        scene.add(fire);
        // bác Cú: thân tròn nâu, mắt to, tai nhọn
        owl = new THREE.Group(); owl.position.set(CF.x - 3.6, hAt(CF.x, CF.z) + 3.08, CF.z - 4.2);
        { const b = mesh(S(.5, 12, 10), 0x8a6a4a, 0, .5, 0, owl); b.scale.set(1, 1.2, .9); mesh(S(.36, 10, 8), 0xd8c0a0, 0, .45, .22, owl).scale.set(1, 1.1, .6);
          for (const s of [-1, 1]) { mesh(S(.17, 10, 8), 0xfff4d0, s * .17, .78, .36, owl); mesh(S(.08, 8, 6), 0x161616, s * .17, .78, .5, owl); const e = mesh(new THREE.ConeGeometry(.1, .3, 5), 0x8a6a4a, s * .28, 1.18, 0, owl); e.rotation.z = -s * .3; }
          const bk = mesh(new THREE.ConeGeometry(.06, .16, 5), 0xf0a030, 0, .66, .48, owl); bk.rotation.x = Math.PI / 2 + .3; }
        owl.rotation.y = .5; if (G.V2) G.V2.compactRig(owl, { colors: true }); scene.add(owl);
        // 8 lồng đèn: rải theo góc vàng, 5 trang đầu ở giữa đảo, 3 trang cuối ở vành mới
        PG.forEach((pg, i) => {
          const nr = i < NEAR, lo = nr ? 24 : WR0 + 10, hi = Math.max(lo + 4, nr ? WR0 - 10 : WR - 18), a0 = i * 2.4 + .7;
          let x = 0, z = 0; for (let t = 0; t < 60; t++) { const a = a0 + (rnd() - .5) * (.6 + t * .05), d = lo + rnd() * (hi - lo); x = Math.cos(a) * d; z = Math.sin(a) * d;
            if (Math.hypot(x - CF.x, z - CF.z) > 16 && hAt(x, z) > G.WATER_Y + .4 && Math.hypot(x - G.LAKE.x, z - G.LAKE.z) > G.LAKE.shore + 3 && !G.nearLmk(x, z, 7) && !G.nearNest(x, z, 6) && !G.solids.some(o => Math.hypot(o.x - x, o.z - z) < o.r + 2.5)) break; }
          const g = new THREE.Group(); g.position.set(x, hAt(x, z), z); g.rotation.y = rnd() * 6.28;
          mesh(new THREE.CylinderGeometry(.08, .1, 2.4, 6), 0x4a3424, 0, 1.2, 0, g); mesh(new THREE.BoxGeometry(.9, .08, .08), 0x4a3424, .4, 2.35, 0, g);
          const lamp = mesh(new THREE.BoxGeometry(.4, .55, .4), new THREE.MeshStandardMaterial({ color: 0xffd070, roughness: .6, emissive: 0xffb040, emissiveIntensity: .2 }), .8, 1.95, 0, g); // vật liệu riêng: mỗi đèn sáng/tắt riêng mesh(new THREE.ConeGeometry(.32, .25, 4), 0x2a2a2e, .8, 2.33, 0, g).rotation.y = Math.PI / 4;
          const paper = mesh(new THREE.BoxGeometry(.6, .8, .03), 0xf4ecd8, -.05, 1.5, .12, g); paper.rotation.z = .08;
          const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTex, color: 0xffc860, transparent: true, opacity: .7, blending: THREE.AdditiveBlending, depthWrite: false })); glow.scale.setScalar(3.4); glow.position.set(.8, 1.95, 0); glow.visible = false; g.add(glow);
          scene.add(g); A.push({ g, lamp, glow, paper, x, z }); if (G.DYNC) G.DYNC.push(g);
        });
        beacon = new THREE.Mesh(new THREE.CylinderGeometry(.5, 1.6, 40, 10, 1, true), new THREE.MeshBasicMaterial({ color: 0xd9ff6a, transparent: true, opacity: .16, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
        beacon.visible = false; scene.add(beacon);
      },
      tick(dt) {
        const { hAt, shells, emit } = G; tt += dt; const t = tgt();
        if (fire) { fire.children.forEach((c, i) => { if (c.isMesh) { c.scale.y = 1 + Math.sin(tt * (9 + i * 3) + i) * .15; c.rotation.y = tt * (1 + i); } else c.material.opacity = .45 + Math.sin(tt * 7) * .1; }); }
        if (owl) owl.rotation.y = .5 + Math.sin(tt * .6) * .5;
        A.forEach((a, i) => { const on = i === t; a.glow.visible = on; a.lamp.material.emissiveIntensity = on ? 1.4 + Math.sin(tt * 5) * .3 : i < shells ? .05 : .2; a.paper.visible = i >= shells;
          if (on) a.paper.rotation.y = Math.sin(tt * 2) * .3; });
        if (beacon) { beacon.visible = t >= 0; if (beacon.visible) { const a = A[t]; beacon.position.set(a.x, hAt(a.x, a.z) + 20, a.z); } }
        // đàn đom đóm bay quanh lồng đèn đang sáng
        if (t >= 0 && emit && (ft -= dt) <= 0) { ft = .12; const a = A[t]; emit(a.x + (Math.random() - .5) * 3, hAt(a.x, a.z) + 1 + Math.random() * 2.5, a.z + (Math.random() - .5) * 3, 1, { colors: [0xd9ff6a, 0xfff07a], speed: .4, up: .3, g: -.05, life: 1.6, size: .3, add: true }); }
      },
      mapUpd: panelUpd,
      cand(p, q, k) {
        const { shells, goalN } = G, t = tgt(); if (shells >= goalN() || t < 0) return;
        const a = A[t]; if (Math.hypot(q.x - a.x, q.z - a.z) < 4.2 * k) return { type: 'page', pos: a.g.position, o: t, lbl: 'Đọc trang ' + (t + 1) };
      },
      act(p, c) {
        if (c.type !== 'page') return false;
        const { toast, ask, world } = G, t = tgt(); if (c.o !== t) return true;
        ask(p, qPage(p, t), ok => { if (!ok) { toast('Đọc lại trang truyện rồi thử lại nhé!', p.i); return; } world('page', G.shells, p.i); });
        return true;
      },
      world(k, i, p) {
        if (k !== 'page') return undefined;
        const { toast, goalN, floatText, FX, SFX, say, castleUpd, has } = G, t = tgt();
        if (i !== G.shells || t < 0) return true; const a = A[t];
        G.shells++; const n = 20 + (has(p, 'nightcap') ? 5 : 0); p.stars += n; floatText(p.d.g.position, '+' + n + ' sao', '#ffd23f', p.i);
        FX.sparkle(a.x, G.hAt(a.x, a.z) + 1.8, a.z); SFX.good(); castleUpd();
        toast('Tìm được trang ' + (t + 1) + '! Bác Cú đọc: ' + PG[t].t);
        setTimeout(() => say(PG[t].t), 900);
        if (G.shells >= goalN()) setTimeout(ending, 7000);
        panelUpd(true); return true;
      },
      dbg: () => ({ t: tgt(), CF, A: A.map(a => ({ x: a.x, z: a.z })) }),
      guide() { const t = tgt(); if (t < 0) return []; const a = A[t]; return [{ x: a.x, z: a.z }]; },
    };
  });
})();
