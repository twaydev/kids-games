/* Chương 5: Thung lũng Trái cây. Ra chợ mua hạt, gieo vào 6 ô vườn, tưới bằng câu đếm đúng tới khi cây ra quả,
   thu hoạch đủ giỏ quả. Mỗi 100 giây có 20 giây đàn chim tới ăn quả: đuổi được thì +10 sao, không thì quả chín bị mổ.
   Dời nguyên từ game.js, giữ đúng luật, số sao, thứ tự gọi rnd() và khóa `pl` cũ trong bản lưu/tin online. */
DinoCh(5, G => {
  const plots = [], flock = [];
  const vis = pl => { const [a, b, c, d] = pl.parts; a.visible = pl.st === 1; b.visible = pl.st === 2; c.visible = pl.st >= 3; d.visible = pl.st === 4; };
  const birdsCome = () => {
    if (flock.length) { flock.forEach(b => b.g.visible = true); return; }
    for (let i = 0; i < 4; i++) { const c = G.makeCritter('parrot'); c.g.scale.setScalar(1.3); G.scene.add(c.g); flock.push(c); }
  };
  const birdsAway = () => flock.forEach(b => b.g.visible = false);
  const at = L => ({ x: L.x, y: G.hAt(L.x, L.z), z: L.z });
  return {
    intro: 'Ra chợ mua hạt, gieo vào vườn, tưới cây bằng câu trả lời đúng rồi thu hoạch!',
    lmk: { market: { x: 16, z: -13, n: 'market', h: 5 }, garden: { x: -2, z: 19, n: 'garden', h: 3.4 } },
    // màu tán cây, màu bụi cỏ, số hoa, loài thú nhỏ, màu nắng chói
    tone: [.78, .78, .3, .1, .78, .5, .3, .78],
    tuft: 0x9ab83a,
    flowers: 1100,
    crit: ['rabbit', 'mouse', 'beetle', 'chick', 'lizard', 'frog', 'rabbit'],
    glare: 0xffe08a,
    decor() { /* rơm cuộn, hàng rào, cối xay gió */
      const { THREE, mesh, scene, hAt, rnd, freeSpot, solids, WR, LAKE } = G;
      for (let n = 0, N = 16 * G.AK | 0; n < N; n++) { // 16 cuộn rơm đầu giữ chỗ cũ (dòng rnd 0), phần thêm ở vùng mới
        G.RS = n >= 16; const q = n < 16 ? freeSpot(14, G.WR0 - 4, 1.4) : freeSpot(G.WR0 - 4, WR - 4, 1.4); if (!q) continue;
        const [x, z] = q, b = mesh(new THREE.CylinderGeometry(1, 1, 1.3, 16), 0xe8c45a, x, hAt(x, z) + 1, z, scene); b.rotation.set(Math.PI / 2, rnd() * 6, 0);
        mesh(new THREE.TorusGeometry(.75, .05, 6, 20), 0xc9a23a, 0, .66, 0, b).rotation.x = Math.PI / 2; solids.push({ x, z, r: 1.1 });
      }
      G.RS = 0;
      for (let k = 0, K = 70 * G.ISLK | 0; k < K; k++) { // hàng rào quanh đảo: số cọc theo chu vi
        const a = k / K * 6.283, d = WR - 1.5, x = Math.cos(a) * d, z = Math.sin(a) * d, y = hAt(x, z);
        if (Math.hypot(x - LAKE.x, z - LAKE.z) < LAKE.shore + 3) continue;
        mesh(new THREE.BoxGeometry(.18, 1.1, .18), 0xa0703f, x, y + .55, z, scene);
        const r = mesh(new THREE.BoxGeometry(.12, .14, d * 6.283 / K + .1), 0xc08a50, x, y + .8, z, scene); r.rotation.y = -a;
        const r2 = r.clone(); r2.position.y = y + .4; scene.add(r2);
      }
      {
        const x = -WR * .55, z = WR * .62, y = hAt(x, z), g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = .6;
        mesh(new THREE.CylinderGeometry(1.4, 2.2, 9, 10), 0xf2ead8, 0, 4.5, 0, g);
        mesh(new THREE.ConeGeometry(2, 2.4, 10), 0xc0392b, 0, 10.2, 0, g);
        const hub = new THREE.Group(); hub.position.set(0, 8.4, 1.9); g.add(hub);
        for (let i = 0; i < 4; i++) { const bl = mesh(new THREE.BoxGeometry(.9, 5.2, .12), 0xfff7e6, 0, 2.6, 0, hub); const w = new THREE.Group(); w.rotation.z = i * Math.PI / 2 + .3; hub.add(w); w.add(bl); }
        scene.add(g); solids.push({ x, z, r: 2.4 });
      }
    },
    castle(g, add, T) { /* quầy bày giỏ quả, hiện dần theo số giỏ thu hoạch */
      const { THREE, mesh, S } = G;
      add(mesh(new THREE.BoxGeometry(3.6, .15, 2), 0xc9a26b, 0, 1, 0, g));
      { const t = T(); for (const x of [-1.6, 1.6]) for (const z of [-.8, .8]) mesh(new THREE.CylinderGeometry(.08, .08, 1, 6), 0x8b5a2b, x, .5, z, t); add(t); }
      [[-1.1, -.4, 0xe63946], [0, -.4, 0xffc83d], [1.1, -.4, 0x7cc35a], [-.55, .45, 0xff8c1a], [.55, .45, 0x8e44ad], [0, 0, 0xffd23f]].forEach(([x, z, c]) => {
        const t = T(); mesh(new THREE.CylinderGeometry(.4, .3, .35, 12), 0xb07b3e, x, 1.25, z, t);
        for (let k = 0; k < 5; k++) mesh(S(.13, 8, 6), c, x + (k % 3 - 1) * .14, 1.48 + (k > 2 ? .1 : 0), z + (k % 2 - .5) * .16, t); add(t);
      });
    },
    build() { /* chợ và vườn */
      const { THREE, mesh, S, solids, G0, faceC, villager, canopy, LMK } = G, M = LMK.market;
      {
        const g = G0(M.x, M.z, faceC(M.x, M.z)); mesh(new THREE.BoxGeometry(3.4, 1, 1.6), 0x8b5a2b, 0, .5, 0, g);
        for (const x of [-1.6, 1.6]) for (const z of [-.7, .7]) mesh(new THREE.CylinderGeometry(.07, .07, 2.6, 6), 0x6b4a2a, x, 1.3, z, g);
        for (let k = 0; k < 6; k++) { const st = mesh(new THREE.BoxGeometry(.58, .04, 1.9), k % 2 ? 0xffffff : 0xe63946, -1.45 + k * .58, 2.65, 0, g); st.rotation.x = .12; }
        [0xe63946, 0xffc83d, 0x7cc35a, 0xff8c1a, 0x8e44ad].forEach((c, k) => { for (let i = 0; i < 4; i++) mesh(S(.15, 8, 6), c, -1.3 + k * .65 + (i % 2) * .18, 1.1 + (i >> 1) * .15, -.2 + (i % 2) * .3, g); });
        solids.push({ x: M.x, z: M.z, r: 2 });
        if (G.V2CH) G.V2.compactRig(g, { colors: true }); // v2: quầy chợ 31 mesh cùng nhóm -> 1 mesh
      }
      villager(M.x + 2.4, M.z + 1.5, 0xc9a26b);
      for (let i = 0; i < 6; i++) {
        const pl = { x: -8 + (i % 3) * 6, z: i < 3 ? 15.5 : 22.5, st: 0, g: null, parts: [], fr: null };
        const g = G0(pl.x, pl.z); pl.g = g; mesh(new THREE.BoxGeometry(2.4, .25, 2.4), 0x6b4a2a, 0, .12, 0, g);
        const sp = mesh(new THREE.ConeGeometry(.12, .5, 6), 0x5fb33a, 0, .45, 0, g);
        const sm2 = new THREE.Group(); g.add(sm2); mesh(new THREE.CylinderGeometry(.08, .12, 1, 6), 0x6b4a2a, 0, .6, 0, sm2); canopy(sm2, .45, [0x5fb33a, 0x6fc84a], 3, 1.3, 1);
        const bg = new THREE.Group(); g.add(bg); mesh(new THREE.CylinderGeometry(.14, .2, 1.8, 8), 0x6b4a2a, 0, .95, 0, bg); canopy(bg, .75, [0x4f9e3f, 0x5aac48], 4, 2, 1.2);
        const fr = new THREE.Group(); fr.position.y = 2.1; bg.add(fr);
        const fc = [0xe63946, 0xff8c1a, 0xffd23f, 0x8e44ad, 0xe63946, 0xff8c1a][i];
        for (let k = 0; k < 8; k++) { const a = k * .8; mesh(S(.17, 10, 8), fc, Math.cos(a) * .9, (k % 3) * .3 - .2, Math.sin(a) * .9, fr, { roughness: .35 }); }
        pl.parts = [sp, sm2, bg, fr]; pl.fr = fr; plots.push(pl); vis(pl);
        if (G.V2CH) { sp.userData.keep = 1; G.V2.compactRig(g, { colors: true }); } // v2: gộp mesh cùng màu trong mỗi luống (sp, sm2, bg, fr vẫn là nhóm/mesh riêng để ẩn hiện)
      }
    },
    tick(dt) { plots.forEach(pl => { if (pl.fr) pl.fr.rotation.y += dt * .3; }); },
    evt(t) { /* đàn chim: 20 giây cuối mỗi 100 giây */
      const { EVT, NET, LMK, hAt, toast, world } = G, sl = Math.floor(t / 100), on = t % 100 > 80;
      if (on && !EVT.on) { EVT.slot = sl; birdsCome(); toast('Đàn chim bay tới ăn quả! Ra vườn bấm Đuổi chim và trả lời đúng.'); }
      if (!on && EVT.on) {
        if (EVT.done !== EVT.slot && (!NET.role || NET.role === 'host')) plots.forEach((pl, i) => { if (pl.st === 4) world('peck', i, NET.role ? NET.me : 0); });
        if (EVT.done !== EVT.slot) toast('Chim đã ăn bớt quả. Tưới thêm để cây ra quả lại nhé.');
        birdsAway();
      }
      EVT.on = on;
      flock.forEach((b, i) => { const a = t * 1.3 + i * 1.6, L = LMK.garden; b.g.position.set(L.x + Math.cos(a) * 6, hAt(L.x, L.z) + 3.5 + Math.sin(t * 3 + i), L.z + Math.sin(a) * 4); b.g.rotation.y = -a; b.b.rotation.z = Math.sin(t * 14 + i) * .3; });
    },
    cand(p, q) {
      const { EVT, LMK } = G;
      if (EVT.on && EVT.done !== EVT.slot) { const L = LMK.garden; if (Math.hypot(q.x - L.x, q.z - L.z) < 11) return { type: 'shoo', pos: at(L), lbl: 'Đuổi chim' }; }
      const M = LMK.market; if (Math.hypot(q.x - M.x, q.z - M.z) < 4.8) return { type: 'buy', pos: at(M), lbl: 'Mua hạt giống' };
      let bi = -1, bd = 2.4; plots.forEach((pl, i) => { const d = Math.hypot(q.x - pl.x, q.z - pl.z); if (d < bd) { bd = d; bi = i; } });
      if (bi >= 0) { const pl = plots[bi], type = pl.st === 0 ? 'plant' : pl.st === 4 ? 'harvest' : 'water2'; return { type, pos: at(pl), o: bi, lbl: { plant: 'Gieo hạt', harvest: 'Thu hoạch', water2: 'Tưới cây' }[type] }; }
    },
    act(p, c) {
      const { EVT, ask, makeCountQ, world, toast, SFX, panOf, feed } = G;
      if (c.type === 'shoo') { const sl = EVT.slot; ask(p, makeCountQ(p), ok => { if (ok) world('shoo', sl, p.i); else toast('Chim vẫn còn đó! Thử lại nhanh lên.', p.i); }); }
      else if (c.type === 'buy') {
        const cost = p.stars >= 5 ? 5 : 0;
        ask(p, makeCountQ(p), ok => {
          if (!ok) { toast('Người bán chưa hiểu. Thử lại nhé!', p.i); return; }
          p.stars -= cost; p.seed = (p.seed || 0) + 2; SFX.pop(panOf(c.pos));
          toast(p.name + ' mua được 2 hạt giống' + (cost ? ' (−5 sao)' : '') + '. Ra vườn gieo hạt nhé!', p.i);
        });
      }
      else if (c.type === 'plant') { if (!(p.seed > 0)) { toast('Cần hạt giống. Ra chợ mua nhé!', p.i); return true; } p.seed--; p.d.chomp = .5; world('plant', c.o, p.i); }
      else if (c.type === 'water2') { const i = c.o; ask(p, makeCountQ(p), ok => { if (ok) { feed(p, 10, 8); world('water2', i, p.i); } else toast('Cây chưa được tưới. Thử lại nhé!', p.i); }); }
      else if (c.type === 'harvest') world('harvest', c.o, p.i);
      else return false;
      return true;
    },
    world(k, i, p) {
      const { EVT, FX, SFX, hAt, panOf, toast, floatText, castleUpd, goalN } = G, pl = plots[i];
      if (k === 'shoo') { if (EVT.done === i) return true; EVT.done = i; p.stars += 10; SFX.good(); birdsAway(); toast(p.name + ' đuổi được đàn chim! Quả được an toàn. +10 sao'); }
      else if (k === 'peck') { if (pl && pl.st === 4) { pl.st = 3; vis(pl); } }
      else if (k === 'plant') { if (!pl || pl.st !== 0) return true; pl.st = 1; vis(pl); FX.dust(pl.x, hAt(pl.x, pl.z), pl.z, 6); SFX.pop(panOf(pl)); }
      else if (k === 'water2') { if (!pl || pl.st < 1 || pl.st > 3) return true; pl.st++; vis(pl); FX.splash(pl.x, hAt(pl.x, pl.z) + .4, pl.z); SFX.splash(panOf(pl)); if (pl.st === 4) toast('Cây ra quả rồi! Thu hoạch thôi.'); }
      else if (k === 'harvest') {
        if (!pl || pl.st !== 4) return true; pl.st = 0; vis(pl); G.shells++; p.stars += 15; FX.sparkle(pl.x, hAt(pl.x, pl.z) + 1, pl.z); SFX.good(); castleUpd();
        floatText({ x: pl.x, y: hAt(pl.x, pl.z), z: pl.z }, '+15 sao', '#ffd23f', p.i); toast(p.name + ' thu hoạch được một giỏ quả! ' + Math.min(G.shells, goalN()) + '/' + goalN());
      }
      else return undefined;
      return true;
    },
    // trạng thái 6 ô vườn đi trong khóa `pl` (như bản cũ) để máy cũ/mới chơi chung vẫn hiểu nhau
    pl() { return plots.map(x => x.st); },
    apply(cx, s) { const a = s && s.pl; if (!a || !plots.length) return; a.forEach((st, i) => { const pl = plots[i]; if (pl && st >= 0 && st <= 4) { pl.st = st; vis(pl); } }); },
    guide() { const L = G.LMK; return [L.garden || L.market].filter(Boolean); },
  };
});
