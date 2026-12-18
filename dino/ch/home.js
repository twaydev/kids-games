/* Tổ riêng của bé (mở bằng ?home=1, nút "Tổ của tôi" ở màn hình chính). Nền là chương 1 nhưng đảo nhỏ (bán kính 26):
   không con mồi, bụi quả, tổ trứng, rương hay con mồi lớn, không có nhiệm vụ chương, chỉ chơi một người.
   - Nhà khủng long con: các bé khủng long nở theo bé ở các chương (game.js ghi hàng chờ dinoNestQ:<mã> khi xong chương)
     về đây ở. Tối đa 30 con. Một con vẽ đủ khớp tốn ~19 draw call, nên chỉ vài con gần bé nhất được vẽ đủ (Thấp 2, Cao 4),
     các con khác dùng bản một mesh (farLod, 1 draw call); cùng lúc hiện 4 con (Thấp) hoặc 6 con (Cao), các con khác ngủ
     trong nhà, 40 giây đổi ca một lần. Ngân sách: Thấp ≤150, Cao ≤220 draw call.
   - Kệ trưng đồ: đồ trong túi của bé.
   - Kho ngoài: quả và đá quý tự sinh theo giờ (vườn quả, mỏ đá quý). Bấm "Thu hoạch" thì của về két (an toàn).
     Sau này bạn khác đột kích được kho ngoài, không lấy được két.
   - Công trình (vườn quả, mỏ, két, cổng) lên cấp bằng sao và một câu hỏi, tối đa cấp 3.
   Dữ liệu ở máy chủ (cloud/worker.js, HomeStore): GET/PUT /home/me/<mã>, POST /home/me/<mã>/collect. Của cải do máy chủ
   tính, máy bé không ghi được. Máy giữ bản sao dinoHome:<mã> để mở nhanh và xem được khi mất mạng. */
(function () {
  const API = 'https://sync.tway.dev/home/me/';
  const COST = [30, 60, 100];                         // sao để lên cấp 1, 2, 3
  /* chỗ đặt: [x, z, bán kính chặn]. Camera lúc vào nhìn từ phía +z về phía -z: nhà khủng long con ở phía trước (-z), cửa
     quay về phía bé; cổng ở sau lưng (+z) như lối vào tổ. Hồ nước ở bên trái (-15, -6). */
  const AT = { nursery: [0, -13, 3.6], shelf: [11, -3, 2], yard: [-5, -4, 2.2], orchard: [14, 8, 4], mine: [-13, 9, 3], safe: [7, -12, 1.8], gate: [0, 22, 1] };
  const BN = { orchard: 'Vườn quả', mine: 'Mỏ đá quý', safe: 'Két', gate: 'Cổng tổ' };
  const BFX = { orchard: 'sinh thêm quả', mine: 'sinh đá quý', safe: 'két chứa được nhiều hơn', gate: 'cổng đẹp hơn' };
  const LS = { get(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } } };
  const blank = () => ({ v: 1, name: '', kind: '', col: 0, babies: [], shelf: [], bld: { orchard: 0, mine: 0, safe: 0, gate: 0 }, yard: { fruit: 0, gem: 0 }, bank: { fruit: 0, gem: 0 },
    cap: { yard: { fruit: 30, gem: 0 }, bank: { fruit: 40, gem: 20 } }, rate: { fruit: 2, gem: 0 } });

  DinoCh('home', G => {
    let H = blank(), me = null, at = Date.now(), inited = 0, online = false, busy = 0, putT = 0, refT = 0, tt = 0, sig = '', wseq = 0;
    /* wseq tăng mỗi khi bé đổi tổ trên máy (lên cấp): câu trả lời của request gửi đi trước đó là bản cũ, bỏ qua */
    const kids = [], grp = {};                          // khủng long con đang hiện; nhóm hình của từng công trình
    const code = () => me && me.code;
    /* của cải ở kho ngoài lúc này (máy chủ tính lúc tải, máy cộng thêm theo thời gian để số chạy đều) */
    const yardNow = () => { const h = (Date.now() - at) / 3600000, o = {}; for (const k of ['fruit', 'gem']) o[k] = Math.floor(Math.min(H.cap.yard[k], (H.yard[k] || 0) + (H.rate[k] || 0) * h)) || 0; return o; };
    const cache = () => { if (code()) LS.set('dinoHome:' + code(), H); };
    const queue = () => (code() && LS.get('dinoNestQ:' + code())) || [];

    async function req(path, opt) {
      const ac = new AbortController(), tm = setTimeout(() => ac.abort(), 8000);
      try { const r = await fetch(API + encodeURIComponent(code()) + path, { cache: 'no-store', signal: ac.signal, ...opt }); clearTimeout(tm); return r; } catch (e) { clearTimeout(tm); return null; }
    }
    function take(d) { if (!d || d.v !== 1) return false; H = { ...blank(), ...d }; at = Date.now(); online = true; cache(); return true; }
    /* bản bé muốn lưu: khủng long con (cả hàng chờ), đồ trên kệ, tên và dáng khủng long của bé, cấp công trình */
    const want = () => ({ v: 1, ep: window.DINO_EPOCH || '', name: me.name || '', kind: me.kind || '', col: me.col || 0, babies: H.babies.concat(queue()).slice(-30), shelf: me.items.slice(0, 60), bld: H.bld });
    async function put() {
      if (!code()) return false; clearTimeout(putT); putT = 0;
      const body = want(), q = queue().length, s0 = wseq, r = await req('', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
      if (r && r.ok) { const d = await r.json().catch(() => null); if (s0 !== wseq) { if (q) LS.set('dinoNestQ:' + code(), queue().slice(q)); return false; } if (take(d)) { if (q) LS.set('dinoNestQ:' + code(), queue().slice(q)); sig = JSON.stringify(want()); render(); return true; } }
      else if (r && r.status === 429) putT = setTimeout(put, 11000);
      return false;
    }
    async function load() {
      const c = LS.get('dinoHome:' + code()); if (c && c.v === 1) { H = { ...blank(), ...c }; at = Date.now(); }
      render();
      const s0 = wseq, r = await req(''); if (r && r.ok) { const d = await r.json().catch(() => null); if (s0 === wseq) take(d); }
      if (online) await put();                         // mỗi lần vào tổ ghi một lần: gộp khủng long con trong hàng chờ, đồ mới trên kệ
      render();
      if (!online) G.toast('Chưa nối được máy chủ. Tổ đang hiện bản lưu trên máy, chưa thu hoạch được.');
    }

    /* ---------- Hình 3D: mỗi công trình một nhóm, gộp thành 1 mesh (compactRig), dựng lại khi lên cấp ---------- */
    const box = (w, h, d, c, x, y, z, p) => G.mesh(new G.THREE.BoxGeometry(w, h, d), c, x, y, z, p);
    const cyl = (r0, r1, h, c, x, y, z, p, n = 10) => G.mesh(new G.THREE.CylinderGeometry(r0, r1, h, n), c, x, y, z, p);
    function place(k, make) {
      const { THREE, scene, hAt, V2 } = G, [x, z] = AT[k];
      if (grp[k]) { scene.remove(grp[k]); grp[k].traverse(m => { if (m.isMesh) m.geometry.dispose(); }); }
      const g = new THREE.Group(); g.position.set(x, hAt(x, z), z); make(g, THREE); scene.add(g);
      if (V2 && G.V2CH) V2.compactRig(g, { colors: true });
      grp[k] = g; return g;
    }
    const lv = k => Math.max(0, Math.min(3, H.bld[k] | 0));
    function buildNursery() { place('nursery', (g, T) => {
      cyl(3.2, 3.4, 2.6, 0xc8955a, 0, 1.3, 0, g, 14);                                     // tường gỗ tròn
      const r = G.mesh(new T.ConeGeometry(4, 2.8, 14), 0x6fb04a, 0, 4, 0, g); r.rotation.y = .2; // mái lá
      box(1.6, 1.9, .3, 0x6b4220, 0, .95, 3.2, g);                                         // cửa quay ra sân (phía +z, về phía bé)
      G.mesh(G.S(.5, 10, 8), 0xffd23f, 0, 5.5, 0, g);                                       // núm mái
      for (let i = 0; i < 3; i++) { const e = G.mesh(G.S(.32, 10, 8), [0xf4ecd2, 0xdff1ff, 0xffe1ec][i], -2.2 + i * .6, .35, 3.4, g); e.scale.y = 1.3; } // vỏ trứng bày trước cửa
    }); }
    /* kệ trưng: mỗi món một khối màu (màu theo tên món) trên 3 tầng kệ */
    function buildShelf() { place('shelf', (g) => {
      const wood = 0x9a6a3a; for (const s of [-1, 1]) box(.2, 3, .8, wood, s * 1.9, 1.5, 0, g);
      for (let t = 0; t < 3; t++) box(4, .15, .9, 0xb98550, 0, .5 + t * 1, 0, g);
      g.rotation.y = -Math.PI / 2.4;                                                     // mặt kệ quay vào giữa tổ
      me && me.items.slice(0, 18).forEach((id, i) => {
        let h = 0; for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
        const c = new G.THREE.Color().setHSL((h % 360) / 360, .65, .55).getHex(), t = Math.floor(i / 6), x = -1.5 + (i % 6) * .6;
        const m = h % 3 ? G.mesh(G.S(.22, 10, 8), c, x, .8 + t, 0, g) : box(.36, .36, .36, c, x, .76 + t, 0, g); m.rotation.y = h;
      });
    }); }
    /* kho ngoài: hai giỏ, quả và đá quý chất lên theo số đang có */
    function buildYard() { const y = yardNow(); place('yard', (g, T) => {
      for (const [x, c] of [[-1.1, 0xa8743a], [1.1, 0x8a6a48]]) { cyl(.9, .7, .7, c, x, .35, 0, g, 12); }
      const nf = Math.min(12, Math.ceil(y.fruit / 4)), ng = Math.min(10, Math.ceil(y.gem / 3));
      for (let i = 0; i < nf; i++) { const a = i * 2.4, r = .25 + (i % 3) * .2; G.mesh(G.S(.2, 8, 6), i % 4 ? 0xd8312a : 0xffb020, -1.1 + Math.cos(a) * r, .75 + Math.floor(i / 5) * .25, Math.sin(a) * r, g); }
      for (let i = 0; i < ng; i++) { const a = i * 2.1, r = .2 + (i % 3) * .2, m = G.mesh(new T.OctahedronGeometry(.2, 0), [0x3fd0ff, 0xb46cff, 0x4fe39a][i % 3], 1.1 + Math.cos(a) * r, .8 + Math.floor(i / 4) * .25, Math.sin(a) * r, g, { roughness: .2 }); m.rotation.y = i; }
      box(2.4, .9, .1, 0xf3e4c0, 0, 1.4, -1.1, g);                                          // bảng gỗ
    }); grp.yard.userData.y = y.fruit + ':' + y.gem; }
    /* vườn quả: 1 cây con lúc chưa xây, mỗi cấp thêm 2 cây có quả */
    function buildOrchard() { const L = lv('orchard'); place('orchard', (g, T) => {
      const n = 1 + L * 2;
      for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 + .4, r = n > 1 ? 2.6 : 0, x = Math.cos(a) * r, z = Math.sin(a) * r, s = L ? 1 : .6;
        cyl(.18 * s, .25 * s, 1.6 * s, 0x7a5232, x, .8 * s, z, g, 6);
        G.mesh(new T.IcosahedronGeometry(1.1 * s, 1), 0x4f9e3a, x, 2 * s, z, g);
        if (L) for (let k = 0; k < 5; k++) { const b = k * 1.26; G.mesh(G.S(.16, 8, 6), 0xd8312a, x + Math.cos(b) * .95, 2 + Math.sin(k) * .4, z + Math.sin(b) * .95, g); } }
      if (!L) box(1.4, .5, .1, 0xf3e4c0, 1.4, .9, 0, g);                                    // bảng "chưa xây"
    }); }
    /* mỏ: đống đá, mỗi cấp thêm pha lê */
    function buildMine() { const L = lv('mine'); place('mine', (g, T) => {
      for (const [x, z, r, c] of [[0, 0, 1.8, 0x8f8a80], [1.5, .6, 1.1, 0x7d786e], [-1.4, .4, 1.2, 0x9a958a]]) { const m = G.mesh(new T.DodecahedronGeometry(r, 0), c, x, r * .55, z, g); m.scale.y = .7; }
      for (let i = 0; i < L * 3; i++) { const a = i * 2.2, c = [0x3fd0ff, 0xb46cff, 0x4fe39a][i % 3], m = G.mesh(new T.OctahedronGeometry(.35 + (i % 2) * .15, 0), c, Math.cos(a) * 1.2, 1.4 + (i % 3) * .3, Math.sin(a) * .9, g, { roughness: .2 }); m.scale.y = 1.8; m.rotation.z = Math.cos(a) * .3; }
      if (L) { box(.2, 1.4, .2, 0x6b4220, -2.4, .7, 1.4, g); box(.2, 1.4, .2, 0x6b4220, -1.2, .7, 1.4, g); box(1.5, .2, .3, 0x6b4220, -1.8, 1.4, 1.4, g); } // cửa hầm
    }); }
    /* két: rương sắt, mỗi cấp to hơn và thêm đai vàng */
    function buildSafe() { const L = lv('safe'); place('safe', (g) => {
      const s = 1 + L * .2; box(1.6 * s, 1.1 * s, 1.1 * s, 0x5a6470, 0, .55 * s, 0, g); box(1.7 * s, .3 * s, 1.2 * s, 0x47505a, 0, 1.15 * s, 0, g);
      for (let i = 0; i < L + 1; i++) box(.12, 1.25 * s, 1.15 * s, 0xffc83d, -.6 * s + i * (1.2 * s / Math.max(1, L)), .62 * s, 0, g);
      G.mesh(G.S(.12, 8, 6), 0xffc83d, 0, .7 * s, .58 * s, g);
    }); }
    /* cổng: hai cột, xà ngang; mỗi cấp thêm cờ và đèn */
    function buildGate() { const L = lv('gate'); place('gate', (g) => {
      for (const s of [-1, 1]) { box(.5, 3.6, .5, 0x8a5a2b, s * 2.6, 1.8, 0, g); if (L >= 2) G.mesh(G.S(.3, 10, 8), 0xffd23f, s * 2.6, 3.9, 0, g, { emissive: 0xffb000, emissiveIntensity: .6 }); }
      box(6, .45, .5, 0xa86c34, 0, 3.4, 0, g);
      for (let i = 0; i < L * 2; i++) { const f = box(.04, .9, .55, [0xe63946, 0x3f8fe0, 0xffd23f, 0x5cb85c, 0xb46cff, 0xff8a3d][i], -2 + i * .8, 2.7, 0, g); f.rotation.z = .1; }
    });
      /* biển tên tổ (sprite, không gộp được) */
      if (grp.gate.userData.tag) grp.gate.remove(grp.gate.userData.tag);
      if (me && G.makeTag) { const t = G.makeTag('Tổ của ' + me.name, me.hex || '#fff'); t.position.y = 4.6; t.scale.multiplyScalar(.9); grp.gate.add(t); grp.gate.userData.tag = t; } }
    const BUILD = { orchard: buildOrchard, mine: buildMine, safe: buildSafe, gate: buildGate };

    /* khủng long con: hiện SHOW() con, đi dạo quanh nhà, đổi ca mỗi 40 giây */
    const SHOW = () => G.V2LOD ? 4 : 6, FULL = () => G.V2LOD ? 2 : 4;
    function spawnKids() {
      const { makeDino, COLS, v2Baby, scene, hAt } = G;
      kids.forEach(k => scene.remove(k.d.g)); kids.length = 0;
      const all = H.babies.concat(queue()).slice(-30); if (!all.length) return;
      const n = SHOW(), off = Math.floor(tt / 40) % Math.max(1, Math.ceil(all.length / n)), pick = all.slice(off * n, off * n + n);
      pick.forEach((b, i) => {
        const col = COLS[b.col] ? b.col : 0, d = v2Baby(makeDino(...COLS[col], null, b.kind || 'rex')), a = i / pick.length * 6.28;
        const x = AT.nursery[0] + Math.cos(a) * 5, z = AT.nursery[1] + 6 + Math.sin(a) * 2.5;   // sân trước cửa nhà
        d.g.position.set(x, hAt(x, z), z); d.g.scale.setScalar(Math.max(.3, Math.min(.9, b.s || .35))); scene.add(d.g);
        const L = G.V2 && G.V2CH ? G.V2.farLod(d.g) : null;               // bản một mesh cho con ở xa
        kids.push({ d, L, s: d.g.scale.x, hx: x, hz: z, ph: i * 1.7, dir: a });
      });
    }
    let shown = '';
    function render() {
      if (!G.scene) return;
      const k = JSON.stringify([H.bld, H.babies.length + queue().length, me ? me.items.length : 0, me && me.name]);
      if (k !== shown) { shown = k; buildNursery(); buildShelf(); for (const n in BUILD) BUILD[n](); spawnKids(); }
      buildYard();
    }

    function upgrade(p, k) {
      const L = lv(k); if (L >= 3) { G.toast(BN[k] + ' đã ở cấp cao nhất rồi!', p.i); return; }
      if (!online) { G.toast('Cần có mạng để xây. Thử lại sau nhé!', p.i); return; }
      const c = COST[L]; if (p.stars < c) { G.toast('Cần ' + c + ' sao để ' + (L ? 'nâng cấp ' : 'xây ') + BN[k] + '. Bạn đang có ' + p.stars + ' sao.', p.i); return; }
      G.ask(p, G.makeQ('v', p), ok => {
        if (!ok) { G.toast('Chưa đúng. Thử lại để xây nhé!', p.i); return; }
        p.stars -= c; wseq++; H.bld = { ...H.bld, [k]: L + 1 }; G.floatText(p.d.g.position, '-' + c + ' sao', '#ffd23f', p.i);
        const q = grp[k].position; G.FX.sparkle(q.x, q.y + 2, q.z); G.SFX.good();
        G.toast(BN[k] + ' lên cấp ' + (L + 1) + ': ' + BFX[k] + '!', p.i); G.saveAll(true); render(); put();
      });
    }
    async function collect(p) {
      if (busy) return; if (!online) { G.toast('Cần có mạng để thu hoạch. Thử lại sau nhé!', p.i); return; }
      busy = 1; const r = await req('/collect', { method: 'POST' }); busy = 0; wseq++;
      const d = r && r.ok ? await r.json().catch(() => null) : null;
      if (!d || !take(d)) { G.toast('Chưa thu hoạch được. Thử lại sau nhé!', p.i); return; }
      const g = d.got || {}; render();
      if (!g.fruit && !g.gem) { G.toast(H.yard.fruit || H.yard.gem ? 'Két đầy rồi! Nâng cấp Két để chứa thêm.' : 'Kho ngoài chưa có gì. Quả và đá quý mọc thêm mỗi giờ, quay lại sau nhé!', p.i); return; }
      const q = grp.yard.position; G.FX.sparkle(q.x, q.y + 1, q.z); G.SFX.good();
      G.floatText(p.d.g.position, '+' + (g.fruit || 0) + ' 🍎' + (g.gem ? ' +' + g.gem + ' 💎' : ''), '#ffd23f', p.i);
      G.toast('Thu được ' + (g.fruit || 0) + ' quả' + (g.gem ? ' và ' + g.gem + ' đá quý' : '') + '. Két có ' + H.bank.fruit + ' quả, ' + H.bank.gem + ' đá quý.', p.i);
    }

    return {
      intro: 'Đây là Tổ của bạn! Thu hoạch quả, xây vườn và mỏ bằng sao, thăm các bé khủng long con.',
      wr: 26, islk: 1, nprey: 0, nbush: 0, nchest: 0, nests: [], noBig: 1,
      lake: { x: -15, z: -6, r: 4, shore: 6 },
      slots: Object.fromEntries(Object.entries(AT).map(([k, v]) => [k, [v[0], v[1], v[2] + 3]])),
      trees: [14, 12], flowers: 360,
      build() {
        const { solids } = G;
        for (const k in AT) if (k !== 'gate') solids.push({ x: AT[k][0], z: AT[k][1], r: AT[k][2] });
        for (const s of [-1, 1]) solids.push({ x: s * 2.6, z: AT.gate[1], r: .5 });
        render();
      },
      tick(dt) {
        tt += dt; const { P, started, hAt, turn, animDino } = G;
        if (!inited && started && P[0] && P[0].code) { inited = 1; me = P[0]; load(); }
        if (inited && (refT -= dt) <= 0) { refT = 60; if (online) { const s0 = wseq; req('').then(r => r && r.ok ? r.json() : null).then(d => { if (d && s0 === wseq) { take(d); render(); } }).catch(() => { }); } }
        if (grp.yard && grp.yard.userData.y !== (y => y.fruit + ':' + y.gem)(yardNow())) buildYard();
        if (me && sig && JSON.stringify(want()) !== sig && !putT) putT = setTimeout(() => { putT = 0; put(); }, 1500);   // đồ mới, đổi tên/khủng long: gửi lại
        if (Math.floor(tt / 40) !== Math.floor((tt - dt) / 40) && H.babies.length + queue().length > SHOW()) spawnKids();
        /* vẽ đủ khớp cho FULL() con gần bé nhất, các con khác dùng bản một mesh */
        if (me && kids.length) { const q = me.d.g.position; kids.map(k => [Math.hypot(k.d.g.position.x - q.x, k.d.g.position.z - q.z), k]).sort((a, b) => a[0] - b[0])
          .forEach(([dd, k], i) => { if (!k.L) return; const full = i < FULL() && dd < 16; k.L.hi.visible = full; k.L.lo.visible = !full; k.full = full; }); }
        kids.forEach(k => {
          const g = k.d.g.position; k.ph += dt; if (Math.sin(k.ph * .7) > .2) k.dir += (Math.random() - .5) * dt * 2;
          const tx = k.hx + Math.cos(k.dir) * 2, tz = k.hz + Math.sin(k.dir) * 2, dx = tx - g.x, dz = tz - g.z, d = Math.hypot(dx, dz), sp = d > .3 ? 1.2 : 0;
          if (sp) { g.x += dx / d * sp * dt; g.z += dz / d * sp * dt; turn(k.d.g, Math.atan2(dx, dz), Math.min(1, dt * 4)); }
          g.y = hAt(g.x, g.z); if (k.full !== false) animDino(k.d, sp / 1.5, dt);
        });
      },
      cand(p, q, k) {
        const near = (n, r) => Math.hypot(q.x - AT[n][0], q.z - AT[n][1]) < (AT[n][2] + r) * k, pos = n => grp[n] ? grp[n].position : { x: AT[n][0], y: 0, z: AT[n][1] };
        if (near('yard', 2.4)) { const y = yardNow(); return { type: 'h_yard', pos: pos('yard'), lbl: 'Thu hoạch (' + y.fruit + ' 🍎' + (y.gem ? ', ' + y.gem + ' 💎' : '') + ')' }; }
        if (near('shelf', 2.4)) return { type: 'h_shelf', pos: pos('shelf'), lbl: 'Xem kệ đồ' };
        if (near('nursery', 2.6)) return { type: 'h_kids', pos: pos('nursery'), lbl: 'Thăm khủng long con' };
        for (const n in BUILD) if (near(n, 2.6)) { const L = lv(n); return { type: 'h_up', o: n, pos: pos(n), lbl: L >= 3 ? BN[n] + ' cấp 3' : (L ? 'Nâng ' : 'Xây ') + BN[n] + ' (' + COST[L] + ' sao)' }; }
      },
      act(p, c) {
        if (c.type === 'h_yard') collect(p);
        else if (c.type === 'h_up') upgrade(p, c.o);
        else if (c.type === 'h_shelf') {
          const n = p.items.map(id => (G.ITEMS.find(it => it.id === id) || {}).n).filter(Boolean);
          G.toast(n.length ? 'Kệ có ' + n.length + ' món: ' + n.slice(0, 6).join(', ') + (n.length > 6 ? '…' : '') : 'Kệ còn trống. Mở rương, xong chương để có đồ nhé!', p.i);
        } else if (c.type === 'h_kids') {
          const n = H.babies.length + queue().length;
          if (!n) G.toast('Chưa có khủng long con. Xong một chương thì các bé nở theo bạn sẽ về đây ở!', p.i);
          else { kids.forEach(k => { k.d.roar = .8; }); G.SFX.roar(0, true); G.toast('Tổ có ' + n + ' khủng long con' + (n > kids.length ? ' (' + kids.length + ' bé đang chơi, các bé khác ngủ trong nhà)' : '') + '.', p.i); }
        } else return false;
        return true;
      },
      hud() { const y = yardNow(), n = Math.min(30, H.babies.length + queue().length); return n + '/30 khủng long con · 🍎 ' + (H.bank.fruit + y.fruit) + ' · 💎 ' + (H.bank.gem + y.gem); },
      misT() { return 'Tổ của ' + (me ? me.name : 'bạn'); },
      done() { return false; },
      guide() { const y = yardNow(); const n = y.fruit >= 5 || y.gem >= 2 ? 'yard' : 'nursery'; return [{ x: AT[n][0], z: AT[n][1] }]; },
      guideMsg: 'Đi tới kho ngoài để thu hoạch nhé!',
      dbg: () => ({ H, online, kids: kids.length, full: kids.filter(k => k.full !== false).length, at: AT, yard: yardNow(), q: queue().length, redraw() { shown = ''; render(); } }),   // cho test E2E và chụp ảnh
    };
  });
})();
