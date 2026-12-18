/* Chương 7: Thị trấn Khủng long. Ra bưu điện (post office) trả lời đúng để lấy bưu kiện, đọc địa chỉ rồi giao đúng nhà.
   Giao đủ bưu kiện thì đài phun nước giữa thị trấn hiện dần. Dời nguyên từ game.js, giữ đúng luật, số sao, thứ tự gọi rnd()
   và khóa `pc` cũ trong tin trạng thái người chơi (meMsg) để máy bản cũ và bản mới chơi chung vẫn hiểu nhau. */
const PARCEL = {
  school: ["Take this parcel to the school.", "This parcel is for the teacher.", "It's for the building opposite the hospital, next to the bakery."],
  hospital: ["Take this parcel to the hospital.", "This parcel is for the nurse.", "It's for the building opposite the school, next to the library."],
  bakery: ["Take this parcel to the bakery.", "This flour is for the cook who makes bread and cakes.", "It's for the shop next to the school, opposite the library. It smells of fresh bread!"],
  library: ["Take this parcel to the library.", "These books are for the place where you can borrow books.", "It's for the quiet building opposite the bakery, next to the hospital."],
  cinema: ["Take this parcel to the cinema.", "This new film is for the place where people watch films.", "Walk past the park to the end of the street. It's the building where people watch films."],
  police: ["Take this parcel to the police station.", "This parcel is for the police officer.", "It's for the building behind the post office, where the police officers work."]
};
// tools/tts_harvest.py nạp mọi file chương và đọc DINO_TTS để tạo sẵn tiếng
(globalThis.DINO_TTS = globalThis.DINO_TTS || []).push(...Object.values(PARCEL).flat());
DinoCh(7, G => {
  const $ = s => document.querySelector(s);
  const parcelText = p => { const t = PARCEL[p.parcel]; return t ? t[{ starters: 0, movers: 1 }[p.lv || G.LK] ?? 2] : ''; };
  // hộp bưu kiện trên lưng khủng long (p.box: nhóm 3D, không lưu; p.parcel: tên nơi nhận, đi trong khóa `pc` của tin 'me')
  const parcelVis = p => {
    const { THREE, mesh } = G;
    if (!p.box) { p.box = new THREE.Group(); mesh(new THREE.BoxGeometry(.8, .6, .6), 0xc9a26b, 0, 0, 0, p.box); mesh(new THREE.BoxGeometry(.82, .08, .62), 0xe63946, 0, .12, 0, p.box); }
    if (p.box.parent !== p.d.b) p.d.b.add(p.box); p.box.position.set(0, p.d.back.y + .45, p.d.back.z); p.box.visible = !!p.parcel; p.box.children.forEach(m => m.visible = !!p.parcel);
  };
  // khung "Bưu kiện của bạn" (#tmap)
  const postUpd = force => {
    const { started, NET, P, shells, goalN, SFX, say } = G, box = $('#tmap'); if (!started) { box.hidden = true; return; }
    const ps = (NET.role ? [P[NET.me]] : P.filter(p => !p.off)); box.hidden = shells >= goalN(); $('#tmT').textContent = 'Bưu kiện của bạn'; $('#tmN').textContent = Math.min(shells, goalN()) + '/' + goalN() + ' đã giao';
    const L = $('#tmL'), sig = ps.map(p => p.i + ':' + p.parcel).join('|'); if (sig === box.dataset.sig && !force) return; box.dataset.sig = sig; L.innerHTML = '';
    ps.forEach(p => {
      const t = p.parcel ? parcelText(p) : 'Chưa có bưu kiện. Ra post office để lấy nhé.', r = document.createElement('p'), w = document.createElement('i'), tx = document.createElement('span'); w.textContent = p.name; tx.textContent = t; if (ps.length > 1) r.append(w); r.append(tx);
      if (p.parcel) { const b = document.createElement('button'); b.textContent = 'Nghe'; b.onclick = () => { SFX.init(); say(t); }; r.append(b); } L.appendChild(r);
    });
  };
  return {
    intro: 'Ra bưu điện lấy bưu kiện, đọc địa chỉ rồi giao đúng nhà!',
    lmk: { post: { x: 0, z: -16, n: 'post office', h: 6 }, school: { x: -24, z: 2, n: 'school', h: 6.5 }, hospital: { x: 22, z: 2, n: 'hospital', h: 7 }, bakery: { x: -22, z: 20, n: 'bakery', h: 5.5 }, library: { x: 22, z: 20, n: 'library', h: 6.5 }, cinema: { x: 2, z: 34, n: 'cinema', h: 6.5 }, police: { x: -6, z: -31, n: 'police station', h: 6 } },
    // màu tán cây, màu bụi cỏ, [số cây, bán kính trống ở giữa], [tỉ lệ thảm cỏ, bán kính], loài thú nhỏ
    tone: [.1, .2, .5, .1, .6, .1, .3, .1],
    tuft: 0x9a9a5a,
    trees: [48, 6],
    grass: [.5, 82],
    crit: ['chick', 'mouse', 'rabbit', 'beetle', 'chick', 'mouse', 'frog'],
    decor() { /* phố xa: dãy nhà nhiều màu quanh thị trấn, cột đèn */
      const { THREE, mesh, S, scene, hAt, rnd, freeSpot, solids, WR } = G, bc = [0xf2a65a, 0x7ec4cf, 0xf7d36b, 0xe57a8a, 0x9b8ce0, 0xffffff, 0x8fd16a];
      for (let n = 0, K = 70 * G.ISLK | 0; n < K; n++) { // dãy nhà quanh thị trấn theo chu vi
        G.RS = n >= 70; const a = n / K * 6.283 + rnd() * .05, d = WR + 10 + rnd() * 30, x = Math.cos(a) * d, z = Math.sin(a) * d, w = 4 + rnd() * 5, h = 5 + rnd() * 16, y = hAt(x, z);
        const b = mesh(new THREE.BoxGeometry(w, h, w), bc[n % bc.length], x, y + h / 2 - 1, z, scene); b.rotation.y = -a; b.castShadow = false;
        const rf = mesh(new THREE.ConeGeometry(w * .75, 2.4, 4), [0xc0392b, 0x2f6fd6, 0x6b4a2a][n % 3], x, y + h - 1 + 1.2, z, scene); rf.rotation.y = -a + Math.PI / 4; rf.castShadow = false;
      }
      G.RS = 0;
      for (let n = 0, N = 18 * G.AK | 0; n < N; n++) { // 18 cột đèn đầu giữ chỗ cũ
        G.RS = n >= 18; const q = n < 18 ? freeSpot(10, G.WR0 - 6, .6) : freeSpot(G.WR0 - 6, WR - 6, .6); if (!q) continue; const [x, z] = q, y = hAt(x, z); mesh(new THREE.CylinderGeometry(.08, .12, 3.4, 6), 0x2b3440, x, y + 1.7, z, scene);
        mesh(S(.32, 10, 8), 0xfff2b0, x, y + 3.5, z, scene, { emissive: 0xffd060, emissiveIntensity: .6 }); solids.push({ x, z, r: .3 });
      }
      G.RS = 0;
    },
    castleAt: [0, 9],
    castle(g, add, T) { /* đài phun nước giữa thị trấn, hiện dần theo số bưu kiện đã giao */
      const { THREE, mesh, S } = G;
      add(mesh(new THREE.CylinderGeometry(1.6, 1.8, .6, 16), 0xd8d0c0, 0, .3, 0, g)); { const t = T(); mesh(new THREE.CylinderGeometry(1.2, 1.2, .1, 16), 0x4aa8ff, 0, .62, 0, t, { roughness: .1 }); add(t); }
      { const t = T(); mesh(new THREE.CylinderGeometry(.18, .25, 1.6, 8), 0xd8d0c0, 0, 1.4, 0, t); add(t); } { const t = T(); mesh(S(.5, 12, 8), 0xd8d0c0, 0, 2.3, 0, t); add(t); }
      { const t = T(); for (let k = 0; k < 6; k++) { const a = k * 1.05; mesh(S(.25, 8, 6), [0xff6b8a, 0xffd23f, 0xb99cff][k % 3], Math.cos(a) * 2.3, .3, Math.sin(a) * 2.3, t); } add(t); }
      { const t = T(); mesh(new THREE.ConeGeometry(.35, .7, 8), 0xffd23f, 0, 3, 0, t, { emissive: 0xffc83d, emissiveIntensity: .6 }); add(t); }
    },
    build() { /* đường, bưu điện và 6 nhà nhận hàng, dân làng đứng cạnh mỗi nhà */
      const { THREE, mesh, S, scene, hAt, solids, G0, faceC, villager, V2CH, v2House, BLDG, mergeStatic } = G, L = G.LMK, road = new THREE.MeshStandardMaterial({ color: 0x6b6f74, roughness: .95 });
      const rd = (x, z, w, l) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, l), road); m.rotation.x = -Math.PI / 2; m.position.set(x, hAt(x, z) + .05, z); m.receiveShadow = true; scene.add(m); };
      rd(0, 9, 6, 54); rd(0, -2, 50, 5); rd(0, 20, 50, 5); rd(-3, -24, 5, 12);
      const T0 = scene.children.length; /* v2: gộp nhà cửa thị trấn sau khi dựng (mergeStatic cuối khối) */
      const bld = (k, w, h, d, wc, rc, extra) => {
        const S2 = L[k], g = G0(S2.x, S2.z, faceC(S2.x, S2.z));
        if (V2CH) v2House(g, w, h, d, wc, rc);
        else {
          mesh(new THREE.BoxGeometry(w, h, d), wc, 0, h / 2, 0, g); mesh(new THREE.BoxGeometry(w + .4, .4, d + .4), rc, 0, h + .2, 0, g);
          mesh(new THREE.BoxGeometry(1.2, 1.9, .1), 0x5a3a22, 0, .95, d / 2 + .02, g); for (const x of [-w / 3, w / 3]) mesh(new THREE.BoxGeometry(.9, .8, .08), 0xbfe6ff, x, h * .62, d / 2 + .03, g, { emissive: 0x335566, emissiveIntensity: .2 });
        }
        if (extra) extra(g, w, h, d); solids.push({ x: S2.x, z: S2.z, r: Math.max(w, d) / 2 + .3 });
      };
      bld('post', 5, 3.4, 4, 0xffd23f, 0xe63946, (g, w, h, d) => { mesh(new THREE.BoxGeometry(.6, 1.1, .6), 0xe63946, w / 2 + .8, .55, d / 2, g); });
      bld('school', 7, 3.8, 4.5, 0xf4b27a, 0x8b3a2a, (g, w, h) => { mesh(new THREE.BoxGeometry(1.2, 1.4, 1.2), 0xf4b27a, 0, h + 1, 0, g); mesh(new THREE.ConeGeometry(.5, .8, 8), 0xffc83d, 0, h + 2.1, 0, g); });
      bld('hospital', 6.5, 4.4, 4.5, 0xffffff, 0x7fc8ff, (g, w, h, d) => { mesh(new THREE.BoxGeometry(1.4, .4, .06), 0xe63946, 0, h - .6, d / 2 + .05, g); mesh(new THREE.BoxGeometry(.4, 1.4, .06), 0xe63946, 0, h - .6, d / 2 + .06, g); });
      bld('bakery', 4.6, 3, 4, 0xffe0c2, 0xd9733a, (g, w, h, d) => { mesh(new THREE.CylinderGeometry(.25, .3, 1.2, 8), 0x8a4a2a, w / 3, h + .8, 0, g); mesh(S(.35, 10, 6), 0xe0b060, -w / 3, h * .62, d / 2 + .3, g).scale.set(1.5, .7, .8); });
      bld('library', 6, 3.8, 4.5, 0xb5c7e8, 0x3a4f8a, (g, w, h, d) => { for (const x of [-2, -.7, .7, 2]) mesh(new THREE.CylinderGeometry(.2, .2, h, 10), 0xffffff, x, h / 2, d / 2 + .5, g); });
      bld('cinema', 6.5, 4, 4.5, 0x8e44ad, 0x2b1a3a, (g, w, h, d) => { mesh(new THREE.BoxGeometry(4, 1, .1), 0xffd23f, 0, h - .7, d / 2 + .06, g, { emissive: 0xffd23f, emissiveIntensity: .5 }); });
      bld('police', 5, 3.4, 4, 0x3a5a9e, 0x1f2f55, (g, w, h) => { mesh(S(.25, 10, 8), 0x5aa0ff, 0, h + .6, 0, g, { emissive: 0x5aa0ff, emissiveIntensity: .8 }); });
      for (const k in L) { const S2 = L[k], a = faceC(S2.x, S2.z), r = Math.hypot(S2.x, S2.z) > 0 ? 3.8 : 0; villager(S2.x + Math.sin(a) * r + Math.cos(a) * 2.2, S2.z + Math.cos(a) * r - Math.sin(a) * 2.2, [0x9aa08c, 0xd9a3c8, 0x8fb3d9, 0xc9a26b][G.vils.length % 4]); }
      /* v2: chỉ gộp các nhà (mái, tường, cửa: hơn 100 mesh -> vài draw call); dân làng, đường giữ nguyên */
      if (V2CH) { const T1 = scene.children.length, oth = scene.children.slice(T0, T1).filter(o => !BLDG.includes(o) && !o.userData.dyn); oth.forEach(o => o.userData.dyn = 1); mergeStatic(T0, T1); oth.forEach(o => delete o.userData.dyn); }
      $('#tmT').textContent = 'Bưu kiện của bạn';
    },
    tick() { G.P.forEach(p => { if (p.box) p.box.visible = !p.off; }); },
    mapUpd: postUpd,
    // tin 'me' của người chơi khác: khóa `pc` là bưu kiện người đó đang cầm (như bản cũ)
    peer(p, m) { if (m.pc != null && (m.pc || null) !== (p.parcel || null)) { p.parcel = m.pc || null; parcelVis(p); } },
    cand(p, q) {
      const { LMK, hAt } = G;
      for (const k in LMK) { const L = LMK[k]; if (Math.hypot(q.x - L.x, q.z - L.z) < 5.2) return { type: k === 'post' ? 'pickup' : 'deliver', pos: { x: L.x, y: hAt(L.x, L.z), z: L.z }, o: k, lbl: k === 'post' ? 'Lấy bưu kiện' : 'Giao hàng' }; }
    },
    act(p, c) {
      const { shells, goalN, toast, ask, makeQ, SFX, panOf, FX, world, track, LK } = G;
      if (c.type === 'pickup') {
        if (shells >= goalN()) { toast('Hết bưu kiện rồi. Cảm ơn bạn!', p.i); return true; } if (p.parcel) { toast('Bạn đang cầm một bưu kiện. Giao xong rồi lấy cái mới nhé!', p.i); return true; }
        ask(p, makeQ('v', p), ok => { if (!ok) { toast('Bác bưu tá chưa đưa hàng. Thử lại nhé!', p.i); return; } const ks = Object.keys(PARCEL).filter(k => k !== p.lastParcel); p.parcel = ks[Math.random() * ks.length | 0]; p.lastParcel = p.parcel; parcelVis(p); SFX.pop(panOf(c.pos)); toast(p.name + ' nhận bưu kiện. Đọc địa chỉ rồi đi giao nhé!', p.i); postUpd(true); });
      }
      else if (c.type === 'deliver') {
        if (!p.parcel) { toast('Ra bưu điện (post office) lấy bưu kiện trước nhé!', p.i); return true; }
        track(p, 'Đọc địa chỉ', 'post-' + (p.lv || LK) + '-' + p.parcel, parcelText(p), c.o === p.parcel);
        if (c.o !== p.parcel) { SFX.bad(); G.cheer(p, false); toast('Không phải nhà này. Đọc lại địa chỉ nhé!', p.i); return true; } G.cheer(p, true); p.parcel = null; parcelVis(p); SFX.good(); FX.sparkle(c.pos.x, c.pos.y + 1, c.pos.z); world('post', G.shells, p.i); postUpd(true);
      }
      else return false;
      return true;
    },
    world(k, i, p) {
      if (k !== 'post') return undefined;
      const { has, floatText, castleUpd, toast, goalN } = G;
      if (i !== G.shells) return true; G.shells++; p.stars += has(p, 'postcap') ? 30 : 20; floatText(p.d.g.position, '+20 sao', '#ffd23f', p.i); castleUpd(); toast(p.name + ' giao hàng đúng nhà! ' + Math.min(G.shells, goalN()) + '/' + goalN());
      return true;
    },
    guide(p) { const L = G.LMK; return [p.parcel && L[p.parcel] ? L[p.parcel] : L.post]; },
  };
});
