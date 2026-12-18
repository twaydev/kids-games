/* Chương 11: Nông trại Bình minh. Thú trong nông trại chạy lạc khắp đảo. Thẻ nhiệm vụ tả một con (con gì, đang làm gì,
   ở đâu: "The sheep is sleeping"), bé tìm đúng con, trả lời đúng để nó đi theo rồi dẫn về chuồng (barn).
   Thứ tự thú cần tìm cố định (ORD) nên mọi máy online cùng một mục tiêu; số thú đã về chuồng là `shells` chung.
   Khóa riêng của chương: cx.f = [con thú đang đi theo, người dẫn]. */
(function () {
  /* 10 con thú: loài, màu (tiếng Anh), đang làm gì, ở đâu. Không có 2 con cùng loài cùng việc. */
  const FARM = [
    { k: 'cow', c: 'black and white', a: 'eat', at: 'field' },
    { k: 'cow', c: 'brown', a: 'sleep', at: 'tree' },
    { k: 'sheep', c: 'white', a: 'sleep', at: 'windmill' },
    { k: 'sheep', c: 'black', a: 'eat', at: 'hay' },
    { k: 'goat', c: 'grey', a: 'run', at: 'windmill' },
    { k: 'horse', c: 'brown', a: 'drink', at: 'lake' },
    { k: 'horse', c: 'white', a: 'run', at: 'field' },
    { k: 'duck', c: 'white', a: 'swim', at: 'lake' },
    { k: 'duck', c: 'brown', a: 'sleep', at: 'tree2' },
    { k: 'chicken', c: 'red', a: 'eat', at: 'barn' },
  ];
  const RIDDLE = { cow: 'This animal gives us milk.', sheep: 'We get wool from this animal.', goat: 'This animal has got a beard and two horns.',
    horse: 'People can ride this big animal.', duck: "This bird can swim and it says 'quack'.", chicken: 'This bird gives us eggs.' };
  const AT = { field: 'in the field', tree: 'under a tree', tree2: 'under a tree', windmill: 'next to the windmill', hay: 'next to the haystack', lake: 'at the lake', barn: 'next to the barn' };
  const verb = (f, long) => ({ eat: long ? (f.at === 'hay' ? 'eating hay' : f.k === 'chicken' ? 'eating corn' : 'eating grass') : 'eating', sleep: 'sleeping',
    drink: long ? 'drinking water' : 'drinking', run: 'running', swim: 'swimming' })[f.a];
  const at = f => f.a === 'swim' ? 'in the lake' : AT[f.at];
  /* câu trên thẻ theo cấp: Starters con gì + đang làm gì; Movers thêm màu và chỗ; Flyers đố (không nói tên con) */
  const text = (i, lv) => {
    const f = FARM[i];
    if (lv === 'starters') return 'The ' + f.k + ' is ' + verb(f) + '.';
    if (lv === 'movers') return 'The ' + f.c + ' ' + f.k + ' is ' + verb(f, 1) + ' ' + at(f) + '.';
    return RIDDLE[f.k] + " It's " + f.c + " and it's " + verb(f, 1) + ' ' + at(f) + '.';
  };
  /* thứ tự cần tìm: xen loài, cùng loài thì xa nhau */
  const ORD = [7, 0, 2, 5, 9, 4, 1, 3, 6, 8];
  // tools/tts_harvest.py nạp mọi file chương và đọc DINO_TTS để tạo sẵn tiếng
  const T = globalThis.DINO_TTS = globalThis.DINO_TTS || [];
  FARM.forEach((f, i) => ['starters', 'movers', 'flyers'].forEach(lv => T.push(text(i, lv))));

  DinoCh(11, G => {
    const $ = s => document.querySelector(s);
    const PEN = { x: 12, z: -12, w: 12, d: 9 };                  // chuồng (rào) trước nhà kho
    const SPOT = { tree: [40, -6], tree2: [-8, 34] };            // gốc cây có thú ngủ
    const A = [];                                                // thú: {f, g, b, zz, ph, hx, hz}
    let FA = -1, FP = -1, blades = null, tt = 0;                 // thú đang đi theo, người dẫn
    const tgt = () => G.shells < FARM.length ? ORD[G.shells] : -1;
    const lvOf = p => p.lv || G.LK;
    const penSlot = j => ({ x: PEN.x - 4.6 + (j % 5) * 2.3, z: PEN.z - 1.9 + (j / 5 | 0) * 3.4 });

    /* ---------- dựng thú: mọi khối là con của b, compactRig gộp b còn 1 draw call ---------- */
    function animal(f) {
      const { THREE, mesh, S } = G, g = new THREE.Group(), b = new THREE.Group(); g.add(b);
      const m = (geo, c, x, y, z) => mesh(geo, c, x, y, z, b), sp = (r, c, x, y, z, sx = 1, sy = 1, sz = 1) => { const o = m(S(r, 10, 8), c, x, y, z); o.scale.set(sx, sy, sz); return o; };
      const leg = (x, y, z, r, len, c) => m(new THREE.CylinderGeometry(r, r * .85, len, 6), c, x, y, z);
      const eyes = (x, y, z, r = .06) => { for (const s of [-1, 1]) sp(r, 0x161616, s * x, y, z); };
      const C = { 'black and white': 0xf4f1ea, brown: f.k === 'duck' ? 0x8b6a45 : f.k === 'horse' ? 0x7a4a26 : 0x8a5a34, white: 0xf6f3ec, black: 0x3a3a42, grey: 0xa8a49c, red: 0xb5452a }[f.c];
      if (f.k === 'cow') {
        sp(1, C, 0, 1.05, 0, .62, .55, 1); sp(.38, C, 0, 1.32, .98, .9, .9, 1.1); sp(.26, 0xf2b8b0, 0, 1.18, 1.3, 1.1, .8, .8); eyes(.17, 1.45, 1.22);
        for (const s of [-1, 1]) { const h = m(new THREE.ConeGeometry(.07, .3, 6), 0xf3ead8, s * .2, 1.72, .92); h.rotation.z = -s * .5; sp(.13, C, s * .4, 1.45, .9, 1.4, .5, .6); }
        if (f.c === 'black and white') { sp(.32, 0x222222, .5, 1.15, .2, .3, .9, 1); sp(.26, 0x222222, -.52, 1.0, -.3, .3, .9, 1.1); sp(.24, 0x222222, 0, 1.55, -.4, 1, .3, 1); }
        for (const [x, z] of [[-.32, .58], [.32, .58], [-.32, -.58], [.32, -.58]]) leg(x, .4, z, .12, .8, f.c === 'brown' ? 0x6a4428 : 0xe8e4dc);
        m(new THREE.CylinderGeometry(.04, .04, .8, 5), C, 0, .95, -1.02).rotation.x = .3;
      } else if (f.k === 'sheep') {
        const face = 0x2c2826;
        for (const [x, y, z, r] of [[0, .95, 0, .55], [.28, 1.0, .3, .4], [-.28, 1.0, .3, .4], [.28, .95, -.32, .42], [-.28, .95, -.32, .42], [0, 1.25, .05, .42]]) {
          const o = m(new THREE.IcosahedronGeometry(r, 0), C, x, y, z); o.rotation.set(x * 3, z * 4, y); }
        sp(.27, face, 0, 1.05, .75, .85, .95, 1.15); eyes(.12, 1.14, .96, .05); for (const s of [-1, 1]) sp(.11, face, s * .3, 1.12, .66, 1.6, .5, .7);
        for (const [x, z] of [[-.25, .35], [.25, .35], [-.25, -.35], [.25, -.35]]) leg(x, .3, z, .07, .6, face);
      } else if (f.k === 'goat') {
        sp(1, C, 0, .85, 0, .42, .42, .75); sp(.26, C, 0, 1.25, .66, .85, .95, 1.2); eyes(.12, 1.33, .84, .05);
        { const bd = m(new THREE.ConeGeometry(.08, .3, 6), 0xe8e2d8, 0, .98, .82); bd.rotation.x = Math.PI; }
        for (const s of [-1, 1]) { const h = m(new THREE.ConeGeometry(.06, .42, 6), 0x7a6a58, s * .12, 1.55, .52); h.rotation.x = -.7; sp(.1, C, s * .28, 1.32, .58, 1.6, .5, .7); }
        for (const [x, z] of [[-.2, .42], [.2, .42], [-.2, -.42], [.2, -.42]]) leg(x, .3, z, .06, .6, 0x6e6a62);
        m(new THREE.ConeGeometry(.06, .25, 5), C, 0, 1.05, -.8).rotation.x = -.8;
      } else if (f.k === 'horse') {
        const mn = f.c === 'white' ? 0xc8c4bc : 0x3a2a1c;
        sp(1, C, 0, 1.45, 0, .55, .6, 1.15); { const n = m(new THREE.CylinderGeometry(.22, .3, 1, 8), C, 0, 2.0, .95); n.rotation.x = .6; }
        sp(.3, C, 0, 2.4, 1.32, .75, .75, 1.5); eyes(.18, 2.52, 1.35); for (const s of [-1, 1]) m(new THREE.ConeGeometry(.07, .22, 5), C, s * .14, 2.75, 1.18);
        { const mm = m(new THREE.BoxGeometry(.1, .25, .95), mn, 0, 2.25, .85); mm.rotation.x = .6; }
        { const t = m(new THREE.ConeGeometry(.14, .9, 6), mn, 0, 1.35, -1.25); t.rotation.x = -2.6; }
        for (const [x, z] of [[-.3, .7], [.3, .7], [-.3, -.7], [.3, -.7]]) leg(x, .55, z, .12, 1.1, f.c === 'white' ? 0xdcd8d0 : 0x5a361c);
      } else if (f.k === 'duck') {
        sp(.36, C, 0, .36, 0, 1, .8, 1.3); sp(.22, C, 0, .76, .32); eyes(.11, .82, .45, .04);
        m(new THREE.BoxGeometry(.18, .06, .22), 0xff9a1f, 0, .72, .55); m(new THREE.ConeGeometry(.1, .25, 5), C, 0, .5, -.48).rotation.x = -1;
        for (const s of [-1, 1]) sp(.2, f.c === 'white' ? 0xe8e6e0 : 0x6e5236, s * .3, .42, -.05, .3, .6, 1.2);
      } else {
        sp(.36, C, 0, .62, 0, .9, 1, 1.15); sp(.22, C, 0, 1.0, .28); eyes(.11, 1.06, .42, .04);
        { const bk = m(new THREE.ConeGeometry(.06, .16, 6), 0xffc83d, 0, .98, .52); bk.rotation.x = Math.PI / 2; }
        for (let k = 0; k < 3; k++) sp(.06, 0xe63946, 0, 1.25 - k * .03, .2 + k * .09); sp(.06, 0xe63946, 0, .88, .46, .8, 1.4, .8);
        { const t = m(new THREE.ConeGeometry(.16, .4, 6), 0x7a2a1a, 0, .85, -.38); t.rotation.x = -.6; }
        for (const x of [-.12, .12]) leg(x, .2, 0, .03, .4, 0xff9a1f);
      }
      if (G.V2) G.V2.compactRig(g, { colors: true });
      g.scale.setScalar(f.k === 'duck' || f.k === 'chicken' ? 1.5 : 1.3);
      const bl = G.blobShadow(g, f.k === 'duck' || f.k === 'chicken' ? .5 : f.k === 'horse' || f.k === 'cow' ? 1.2 : .8); bl.visible = G.SHADOWLESS;
      return { g, b, bl };
    }
    /* chữ Z bay trên con đang ngủ (một ảnh dùng chung) */
    let ZT = null;
    function zz(par, y) {
      const { THREE } = G;
      if (!ZT) { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); x.font = 'bold 40px sans-serif'; x.fillStyle = '#fff'; x.strokeStyle = '#3a4a8a'; x.lineWidth = 6; x.strokeText('z', 18, 48); x.fillText('z', 18, 48); ZT = new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }); }
      const s = new THREE.Sprite(ZT); s.scale.setScalar(.7); s.position.y = y; par.add(s); return s;
    }
    /* chỗ đứng gốc của từng con */
    function home(f, i) {
      const L = G.LMK, K = G.LAKE;
      if (f.at === 'lake') { const a = .5, r = f.a === 'swim' ? K.r - 2 : K.r + 1.1; return [K.x + Math.cos(a) * r, K.z + Math.sin(a) * r]; }
      if (SPOT[f.at]) return [SPOT[f.at][0] + 1.6, SPOT[f.at][1] + 1.2];
      const o = { field: f.a === 'run' ? [0, 9] : f.k === 'cow' ? [4, -6] : [-6, -6], windmill: f.a === 'run' ? [6, 5] : [-4, 4], hay: [-3.5, -2.5], barn: [-9, 4] }[f.at], c = L[f.at];
      return [c.x + o[0], c.z + o[1]];
    }

    /* ---------- khung "Thú lạc" (#tmap) ---------- */
    const farmUpd = force => {
      const { started, NET, P, shells, goalN, SFX, say } = G, box = $('#tmap'); if (!started) { box.hidden = true; return; }
      const ps = NET.role ? [P[NET.me]] : P.filter(p => !p.off), t = tgt(); box.hidden = shells >= goalN();
      $('#tmT').textContent = 'Thú lạc của nông trại'; $('#tmN').textContent = Math.min(shells, goalN()) + '/' + goalN() + ' đã về chuồng';
      const L = $('#tmL'), sig = shells + ':' + FA + ':' + FP + ':' + ps.map(p => p.i + lvOf(p)).join('|'); if (sig === box.dataset.sig && !force) return; box.dataset.sig = sig; L.innerHTML = '';
      if (FA >= 0 && FA === t) { const r = document.createElement('p'), lead = P[FP]; r.textContent = (lead ? lead.name : 'Bạn') + ' đang dẫn thú về chuồng (barn).'; L.appendChild(r); return; }
      if (t < 0) return;
      const seen = new Set();
      ps.forEach(p => {
        const lv = lvOf(p); if (seen.has(lv)) return; seen.add(lv);
        const s = text(t, lv), r = document.createElement('p'), tx = document.createElement('span'), b = document.createElement('button'); tx.textContent = s; r.append(tx);
        b.textContent = 'Nghe'; b.onclick = () => { SFX.init(); say(s); }; r.append(b); L.appendChild(r);
      });
    };

    return {
      intro: 'Thú trong nông trại chạy lạc hết rồi! Đọc thẻ, tìm đúng con rồi dẫn về chuồng.',
      lmk: { barn: { x: 12, z: -22, n: 'barn', h: 8.5 }, windmill: { x: -30, z: -30, n: 'windmill', h: 12 }, field: { x: -32, z: 8, n: 'field', h: 4 }, hay: { x: 28, z: 14, n: 'haystack', h: 5.5 } },
      slots: { pen: [12, -12, 9], tree: [SPOT.tree[0], SPOT.tree[1], 6], tree2: [SPOT.tree2[0], SPOT.tree2[1], 6] },
      tone: [.1, .15, .2, .76, .8, .1, .78, .2],
      tuft: 0x6aa83a,
      trees: [55, 8],
      flowers: 900,
      crit: ['chick', 'rabbit', 'mouse', 'chick', 'frog', 'beetle', 'rabbit'],
      landmarks() { /* nhà kho, chuồng rào, cối xay gió, ruộng, đống rơm, 2 cây có thú ngủ: dựng trước khi gộp mesh tĩnh */
        const { THREE, mesh, S, scene, hAt, solids, tree } = G, L = G.LMK;
        const grp = (x, z, ry) => { const g = new THREE.Group(); g.position.set(x, hAt(x, z), z); g.rotation.y = ry || 0; scene.add(g); return g; };
        const box = (w, h, d, c, x, y, z, p) => mesh(new THREE.BoxGeometry(w, h, d), c, x, y, z, p);
        // nhà kho đỏ, mái tam giác, cửa trắng chéo, quay ra chuồng
        { const g = grp(L.barn.x, L.barn.z); box(8, 4.2, 6.4, 0xb8322a, 0, 2.1, 0, g); box(8.2, .3, 6.6, 0xf2ede2, 0, .15, 0, g);
          const rg = new THREE.CylinderGeometry(4, 4, 8.6, 3); rg.rotateZ(Math.PI / 2); rg.rotateX(-Math.PI / 2); const r = mesh(rg, 0x5a2a22, 0, 4.2 + 2 * .55, 0, g); r.scale.y = .55;
          box(2.6, 3, .12, 0x7a1f1a, 0, 1.5, 3.22, g); for (const s of [-1, 1]) { const x = box(.18, 3.6, .06, 0xf2ede2, 0, 1.5, 3.3, g); x.rotation.z = s * .7; }
          box(2.8, .18, .06, 0xf2ede2, 0, 3.05, 3.3, g); box(1, 1, .1, 0xf2ede2, 0, 5.1, 3.0, g); box(.7, .7, .12, 0x3a2a22, 0, 5.1, 3.02, g);
          solids.push({ x: L.barn.x, z: L.barn.z, r: 4.4 }); }
        // chuồng rào, cổng mở về phía +z
        { const g = grp(PEN.x, PEN.z), w = PEN.w / 2, d = PEN.d / 2, wood = 0xc8a070;
          const post = (x, z) => box(.22, 1.4, .22, 0x9a7048, x, .7, z, g), rail = (x, z, l, rot) => { for (const y of [.55, 1.05]) { const r = box(l, .12, .1, wood, x, y, z, g); r.rotation.y = rot; } };
          for (let x = -w; x <= w + .01; x += 2) { post(x, -d); if (Math.abs(x) > 1.6) post(x, d); }
          for (let z = -d + 1.5; z < d; z += 1.5) { post(-w, z); post(w, z); }
          rail(0, -d, PEN.w, 0); rail(-w, 0, PEN.d, Math.PI / 2); rail(w, 0, PEN.d, Math.PI / 2); rail(-(w + 1.6) / 2, d, w - 1.6, 0); rail((w + 1.6) / 2, d, w - 1.6, 0);
          for (let k = 0; k < 3; k++) { const h = mesh(new THREE.CylinderGeometry(.7, .7, 1, 10), 0xe3c35a, -w + 1.2 + k * 1.5, .5, -d + .9, g); h.rotation.z = Math.PI / 2; }
          box(2.2, .5, .6, 0x8a6a48, w - 1.6, .25, -d + .7, g); box(2, .1, .45, 0x5aa0d8, w - 1.6, .52, -d + .7, g); }
        // cối xay gió: tháp trắng, mũ đỏ, cánh quay (cánh không gộp: userData.dyn)
        { const x = L.windmill.x, z = L.windmill.z, a = Math.atan2(-x, -z), g = grp(x, z, a);
          mesh(new THREE.CylinderGeometry(1.4, 2.2, 7.5, 10), 0xf2ede2, 0, 3.75, 0, g); mesh(new THREE.ConeGeometry(1.9, 2.4, 10), 0xb8322a, 0, 8.7, 0, g);
          box(1, 1.8, .2, 0x6b4a2a, 0, .9, 2.05, g); box(.7, .7, .2, 0x6aa8d8, 0, 4.6, 1.78, g);
          const bl = new THREE.Group(); bl.position.set(x + Math.sin(a) * 2.1, hAt(x, z) + 7.1, z + Math.cos(a) * 2.1); bl.rotation.y = a; bl.userData.dyn = 1; scene.add(bl);
          const hub = new THREE.Group(); bl.add(hub); mesh(new THREE.CylinderGeometry(.35, .35, .5, 10), 0x5a3a22, 0, 0, 0, hub).rotation.x = Math.PI / 2;
          for (let k = 0; k < 4; k++) { const arm = new THREE.Group(); arm.rotation.z = k * Math.PI / 2; hub.add(arm); mesh(new THREE.BoxGeometry(.18, 3.6, .1), 0x6b4a2a, 0, 1.9, .1, arm); mesh(new THREE.BoxGeometry(1.1, 3, .06), 0xf6efe0, .6, 2.1, .14, arm); }
          if (G.V2) G.V2.compactRig(bl, { colors: true }); blades = hub; solids.push({ x, z, r: 2.4 }); }
        // ruộng: luống đất và cây non
        { const c = L.field, g = grp(c.x, c.z, .3);
          for (let r = 0; r < 5; r++) { const z = -4 + r * 2; box(12, .3, 1.1, 0x7a5536, 0, .1, z, g);
            for (let k = 0; k < 7; k++) { const p = mesh(new THREE.ConeGeometry(.32, .9, 5), r % 2 ? 0x5fae3a : 0x7cc04a, -5.1 + k * 1.7, .7, z, g); p.rotation.y = k; } } }
        // đống rơm và kiện rơm
        { const c = L.hay, g = grp(c.x, c.z); mesh(new THREE.ConeGeometry(2.4, 3.4, 10), 0xe3c35a, 0, 1.7, 0, g); mesh(new THREE.CylinderGeometry(2.4, 2.4, .6, 10), 0xd8b44e, 0, .3, 0, g);
          for (const [x, z, ry] of [[2.8, 1.4, .3], [-2.6, 1.6, -.4]]) { const h = mesh(new THREE.CylinderGeometry(.75, .75, 1.2, 10), 0xe3c35a, x, .75, z, g); h.rotation.set(0, ry, Math.PI / 2); }
          solids.push({ x: c.x, z: c.z, r: 2.6 }); }
        // hai cây to cho thú ngủ dưới bóng
        for (const k of ['tree', 'tree2']) tree(SPOT[k][0], SPOT[k][1], 1);
      },
      build() { /* 10 con thú (động, không gộp vào cảnh tĩnh) */
        const { scene, hAt, rnd } = G;
        FARM.forEach((f, i) => {
          const o = animal(f), [x, z] = home(f, i), y = f.a === 'swim' ? G.WATER_Y + .05 : hAt(x, z);
          o.g.position.set(x, y, z); o.g.rotation.y = rnd() * 6.28; scene.add(o.g);
          const a = { f, i, ...o, ph: rnd() * 6, hx: x, hz: z, zz: f.a === 'sleep' ? zz(o.g, f.k === 'horse' ? 2.6 : f.k === 'cow' ? 2 : 1.3) : null };
          if (f.at === 'lake' && f.a === 'drink') { const K = G.LAKE; o.g.rotation.y = Math.atan2(K.x - x, K.z - z); }
          A.push(a);
        });
      },
      tick(dt) {
        const { P, hAt, has, shells, WATER_Y, LAKE } = G; tt += dt; if (blades) blades.rotation.z += dt * .8;
        const t = tgt(), pen = new Set(ORD.slice(0, Math.min(shells, FARM.length)));
        if (FA >= 0 && (FA !== t || !P[FP] || P[FP].off)) { FA = -1; FP = -1; }
        A.forEach(a => {
          const g = a.g.position, b = a.b, f = a.f; let tx = a.hx, tz = a.hz, v = 3, pose = f.a, face = null;
          if (pen.has(a.i)) { const s = penSlot(ORD.indexOf(a.i)); tx = s.x; tz = s.z; pose = 'eat'; }
          else if (FA === a.i) { const q = P[FP].d.g.position, ry = P[FP].d.g.rotation.y; tx = q.x - Math.sin(ry) * 2.6; tz = q.z - Math.cos(ry) * 2.6; v = has(P[FP], 'straw') ? 9 : 6.5; pose = 'run'; v = Math.max(v, Math.hypot(tx - g.x, tz - g.z) * 1.5); } // tụt xa thì chạy nhanh đuổi kịp
          else if (f.a === 'run') { const r = 3.2, w = tt * .7 + a.ph; tx = a.hx + Math.cos(w) * r; tz = a.hz + Math.sin(w) * r; v = 4; }
          else if (f.a === 'swim') { const w = tt * .25 + a.ph; tx = LAKE.x + Math.cos(w) * (LAKE.r - 2); tz = LAKE.z + Math.sin(w) * (LAKE.r - 2); v = 2; }
          const dx = tx - g.x, dz = tz - g.z, d = Math.hypot(dx, dz), st = Math.min(d, v * dt), moving = d > .15;
          if (d > .01) { g.x += dx / d * st; g.z += dz / d * st; }
          if (moving && d > .3) face = Math.atan2(dx, dz);
          if (face != null) { let e = face - a.g.rotation.y; e = Math.atan2(Math.sin(e), Math.cos(e)); a.g.rotation.y += e * Math.min(1, dt * 6); }
          const onLake = Math.hypot(g.x - LAKE.x, g.z - LAKE.z) < LAKE.r - .5;
          g.y = onLake ? WATER_Y + .05 : hAt(g.x, g.z);
          const sleeping = pose === 'sleep' && !moving, ph = tt * 2 + a.ph;
          b.position.y = sleeping ? -.28 * (f.k === 'horse' ? 1.6 : f.k === 'cow' ? 1.2 : .7) : moving || pose === 'run' ? Math.abs(Math.sin(tt * 9 + a.ph)) * .22 : pose === 'swim' ? Math.sin(ph) * .04 : 0;
          b.rotation.x = !moving && (pose === 'eat' || pose === 'drink') ? .22 + Math.max(0, Math.sin(ph * .8)) * .2 : 0;
          b.rotation.z = sleeping ? .12 : 0;
          if (a.zz) { a.zz.visible = sleeping; if (sleeping) { const k = (tt * .5 + a.ph) % 1; a.zz.position.y = (f.k === 'horse' ? 2.4 : f.k === 'cow' ? 1.8 : 1.1) + k * .8; a.zz.material.opacity = 1; a.zz.scale.setScalar(.4 + k * .5); } }
        });
      },
      mapUpd: farmUpd,
      cand(p, q, k) {
        const { shells, goalN, dist, hAt } = G; if (shells >= goalN()) return;
        if (FP === p.i && FA === tgt() && Math.hypot(q.x - PEN.x, q.z - PEN.z) < 7.5) return { type: 'pen', pos: { x: PEN.x, y: hAt(PEN.x, PEN.z), z: PEN.z }, o: FA, lbl: 'Lùa vào chuồng' };
        const pen = new Set(ORD.slice(0, shells));
        for (const a of A) if (!pen.has(a.i) && FA !== a.i && dist(q, a.g.position) < (a.f.a === 'swim' ? 4.8 : 3.4) * k) return { type: 'farm', pos: a.g.position, o: a.i, lbl: 'Là con này!' };
      },
      act(p, c) {
        const { toast, ask, makeQ, SFX, say, world, track, P } = G;
        if (c.type === 'farm') {
          const t = tgt();
          if (FA >= 0 && FA === t) { toast(FP === p.i ? 'Dẫn con thú đang đi theo về chuồng (barn) trước nhé!' : (P[FP] ? P[FP].name : 'Bạn') + ' đang dẫn thú về chuồng. Chờ chút nhé!', p.i); return true; }
          const s = text(t, lvOf(p));
          track(p, 'Đọc hiểu', 'farm-' + lvOf(p) + '-' + t, s, c.o === t);
          if (c.o !== t) { SFX.bad(); G.cheer(p, false); say(text(c.o, 'movers')); toast('Chưa đúng con. Nghe con này nè, rồi đọc lại thẻ nhé!', p.i); return true; }
          ask(p, makeQ('v', p), ok => { if (!ok) { toast('Con thú chưa chịu đi. Thử lại nhé!', p.i); return; } world('fol', c.o, p.i); });
        } else if (c.type === 'pen') world('farm', G.shells, p.i);
        else return false;
        return true;
      },
      world(k, i, p, pi) {
        if (k === 'fol') {
          if (i !== tgt() || FA >= 0) return true; FA = i; FP = pi; const a = A[i];
          if (a) { G.SFX.pop(G.panOf(a.g.position)); G.FX.sparkle(a.g.position.x, a.g.position.y + 1, a.g.position.z); }
          G.toast(p.name + ' tìm đúng rồi! Dẫn nó về chuồng (barn) nhé.'); farmUpd(true); return true;
        }
        if (k !== 'farm') return undefined;
        const { floatText, castleUpd, toast, goalN, FX, SFX } = G;
        if (i !== G.shells) return true; const a = A[ORD[i]]; G.shells++; FA = -1; FP = -1; p.stars += 20; floatText(p.d.g.position, '+20 sao', '#ffd23f', p.i);
        if (a) { FX.sparkle(a.g.position.x, a.g.position.y + 1, a.g.position.z); SFX.good(); }
        castleUpd(); farmUpd(true); toast(p.name + ' đưa thú về chuồng! ' + Math.min(G.shells, goalN()) + '/' + goalN());
        return true;
      },
      dbg: () => ({ t: tgt(), FA, FP, A: A.map(a => ({ k: a.f.k, a: a.f.a, x: a.g.position.x, z: a.g.position.z })) }), // cho test E2E
      snap() { return { f: [FA, FP] }; },
      apply(cx) { if (cx && Array.isArray(cx.f)) { FA = cx.f[0]; FP = cx.f[1]; farmUpd(); } },
      guide(p) {
        const t = tgt(); if (t < 0) return [];
        if (FA === t && FP === p.i) return [{ x: PEN.x, z: PEN.z }];
        const a = A[t]; return a ? [{ x: a.g.position.x, z: a.g.position.z }] : [];
      },
    };
  });
})();
