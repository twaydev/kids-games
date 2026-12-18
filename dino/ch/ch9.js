/* Chương 9: Đảo Bay trên mây. Đi khinh khí cầu (câu kế hoạch, có khi thêm câu hướng gió) tới 4 đảo nhỏ quanh đảo chính,
   lấy 4 mảnh sao cho đài quan sát.
   Dời nguyên từ game.js, giữ đúng luật, số sao, thứ tự gọi rnd(). Phần dùng chung vẫn ở lõi: danh sách đảo nổi ISL
   (lõi dựng địa hình, giữ bé trên đảo và makeFlyQ mà chương 10 ôn lại đều đọc nó, lấy từ móc `isl`), cờ FLG trong khóa
   `fl` của bản lưu/tin online (dùng chung với chương 8) và tin thế giới 'flag'. */
DinoCh(9, G => {
  // Đảo 0 là đảo chính, 4 đảo nhỏ bay ở 4 góc
  const ISL = [{ x: 0, z: 0, r: 61, n: '' }, { x: 62, z: 62, r: 13, n: 'moon island' }, { x: -62, z: 62, r: 13, n: 'star island' }, { x: -62, z: -62, r: 13, n: 'rainbow island' }, { x: 62, z: -62, r: 13, n: 'sun island' }];
  const skyStars = [], balloons = [], DOCKS = [];
  const DIRS = ['north', 'east', 'south', 'west'];
  function makeWindQ(p) {
    const lv = p.lv || G.LK, i = Math.random() * 4 | 0, from = DIRS[i], to = DIRS[(i + 2) % 4];
    const q = lv === 'movers' ? 'The wind is blowing from the ' + from + '. Which way will the balloon fly?' : 'The wind is coming from the ' + from + ', so the balloon will move in the opposite direction. Where will it go?';
    return { id: 'wind-' + lv + '-' + from, label: q + ' → ' + to, tag: 'Hướng gió', q, opts: G.shuffle(DIRS.slice()), ans: to, say: q, time: 30 };
  }
  // Bay khinh khí cầu từ bến c.o (0: bến đảo chính)
  function fly(p, c) {
    const { FLG, FX, SFX, hAt, babies, LAY, CS, toast, has, ask, makeFlyQ, LK } = G;
    const home = c.o === 0, to = home ? ISL.findIndex((I, k) => k > 0 && !FLG[k - 1]) : 0, dest = to > 0 ? to : home ? 1 + (Math.random() * 4 | 0) : 0;
    const go2 = () => {
      const I = ISL[dest], D = DOCKS[dest], g = p.d.g.position, a = Math.atan2(I.x - D.x, I.z - D.z), tx = D.x + Math.sin(a) * 3, tz = D.z + Math.cos(a) * 3; FX.dust(g.x, g.y, g.z, 10); SFX.good();
      g.set(tx, hAt(tx, tz), tz); babies.filter(b => b.par === p).forEach((b, k) => b.d.g.position.set(tx - 1 - k, hAt(tx - 1 - k, tz - 1), tz - 1)); if (LAY.split ? CS[p.i] : CS[0]) (LAY.split ? CS[p.i] : CS[0]).T.copy(g);
      FX.sparkle(tx, g.y + 1, tz); toast(p.name + (dest ? ' bay tới ' + ISL[dest].n + '!' : ' bay về đảo chính!'), p.i);
    };
    if (has(p, 'wings')) { go2(); return; }
    const fq = () => ask(p, makeFlyQ(p, dest), ok => { if (ok) go2(); else toast('Khinh khí cầu chưa bay được. Thử lại nhé!', p.i); });
    if ((p.lv || LK) !== 'starters' && Math.random() < .5) { toast('Gió đổi chiều! Chọn đúng hướng bay trước nhé.', p.i); ask(p, makeWindQ(p), ok => { if (ok) setTimeout(fq, 350); else toast('Sai hướng gió, khinh khí cầu quay về. Thử lại nhé!', p.i); }); } else fq();
  }
  return {
    intro: 'Đi khinh khí cầu tới các đảo nhỏ, lấy 4 mảnh sao cho đài quan sát!',
    lmk: { dock: { x: 9, z: -14, n: 'balloon', h: 6.5 } },
    isl: ISL, wr: 60, flags: 4, // đảo nổi, bán kính đảo chính, số mảnh sao (cờ trong khóa `fl`)
    noFar: 1, clouds: 22,     // không núi lửa, núi xa, rừng xa; 22 đám mây trên trời
    crit: ['parrot', 'rabbit', 'chick', 'parrot', 'frog', 'beetle', 'rabbit'],
    look() { /* trời hồng nhạt, sương xa */
      const { scene, sky } = G; scene.fog.color.set(0xf3e6f2); scene.fog.near = 70; scene.fog.far = 230; const U = sky.material.uniforms; U.mid.value.set(0xf5d9ec); U.bot.value.set(0xffffff); U.top.value.set(0x7fb2ff);
    },
    wxLook() { /* trời đêm tím cho trăng sao */
      const { scene, sky } = G, U = sky.material.uniforms; U.top.value.set(0x262b72); U.mid.value.set(0xc9a8e6); U.bot.value.set(0xffe4f2); scene.fog.color.set(0xeedcf2);
    },
    castle(g, add, T) { /* đài quan sát sao, hiện dần theo số mảnh sao */
      const { THREE, mesh } = G;
      add(mesh(new THREE.CylinderGeometry(1.9, 2.1, 1.8, 18), 0xf4ecdc, 0, .9, 0, g)); { const c = mesh(new THREE.SphereGeometry(1.8, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), 0xb5c7e8, 0, 1.8, 0, g, { metalness: .4, roughness: .3 }); add(c); }
      { const t = T(); const tl = mesh(new THREE.CylinderGeometry(.25, .4, 2.4, 10), 0x5a6a8a, .6, 3.2, 0, t); tl.rotation.z = -.7; add(t); } { const t = T(); mesh(new THREE.OctahedronGeometry(.6, 0), 0xffd23f, 0, 4.4, 0, t, { emissive: 0xffc83d, emissiveIntensity: 1 }); add(t); }
    },
    build() { /* biển mây, cầu vồng, cây và mảnh sao trên các đảo nhỏ, bến khinh khí cầu */
      const { THREE, V2, V2CH, scene, mesh, S, jit, tree, makeTag, hAt, G0, solids, WR, LMK } = G;
      const sea = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xf2e6f5, emissiveIntensity: .55, roughness: 1 })); sea.rotation.x = -Math.PI / 2; sea.position.y = -14; scene.add(sea);
      for (let k = 0; k < 40; k++) {
        const g = new THREE.Group(), a = Math.random() * 6.28, d = WR + 10 + Math.random() * 120; for (let i = 0; i < 5; i++) { const c = mesh(jit(new THREE.IcosahedronGeometry(1, 1), .1), 0xffffff, i * 2.4 - 5, Math.random(), Math.random() * 2, g, { roughness: 1, emissive: 0xf0e8f5, emissiveIntensity: .35 }); c.scale.setScalar(2.5 + Math.random() * 2); c.castShadow = false; }
        g.position.set(Math.cos(a) * d, -8 + Math.random() * 5, Math.sin(a) * d); if (V2CH) V2.mergeGroup(g, g.children[0].material); scene.add(g);
      }
      const RB = [0xff4a4a, 0xff9a3d, 0xffd23f, 0x5ad06a, 0x4aa8ff, 0x8e6aff];
      for (let i = 1; i < ISL.length; i++) {
        const I = ISL[i], len = Math.hypot(I.x, I.z) - WR - I.r + 10, g = new THREE.Group(); g.position.set(I.x * .775, -1.5, I.z * .775); g.rotation.y = Math.atan2(I.x, I.z) - Math.PI / 2;
        RB.forEach((c, k) => { const t = new THREE.Mesh(new THREE.TorusGeometry(len / 2 + k * .6, .32, 8, 40, Math.PI), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: .8 })); g.add(t); }); if (V2CH) V2.mergeGroup(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: .8 })); scene.add(g);
        for (let k = 0; k < 4; k++) { const a = k * 1.7, x = I.x + Math.cos(a) * 7, z = I.z + Math.sin(a) * 7; tree(x, z); }
        const st = new THREE.Mesh(new THREE.OctahedronGeometry(.8, 0), new THREE.MeshStandardMaterial({ color: 0xffd23f, emissive: 0xffc83d, emissiveIntensity: 1, metalness: .3, roughness: .3 })); st.position.set(I.x, hAt(I.x, I.z) + 2, I.z); scene.add(st); skyStars.push(st);
        mesh(new THREE.CylinderGeometry(.6, .8, 1, 10), 0xffffff, I.x, hAt(I.x, I.z) + .5, I.z, scene);
        const sp = makeTag(I.n, '#ffe9a8', false); sp.scale.multiplyScalar(.8); sp.position.set(I.x, hAt(I.x, I.z) + 4.4, I.z); scene.add(sp);
      }
      ISL.forEach((I, i) => {
        const D = i ? { x: I.x - Math.sign(I.x) * 8, z: I.z - Math.sign(I.z) * 3 } : LMK.dock; DOCKS.push(D); const g = G0(D.x, D.z); const bl = new THREE.Group(); g.add(bl);
        const env = mesh(S(1.6, 18, 14), [0xe63946, 0x4aa8ff, 0xffc83d, 0x8e6aff, 0x5ad06a][i], 0, 4.2, 0, bl); env.scale.y = 1.15; for (let k = 0; k < 6; k++) { const st = mesh(new THREE.TorusGeometry(1.62, .06, 6, 24), 0xffffff, 0, 4.2, 0, bl); st.rotation.set(Math.PI / 2, 0, 0); st.rotation.y = k * .52; st.rotation.x = 0; st.rotation.z = 0; st.rotation.y = k * Math.PI / 6; st.scale.y = 1.15; }
        mesh(new THREE.BoxGeometry(1.1, .7, 1.1), 0x8b5a2b, 0, 1.6, 0, bl); for (const [x, z] of [[-.45, -.45], [.45, -.45], [-.45, .45], [.45, .45]]) mesh(new THREE.CylinderGeometry(.02, .02, 1.6, 4), 0x6b4a2a, x, 2.6, z, bl); balloons.push(bl); solids.push({ x: D.x, z: D.z, r: .9 });
      });
      // bản cũ xóa chữ tiêu đề khung #tmap ở chương này (khung vẫn ẩn)
      const tm = document.getElementById('tmT'); if (tm) tm.textContent = '';
    },
    tick(dt) {
      const { tSec, hAt } = G;
      balloons.forEach((b, i) => { b.position.y = .4 + .35 * Math.sin(tSec * 1.2 + i); }); skyStars.forEach((s, i) => { s.rotation.y += dt * 1.5; s.position.y = hAt(ISL[i + 1].x, ISL[i + 1].z) + 2 + .25 * Math.sin(tSec * 2 + i); });
    },
    // mảnh sao i đã lấy: ẩn đi (fx: có lấp lánh)
    flagVis(i, fx) { const s = skyStars[i]; if (s) { s.visible = false; if (fx) { const I = ISL[i + 1], { FX, hAt } = G; FX.sparkle(I.x, hAt(I.x, I.z) + 1, I.z); } } },
    cand(p, q) {
      const { hAt, FLG } = G;
      for (let i = 0; i < DOCKS.length; i++) { const D = DOCKS[i]; if (Math.hypot(q.x - D.x, q.z - D.z) < 4.2) return { type: 'fly', pos: { x: D.x, y: hAt(D.x, D.z), z: D.z }, o: i, lbl: 'Bay khinh khí cầu' }; }
      for (let i = 1; i < ISL.length; i++) { const I = ISL[i]; if (!FLG[i - 1] && Math.hypot(q.x - I.x, q.z - I.z) < 3.6) return { type: 'skystar', pos: { x: I.x, y: hAt(I.x, I.z), z: I.z }, o: i - 1, lbl: 'Lấy mảnh sao' }; }
    },
    act(p, c) {
      const { ask, makeQ, world, toast } = G;
      if (c.type === 'fly') fly(p, c);
      else if (c.type === 'skystar') { const i = c.o; ask(p, makeQ(Math.random() < .5 ? 'v' : 'r', p), ok => { if (ok) world('flag', i, p.i); else toast('Mảnh sao trượt mất. Thử lại nhé!', p.i); }); }
      else return false;
      return true;
    },
    guide() { const { FLG } = G, L = []; for (let i = 1; i < ISL.length; i++) if (!FLG[i - 1]) L.push(ISL[i]); return L; },
  };
});
