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
   - Cho khủng long con ăn (ở nhà khủng long con): trả lời đúng một câu thì tốn 5 quả trong két, bé lớn thêm (tới khi lớn hẳn).
   - Quầy trang trí: hàng rào, đèn lồng, cờ lớn, sơn mái nhà; trả bằng quả/đá quý trong két, cũng qua một câu hỏi.
   - Đi cướp đồ (ở cổng): máy chủ gợi ý 3 tổ bạn khác, lính gác hỏi 3 câu (máy chủ ra đề và chấm, q.remote trong game.js),
     đúng 2 câu thì lấy 30% kho ngoài của bạn ấy về két mình. 3 lần/ngày; tổ bị lấy của có khiên 8 giờ; bị ghé thì có
     nhật ký và một lần Đòi lại. Máy chủ: POST /raid/(find|start|answer|end)/<mã>.
   - Thăm tổ bạn (?home=1&visit=<mã tổ>, nút "Ghé thăm" ở bảng đi cướp): dựng tổ của bạn ấy từ bản công khai GET /home/<mã tổ>,
     chỉ xem; ở cổng tặng 3 quả (POST /raid/gift/<mã>), ở cột đi cướp thì đột kích chính tổ này. Online qua phòng Relay
     kidstway-home-<mã tổ>: chủ tổ đang ở trong tổ nối bằng mã 'own', khách nối mã ngẫu nhiên, gửi vị trí cho chủ; chủ gửi lại
     vị trí của mình và các khách khác (4 lần/giây). Thấy nhau đi lại, chủ nghe báo khi có bạn đến, tặng quà, đột kích.
   Dữ liệu ở máy chủ (cloud/worker.js, HomeStore): GET/PUT /home/me/<mã>, POST /home/me/<mã>/(collect|feed|deco). Của cải,
   độ lớn khủng long con và trang trí do máy chủ tính, máy bé không ghi được. Máy giữ bản sao dinoHome:<mã> để mở nhanh và xem được khi mất mạng. */
(function () {
  const API = 'https://sync.tway.dev/home/me/', RAPI = 'https://sync.tway.dev/raid/', PUB = 'https://sync.tway.dev/home/', WS = 'wss://sync.tway.dev/ws/kidstway-home-';
  const GIFT = 3;                                      // quả tặng mỗi lần (khớp HOME_GIFT ở cloud/worker.js)
  /* Cấp Tổ 1..5 tính từ tổng cấp công trình (máy chủ tính, bảng này chỉ để hiện trước khi máy chủ trả lời; cloud/worker.js HOME.nest) */
  const NEST = { pts: [0, 3, 7, 12, 18], babies: [30, 40, 50, 60, 80] };
  const nestOf = b => { const pts = Object.values(b || {}).reduce((a, v) => a + Math.max(0, Math.min(3, v | 0)), 0); let i = 0; while (i + 1 < NEST.pts.length && pts >= NEST.pts[i + 1]) i++; return { lv: i + 1, pts, next: i + 1 < NEST.pts.length ? NEST.pts[i + 1] : 0, max: NEST.babies[i] }; };
  /* Bán kính đất theo cấp Tổ (m, khớp cloud/worker.js HOME.nest.r). Địa hình dựng một lần lúc tải trang nên đất đổi cỡ thì mở lại trang:
     cấp Tổ mới nhất của bé nằm ở localStorage dinoNestR, đọc lúc dựng cảnh. Thăm tổ bạn thì luôn 26 m (nhà bạn đặt ở vòng trong). */
  const NEST_R = [26, 32, 40, 48, 58];
  const visitR = hid => { try { const v = +sessionStorage.getItem('dinoVisitR:' + hid); return NEST_R.includes(v) ? v : 26; } catch (e) { return 26; } };   // đất tổ bạn: lần đầu 26 m, biết cấp bạn rồi thì mở lại với cỡ đúng
  /* cỡ đất nhớ theo bé (dinoNestR = { mã bé: bán kính }), để đổi bé trên cùng máy không bị mở lại Tổ; chưa biết mã bé thì dùng khóa '' */
  const firstCode = () => { try { const v = JSON.parse(localStorage.getItem('dinoPl') || 'null'); return (v && v[0] && v[0].code) || ''; } catch (e) { return ''; } };
  const nestMap = () => { try { const m = JSON.parse(localStorage.getItem('dinoNestR') || '{}'); return m && typeof m === 'object' ? m : {}; } catch (e) { return {}; } };
  const nestR = () => { const m = nestMap(), v = +(m[firstCode()] ?? m['']); return NEST_R.includes(v) ? v : 26; };
  /* món ăn ở Nhà bếp (khớp HOME.dish của máy chủ): tên, hình, giá, cấp bếp cần */
  const DISH = [{ id: 'berry', ic: '🍓', vi: 'Quả mọng', cost: { fruit: 5 }, k: 0 }, { id: 'stew', ic: '🍲', vi: 'Súp quả', cost: { fruit: 12 }, k: 1 }, { id: 'cake', ic: '🎂', vi: 'Bánh kem', cost: { fruit: 8, gem: 3 }, k: 2 }];
  const COST = [30, 60, 100];                         // sao để lên cấp 1, 2, 3
  /* chỗ đặt: [x, z, bán kính chặn]. Camera lúc vào nhìn từ phía +z về phía -z: nhà khủng long con ở phía trước (-z), cửa
     quay về phía bé; cổng ở sau lưng (+z) như lối vào tổ. Hồ nước ở bên trái (-15, -6). */
  const AT = { nursery: [0, -13, 3.6], shelf: [11, -3, 2], yard: [-5, -4, 2.2], orchard: [14, 8, 4], mine: [-13, 9, 3], safe: [7, -12, 1.8], gate: [0, 22, 1], shop: [-8, 16, 1.6], raid: [7.5, 17, 1.2], pen: [-9, -17, 3.4],
    kitchen: [24, 5, 2.4], tower: [-31, -23, 2], store: [26, -31, 2.2], museum: [-38, 34, 3] };   // ba nhà vòng ngoài: mỗi nhà một ô, mở khi đất đủ rộng
  /* đồ trang trí: tên tiếng Anh để bé đọc, giá (khớp HOME.deco ở cloud/worker.js) */
  const DECO = [
    { id: 'fence', en: 'fence', vi: 'Hàng rào', ic: '🪵', cost: { fruit: 20 } },
    { id: 'lamp', en: 'lamp', vi: 'Đèn lồng', ic: '🏮', cost: { gem: 6 } },
    { id: 'flag', en: 'flag', vi: 'Cờ lớn', ic: '🚩', cost: { gem: 8 } },
  ];
  const ROOF = { green: [0x6fb04a, 'green', 'xanh lá'], red: [0xd8453a, 'red', 'đỏ'], blue: [0x3f7fd6, 'blue', 'xanh dương'], purple: [0x9a5ad6, 'purple', 'tím'], orange: [0xf08a24, 'orange', 'cam'] };
  const ROOF_COST = { fruit: 15 }, FEED = 5;
  const price = c => (c.fruit ? c.fruit + ' 🍎' : '') + (c.gem ? c.gem + ' 💎' : '');
  const BN = { orchard: 'Vườn quả', mine: 'Mỏ đá quý', safe: 'Két', gate: 'Cổng tổ', kitchen: 'Nhà bếp', tower: 'Tháp canh', store: 'Kho đồ', museum: 'Bảo tàng huy hiệu' };
  const SLOT_LV = { kitchen: 2, tower: 3, store: 4, museum: 5 };   // cấp Tổ cần để mở ô (khớp cloud/worker.js HOME.slotLv)
  const BFX = { orchard: 'sinh thêm quả', mine: 'sinh đá quý', safe: 'két chứa được nhiều hơn', gate: 'cổng đẹp hơn', kitchen: 'sắp nấu được món cho bé ăn', tower: 'khiên giữ Tổ dài thêm 2 giờ', store: 'sắp cất được đồ', museum: 'trưng được nhiều huy hiệu hơn' };
  const LS = { get(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } } };
  const blank = () => ({ v: 1, name: '', kind: '', col: 0, babies: [], shelf: [], badges: [], bld: { orchard: 0, mine: 0, safe: 0, gate: 0, kitchen: 0, tower: 0, store: 0, museum: 0 }, deco: { fence: 0, lamp: 0, flag: 0, roof: 'green' }, yard: { fruit: 0, gem: 0 }, bank: { fruit: 0, gem: 0 },
    cap: { yard: { fruit: 30, gem: 0 }, bank: { fruit: 40, gem: 20 } }, rate: { fruit: 2, gem: 0 } });

  DinoCh('home', G => {
    const R0 = G.VISIT ? visitR(G.VISIT) : nestR(), KA = Math.pow(R0 / 26, 2);   // R0: bán kính đất đang dựng; KA: diện tích so với cấp 1
    let H = blank(), me = null, at = Date.now(), inited = 0, loading = 0, failed = 0, rN = 0, rT = 0, online = false, busy = 0, putT = 0, refT = 0, tt = 0, sig = '', wseq = 0;
    /* wseq tăng mỗi khi bé đổi tổ trên máy (lên cấp): câu trả lời của request gửi đi trước đó là bản cũ, bỏ qua */
    const kids = [], grp = {};                          // khủng long con đang hiện; nhóm hình của từng công trình
    const code = () => me && me.code, VISIT = G.VISIT || '';
    /* của cải ở kho ngoài lúc này (máy chủ tính lúc tải, máy cộng thêm theo thời gian để số chạy đều) */
    const yardNow = () => { const h = (Date.now() - at) / 3600000, o = {}; for (const k of ['fruit', 'gem']) o[k] = Math.floor(Math.min(H.cap.yard[k], (H.yard[k] || 0) + (H.rate[k] || 0) * h)) || 0; return o; };
    const cache = () => { if (code() && !VISIT) LS.set('dinoHome:' + code(), H); };
    const queue = () => (!VISIT && code() && LS.get('dinoNestQ:' + code())) || [];

    async function req(path, opt) {
      const ac = new AbortController(), tm = G.calm(8000, () => ac.abort());
      try { const r = await fetch(API + encodeURIComponent(code()) + path, { cache: 'no-store', signal: ac.signal, ...opt }); tm(); return r; } catch (e) { tm(); return null; }
    }
    /* Đất đổi cỡ (lên cấp Tổ, hoặc máy khác đã lên cấp): ghi cỡ mới, báo "Tổ đang rộng ra" rồi mở lại Tổ để dựng đất mới */
    let growing = 0;
    function grow(r) {
      if (growing || VISIT || !NEST_R.includes(r) || r === R0) return;
      /* dinoGrow = 'off' (chỉ test đặt): không bao giờ mở lại Tổ, để máy chủ thử dùng chung giữa các test không làm trang tải lại giữa chừng */
      try { const g = sessionStorage.getItem('dinoGrow'); if (g === 'off' || g === String(r)) return; sessionStorage.setItem('dinoGrow', String(r)); const m = nestMap(); m[firstCode()] = r; localStorage.setItem('dinoNestR', JSON.stringify(m)); } catch (e) { return; }
      growing = 1; G.toast('🏝️ Tổ đang rộng ra! Chờ một chút nhé…');
      setTimeout(() => { try { sessionStorage.setItem('dinoAuto', JSON.stringify({ m: 'local', n: 1, home: 1 })); } catch (e) { } location.reload(); }, 2400);
    }
    function take(d) { if (!d || d.v !== 1 || VISIT) return false; H = { ...blank(), ...d }; at = Date.now(); online = true; cache(); if (d.nest && d.nest.r) grow(d.nest.r); return true; }
    /* thăm tổ bạn: bản công khai (không có két), dựng như tổ của mình */
    async function loadPub() {
      const ac = new AbortController(), tm = G.calm(8000, () => ac.abort());
      let d = null; try { const r = await fetch(PUB + VISIT, { cache: 'no-store', signal: ac.signal }); d = r.ok ? await r.json() : null; } catch (e) { } tm();
      if (!d || d.v !== 1) return false;
      H = { ...blank(), ...d, bank: { fruit: 0, gem: 0 } }; at = Date.now(); online = true;
      const r = d.nest && d.nest.r;   // đất tổ bạn lớn hơn bản đang dựng: mở lại một lần với cỡ đúng để thấy các nhà vòng ngoài
      if (NEST_R.includes(r) && r !== R0) { try { if (sessionStorage.getItem('dinoVisitR:' + VISIT) !== String(r)) { sessionStorage.setItem('dinoVisitR:' + VISIT, String(r)); sessionStorage.setItem('dinoAuto', JSON.stringify({ m: 'local', n: 1, home: 1, visit: VISIT })); G.toast('Đang mở rộng đường sang Tổ của bạn…'); setTimeout(() => location.reload(), 500); } } catch (e) { } }
      return true;
    }
    /* bản bé muốn lưu: khủng long con (cả hàng chờ), đồ trên kệ, tên và dáng khủng long của bé, cấp công trình */
    const want = () => ({ v: 1, ep: window.DINO_EPOCH || '', name: me.name || '', kind: me.kind || '', col: me.col || 0, babies: H.babies.concat(queue()).slice(-NEST.babies[4]), shelf: me.items.slice(0, 60), bv: H.bv || 0, known: H.babies.length, badges: myBadges(), bld: H.bld, lv: me.lv || 'starters' });
    async function put() {
      if (!code()) return false; clearTimeout(putT); putT = 0;
      const body = want(), q = queue().length, s0 = wseq, r = await req('', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
      if (r && r.ok) { const d = await r.json().catch(() => null); if (s0 !== wseq) { if (q) LS.set('dinoNestQ:' + code(), queue().slice(q)); return false; } if (take(d)) { if (q) LS.set('dinoNestQ:' + code(), queue().slice(q)); sig = JSON.stringify(want()); render(); return true; } }
      else if (r && r.status === 429) putT = setTimeout(put, 11000);
      return false;
    }
    /* Lần nối đầu hỏng (mạng yếu, máy chủ vừa khởi động nên quá 8 s) thì thử lại 3, 6, 12, 24, 30 s...: trước đây không thử lại nên Tổ nằm "chưa nối được" mãi */
    async function load() { if (loading) return; loading = 1; try { await load0(); } finally { loading = 0; if (!online) rT = Date.now() + Math.min(30000, 3000 * 2 ** rN++); } }   // thử lại sau 3, 6, 12, 24, 30 s tính bằng giờ thật (dt trong game trôi rất chậm trên máy chậm)
    async function load0() {
      if (VISIT) {
        // khách vào từ cổng, không đứng chồng lên chủ tổ (ai cũng xuất hiện ở giữa tổ)
        try { const g = G.P[0].d.g; g.position.set(AT.gate[0] + 1.6, hAt(AT.gate[0] + 1.6, AT.gate[1] - 5.5), AT.gate[1] - 5.5); g.rotation.y = Math.PI; } catch (e) { }
        render(); const ok = await loadPub(); render(); try { G.misDraw(); } catch (e) { }
        if (!ok) { if (!failed++) G.toast('Không mở được tổ của bạn ấy. Kiểm tra mạng rồi thử lại nhé!'); return; }
        G.toast('Bạn đang thăm Tổ của ' + H.name + '. Ra cổng để tặng quà, tới cột kiếm để đột kích!'); net.start(); return;
      }
      const c = LS.get('dinoHome:' + code()); if (c && c.v === 1) { H = { ...blank(), ...c }; at = Date.now(); }
      const arr = queue().length; if (arr) { freshFrom = H.babies.length; freshUntil = tt + 25; }   // bé vừa về: đi từ nhà ấp vào chuồng
      render();
      const s0 = wseq, r = await req(''); if (r && r.ok) { const d = await r.json().catch(() => null); if (s0 === wseq) take(d); }
      if (online) await put();                         // mỗi lần vào tổ ghi một lần: gộp khủng long con trong hàng chờ, đồ mới trên kệ
      render();
      if (!online) { if (!failed++) G.toast('Chưa nối được máy chủ. Tổ đang hiện bản lưu trên máy, chưa thu hoạch được.'); }
      else { visitors(); net.start(); if (arr) G.toast(arr + ' khủng long con vừa về Tổ! Chúng đang vào chuồng bên trái. Tới chuồng để cho ăn nhé!'); }
    }
    /* vào tổ: báo bạn nào đã ghé từ lần trước (nhật ký do máy chủ ghi) */
    function visitors() {
      const k = 'dinoHomeSeen:' + code(), seen = LS.get(k) || 0, log = ((H.raid && H.raid.log) || []).filter(e => e.t > seen);
      if (log.length) LS.set(k, log[0].t);
      if (!log.length || !seen) return;
      const won = log.filter(e => e.got), gift = log.filter(e => e.gift), lost = log.length - won.length - gift.length, sum = { fruit: 0, gem: 0 }; won.forEach(e => { sum.fruit += e.got.fruit; sum.gem += e.got.gem; });
      G.toast((gift.length ? gift.map(e => e.name).slice(0, 3).join(', ') + ' đến thăm và tặng ' + gift.length * GIFT + ' 🍎! ' : '') +
        (won.length ? won.map(e => e.name).slice(0, 3).join(', ') + ' đã lấy ' + sum.fruit + ' 🍎' + (sum.gem ? ', ' + sum.gem + ' 💎' : '') + ' ở kho ngoài' + (won.some(e => e.baby) ? ' và bắt mất ' + won.filter(e => e.baby).length + ' bé khủng long con' : '') + '. ' + (won.every(e => e.baby) ? '' : 'Ra cột kiếm để Đòi lại! ') : '') +
        (lost ? lost + ' bạn bị lính gác đuổi ra' + (won.length ? '.' : ', tổ được thưởng đá quý!') : ''));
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
    const myBadges = () => { try { return (JSON.parse(localStorage.getItem('dinoBadges:' + code()) || '[]') || []).filter(x => x > 0).slice(0, 60); } catch (e) { return []; } };
    const lv = k => Math.max(0, Math.min(3, H.bld[k] | 0));
    /* ô vòng ngoài: chỉ hiện khi cấp Tổ đủ và đất đã rộng tới đó (tránh vẽ ra biển lúc chưa mở lại Tổ) */
    const open = n => !SLOT_LV[n] || (nestOf(H.bld).lv >= SLOT_LV[n] && R0 >= NEST_R[SLOT_LV[n] - 1]);
    /* nền ô xây chưa có nhà: bệ gỗ, cọc và bảng tên */
    const plot = (g, name) => { box(2.6, .16, 2.6, 0xc8b27a, 0, .08, 0, g); box(.14, 1.1, .14, 0x8a5a2b, -1, .7, -1, g); box(1.5, .5, .1, 0xf3e4c0, -.3, 1.15, -1, g); };
    function buildNursery() { place('nursery', (g, T) => {
      cyl(3.2, 3.4, 2.6, 0xc8955a, 0, 1.3, 0, g, 14);                                     // tường gỗ tròn
      const r = G.mesh(new T.ConeGeometry(4, 2.8, 14), (ROOF[H.deco && H.deco.roof] || ROOF.green)[0], 0, 4, 0, g); r.rotation.y = .2; // mái (màu sơn mua ở quầy)
      box(1.6, 1.9, .3, 0x6b4220, 0, .95, 3.2, g);                                         // cửa quay ra sân (phía +z, về phía bé)
      G.mesh(G.S(.5, 10, 8), 0xffd23f, 0, 5.5, 0, g);                                       // núm mái
      for (let i = 0; i < 3; i++) { const e = G.mesh(G.S(.32, 10, 8), [0xf4ecd2, 0xdff1ff, 0xffe1ec][i], -2.2 + i * .6, .35, 3.4, g); e.scale.y = 1.3; } // vỏ trứng bày trước cửa
    }); }
    /* chuồng khủng long con: sân rơm có hàng rào, cửa quay về giữa tổ, máng ăn ở phía sau; bé nở từ các chương về đây ở */
    const PEN_H = 3.6;
    function penPosts() {
      const [cx, cz] = AT.pen, out = [];
      for (let i = -2; i <= 2; i++) { out.push([cx + i * PEN_H / 2, cz - PEN_H]); }                         // phía sau
      for (let i = -1; i <= 1; i += 2) for (let j = 0; j <= 2; j++) { out.push([cx + i * PEN_H, cz - PEN_H + j * PEN_H / 1.2]); }  // hai bên
      for (const i of [-2, -1, 1, 2]) out.push([cx + i * PEN_H / 2, cz + PEN_H]);                            // phía trước, chừa cửa giữa
      return out;
    }
    function buildPen() { place('pen', (g) => {
      box(PEN_H * 2, .1, PEN_H * 2, 0xe3cc8c, 0, .05, 0, g);                                                // nền rơm
      for (const [x, z] of penPosts()) box(.3, 1.2, .3, 0x8a5a2b, x - AT.pen[0], .6, z - AT.pen[1], g);
      for (const y of [.55, .95]) {
        box(PEN_H * 2, .1, .12, 0xb98550, 0, y, -PEN_H, g);
        for (const s of [-1, 1]) { box(.12, .1, PEN_H * 2, 0xb98550, s * PEN_H, y, 0, g); box(PEN_H * .9, .1, .12, 0xb98550, s * PEN_H * .55, y, PEN_H, g); }
      }
      box(2.6, .55, .8, 0x8a5a2b, 0, .38, -PEN_H + 1, g); box(2.3, .14, .55, 0x6fbf4a, 0, .68, -PEN_H + 1, g);   // máng ăn đầy cỏ
      cyl(.55, .55, .8, 0xd9b84a, -PEN_H + 1.1, .45, -PEN_H + 1.2, g, 10); cyl(.55, .55, .8, 0xcfa83a, -PEN_H + 1.1, .45, -PEN_H + 2.5, g, 10);   // hai bó rơm
      for (const s of [-1, 1]) { box(.2, 2.2, .2, 0x8a5a2b, s * 1.4, 1.1, PEN_H, g); box(.9, .12, .12, 0xe63946, s * 1.4 + s * .5, 2.1, PEN_H, g); }
    });
      if (grp.pen.userData.tag) grp.pen.remove(grp.pen.userData.tag);
      if (G.makeTag) { const t = G.makeTag('Chuồng khủng long con', '#ffd23f'); t.position.set(0, 3.2, PEN_H); t.scale.multiplyScalar(.9); grp.pen.add(t); grp.pen.userData.tag = t; }
    }
    /* kệ trưng: mỗi món một khối màu (màu theo tên món) trên 3 tầng kệ */
    function buildShelf() { place('shelf', (g) => {
      const wood = 0x9a6a3a; for (const s of [-1, 1]) box(.2, 3, .8, wood, s * 1.9, 1.5, 0, g);
      for (let t = 0; t < 3; t++) box(4, .15, .9, 0xb98550, 0, .5 + t * 1, 0, g);
      g.rotation.y = -Math.PI / 2.4;                                                     // mặt kệ quay vào giữa tổ
      (VISIT ? H.shelf || [] : me ? me.items : []).slice(0, 18).forEach((id, i) => {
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
      const nm = VISIT ? H.name : me && me.name;
      if (nm && G.makeTag) { const t = G.makeTag('Tổ của ' + nm, VISIT ? (G.HEX && G.HEX[H.col]) || '#fff' : me.hex || '#fff'); t.position.y = 4.6; t.scale.multiplyScalar(.9); grp.gate.add(t); grp.gate.userData.tag = t; } }
    /* Bốn ô vòng ngoài gộp chung một nhóm hình (một lần gộp mesh cho cả bốn) để tốn ít draw call lúc zoom-out */
    const mk = {}, OUTER = ['kitchen', 'tower', 'store', 'museum'];
    function buildOuter() {
      const { THREE, scene, hAt, V2 } = G;
      if (grp.outer) { scene.remove(grp.outer); grp.outer.traverse(m => { if (m.isMesh) m.geometry.dispose(); }); grp.outer = null; }
      const root = new THREE.Group(); let any = 0;
      for (const k of OUTER) {
        grp[k] = null; if (!open(k)) continue;
        const [x, z] = inside === k && ROOM[k] ? ROOM[k].c : AT[k], g = new THREE.Group(); g.position.set(x, hAt(x, z), z); mk[k](g, THREE); root.add(g); g.updateMatrixWorld(true);
        for (const c of [...g.children]) root.attach(c);   // giữ vị trí thế giới, gộp mọi mảnh vào một nhóm
        grp[k] = { position: g.position }; any = 1;
      }
      if (!any) return;
      scene.add(root); if (V2 && G.V2CH) V2.compactRig(root, { colors: true }); grp.outer = root;
    }
    /* nhà bếp: nhà gỗ nhỏ mái đỏ có ống khói; cấp cao thêm cửa sổ sáng và khói */
    mk.kitchen = (g) => { const L = lv('kitchen');
      if (!L) { plot(g); return; }
      if (inside === 'kitchen') { mk.kitchenIn(g); return; }
      box(3.2, 2, 2.6, 0xf0d9a8, 0, 1, 0, g); const r = box(3.6, .3, 3, 0xc2554a, 0, 2.2, 0, g); r.rotation.z = 0; box(3.2, .3, 3, 0xa8443a, 0, 2.5, 0, g);
      box(.5, 1.2, .5, 0x8a5a2b, 1.1, 3.1, .5, g); box(.9, 1.4, .1, 0x6b4220, 0, .7, 1.33, g);
      if (L >= 2) for (const x of [-1.05, 1.05]) box(.6, .6, .1, 0xffe08a, x, 1.3, 1.33, g);
      if (L >= 3) { G.mesh(G.S(.4, 8, 6), 0xf4f4f4, 1.1, 4.1, .5, g); G.mesh(G.S(.3, 8, 6), 0xe8e8e8, 1.4, 4.7, .5, g); }
    };
    /* ---------- Vào nhà: phòng đi lại được ----------
       Phòng dựng ngay tại ô của nhà (thay phần ngoài của nhà), tường thấp để máy quay nhìn vào, cửa ở phía +z.
       Tường là chuỗi vật cản tròn; bước qua cửa ra ngoài là tự ra. Chỉ Nhà bếp và Kho đồ (có phòng), tự ra khi rời khỏi phòng. */
    const ROOM = { kitchen: { c: [24, 5], w: 12, d: 8 }, store: { c: [26, -31], w: 12, d: 8 } };
    let inside = null;
    function roomShell(g, R, wallC, floorC) {
      const hw = R.w / 2, hd = R.d / 2, at = (x, z) => G.hAt(R.c[0] + x, R.c[1] + z) - G.hAt(R.c[0], R.c[1]);
      for (let ix = 0; ix < R.w; ix++) for (let iz = 0; iz < R.d; iz++) {                      // sàn lát ô, mỗi ô theo độ cao mặt đất
        const x = -hw + ix + .5, z = -hd + iz + .5; box(1, .12, 1, (ix + iz) % 2 ? floorC : floorC + 0x0a0a06, x, at(x, z) + .04, z, g);
      }
      box(R.w + .5, 2.4, .3, wallC, 0, 1.2, -hd - .1, g);                                      // tường sau cao, hai bên và phía trước thấp để máy quay nhìn thấy
      for (const sx of [-1, 1]) box(.3, 1.1, R.d + .3, wallC, sx * (hw + .1), .55, 0, g);
      for (const sx of [-1, 1]) box(hw - .9, 1, .3, wallC, sx * (hw + .9) / 2 + sx * .0, .5, hd + .1, g);   // hai nửa tường trước, chừa cửa giữa rộng 1.8
      for (const sx of [-.9, .9]) box(.25, 1.7, .25, 0x6b4220, sx, .85, hd + .1, g);
    }
    mk.kitchenIn = (g) => { const R = ROOM.kitchen, L = lv('kitchen'), hd = R.d / 2;
      roomShell(g, R, 0xf0d9a8, 0xd8b98a);
      box(9, .9, .8, 0xb98550, 0, .5, -hd + .6, g); box(9, .1, .9, 0xe8d3a8, 0, .98, -hd + .6, g);       // quầy bếp dọc tường sau
      box(1.2, .9, .85, 0x3d3a38, -3, .55, -hd + .65, g); G.mesh(G.S(.3, 8, 6), 0xff8a2b, -3, 1.15, -hd + .7, g, { emissive: 0xff7a00, emissiveIntensity: .9 });   // bếp lò có lửa
      for (const [x, c] of [[-1.4, 0xc0c0c8], [-.4, 0xb0b0ba], [.6, 0xd89a5a], [2.2, 0xc0c0c8], [3.2, 0xb0b0ba]]) cyl(.22, .26, .35, c, x, 1.2, -hd + .6, g, 8);                           // nồi trên quầy
      box(2.4, .75, 1.3, 0x8a5a2b, 2.2, .38, .6, g); for (const [x, z] of [[.8, .6], [3.6, .6], [2.2, -.9], [2.2, 2.1]]) box(.5, .45, .5, 0xa8733a, x, .23, z, g);   // bàn và ghế
      for (let i = 0; i < 4; i++) box(.3, .4, .3, [0xe63946, 0x6fb04a, 0xffd23f, 0x8a5cf0][i], -4.6, .6 + i * .45, -.6 + i * .5, g);                  // lọ trên kệ trái
      for (const x of [-3.6, -1.2, 1.2, 3.6]) cyl(.05, .05, .5, 0x4a4a4a, x, 2.05, -hd + .2, g, 6);                                                              // móc treo
      if (L >= 2) for (const x of [-3, 3]) box(.9, .8, .08, 0xffe08a, x, 1.7, -hd + .02, g);                                                       // cửa sổ sáng
      if (L >= 3) { G.mesh(G.S(.4, 8, 6), 0xff9ec4, 2.2, 1.0, .6, g); box(.7, .25, .7, 0xfff1d0, 2.2, .88, .6, g); }                                    // bánh kem trên bàn
    };
    mk.storeIn = (g) => { const R = ROOM.store, L = lv('store'), hd = R.d / 2, n = Math.min((H.shelf || []).length, [6, 10, 16][L - 1] || 6);
      roomShell(g, R, 0xa86c34, 0x8a6a42);
      for (let r = 0; r < 2 + (L >= 2 ? 1 : 0); r++) box(9, .12, .6, 0x6b4423, 0, .7 + r * .8, -hd + .5, g);                                        // kệ dọc tường sau
      for (let i = 0; i < n; i++) box(.5, .5, .4, [0xe63946, 0x6fb04a, 0xffd23f, 0x8a5cf0, 0x3a9ad9][i % 5], -3.9 + (i % 10) * .85, .98 + Math.floor(i / 10) * .8, -hd + .5, g);   // đồ trên kệ: mỗi món trong kệ một hộp
      for (let i = 0; i < 3 + L * 2; i++) box(.7, .7, .7, i % 2 ? 0xc99a4a : 0xb98550, -4.4 + (i % 3) * .85, .4 + Math.floor(i / 3) * .7, 1 + (i % 2) * .1, g);   // chồng thùng bên trái
      for (const x of [3.6, 4.4]) cyl(.4, .4, .9, 0x7a4a22, x, .5, .4 + (x > 4 ? .5 : 0), g, 10);                                                       // thùng tròn bên phải
      box(1.3, .7, .8, 0x8a5a2b, 0, .38, -.4, g); box(1.4, .3, .9, L >= 3 ? 0xffc23d : 0x6b4220, 0, .85, -.4, g);                                        // rương giữa phòng (vàng ở cấp 3)
    };
    /* tháp canh: tháp đá, mỗi cấp cao thêm một tầng; có cờ và đèn ở cấp cao */
    mk.tower = (g, T) => { const L = lv('tower');
      if (!L) { plot(g); return; }
      const h = 2.4 + L * 1.4; cyl(1.1, 1.3, h, 0x9a958a, 0, h / 2, 0, g, 10); cyl(1.6, 1.5, .4, 0x7d786e, 0, h + .2, 0, g, 10);
      G.mesh(new T.ConeGeometry(1.7, 1.3, 10), 0xb04a3a, 0, h + 1.05, 0, g);
      if (L >= 2) { box(.1, 1.8, .1, 0xd9d9d9, 0, h + 2.4, 0, g); const f = box(1.1, .6, .05, 0xe63946, .55, h + 2.9, 0, g); f.rotation.y = .1; }
      if (L >= 3) G.mesh(G.S(.35, 8, 6), 0xffc23d, 0, h + .75, 1.2, g, { emissive: 0xff9a00, emissiveIntensity: .8 });
    };
    /* kho đồ: nhà kho gỗ mái phẳng, thùng gỗ chất trước cửa theo cấp */
    mk.store = (g) => { const L = lv('store');
      if (!L) { plot(g); return; }
      if (inside === 'store') { mk.storeIn(g); return; }
      box(3.2, 1.8, 2.4, 0xa86c34, 0, .9, 0, g); box(3.6, .3, 2.8, 0x6b4423, 0, 1.95, 0, g); box(1.2, 1.4, .1, 0x5a3a1a, 0, .7, 1.23, g);
      for (let i = 0; i < L * 2; i++) box(.6, .6, .6, i % 2 ? 0xc99a4a : 0xb98550, -1.6 + (i % 3) * .75 + (i > 2 ? .35 : 0), .3 + (i > 2 ? .6 : 0), 1.9, g);
    };
    /* bảo tàng huy hiệu: sảnh đá có hai cột, tường sau trưng huy hiệu các chương đã xong (10/20/hết theo cấp), mỗi huy hiệu một ô màu */
    /* mặt mở (cột, huy hiệu) quay về phía -z, tức hướng ra giữa đảo nơi bé đi tới */
    mk.museum = (g) => { const L = lv('museum');
      if (!L) { plot(g); return; }
      box(7, .3, 4, 0xd9d2c0, 0, .15, 0, g); box(7, 3.6, .4, 0xe8e0cc, 0, 2.1, 1.8, g); box(7.6, .5, 4.4, 0xb04a3a, 0, 4.15, 0, g);
      for (const x of [-3.3, 3.3]) { cyl(.3, .3, 3.6, 0xf3ecd8, x, 2.1, -1.6, g, 8); }
      const n = Math.min((H.badges || []).length, [10, 20, 60][L - 1]);
      for (let i = 0; i < n; i++) {
        const b = H.badges[i], c = new G.THREE.Color().setHSL(((b * 47) % 360) / 360, .7, .55).getHex();
        box(.5, .5, .08, c, -3 + (i % 10) * .66, 3.2 - Math.floor(i / 10) * .6, 1.55, g);
      }
      if (!n) box(3.2, .6, .08, 0xf3e4c0, 0, 2.4, 1.55, g);                              // bảng "chưa có huy hiệu"
    };
    const BUILD = { orchard: buildOrchard, mine: buildMine, safe: buildSafe, gate: buildGate, kitchen: buildOuter, tower: buildOuter, store: buildOuter, museum: buildOuter };
    /* quầy trang trí: bàn gỗ, mái sọc, vài món bày mẫu */
    function buildShop() { place('shop', (g) => {
      box(2.6, .9, 1.2, 0xb98550, 0, .45, 0, g);
      for (const x of [-1.2, 1.2]) box(.15, 2.4, .15, 0x8a5a2b, x, 1.2, -.5, g);
      for (let i = 0; i < 5; i++) { const a = box(.56, .12, 1.6, i % 2 ? 0xffffff : 0xe63946, -1.12 + i * .56, 2.45, -.1, g); a.rotation.x = .25; }
      box(.06, .6, .4, 0xe63946, -.8, 1.2, 0, g); G.mesh(G.S(.18, 8, 6), 0xffb020, 0, 1.1, 0, g); box(.5, .14, .14, 0x8a5a2b, .8, .98, 0, g);
      g.rotation.y = .5;
    }); }
    /* cột đi cướp đồ: cột gỗ có bảng chỉ đường và lá cờ đỏ, hai thanh kiếm gỗ bắt chéo */
    function buildRaidPost() { place('raid', (g) => {
      box(.3, 3, .3, 0x8a5a2b, 0, 1.5, 0, g);
      const a = box(2, .55, .12, 0xf3e4c0, .7, 2.3, 0, g); a.rotation.z = .08;
      const t = box(.5, .5, .12, 0xf3e4c0, 1.75, 2.38, 0, g); t.rotation.z = Math.PI / 4;
      box(.9, .6, .04, 0xc2554a, .5, 3.1, 0, g);
      // hai thanh kiếm gỗ bắt chéo trước cột (lưỡi xám, chuôi nâu) để nhìn từ xa biết là chỗ đi cướp đồ
      for (const r of [-.65, .65]) {
        const k = box(.16, 1.5, .06, 0xd5dde3, Math.sin(r) * -.1, 1.35, -.25, g); k.rotation.z = r;
        const h = box(.5, .12, .08, 0x6b4423, Math.sin(r) * .55, .72, -.27, g); h.rotation.z = r;
      }
      g.rotation.y = -.6;
    }); }
    /* trang trí đã mua: mỗi món một nhóm gộp thành 1 mesh. Hàng rào vòng quanh tổ (chừa lối vào ở cổng),
       đèn lồng hai bên lối vào từ cổng, cờ lớn cạnh nhà khủng long con */
    function buildDeco() {
      const d = H.deco || {}, { THREE, scene, hAt, V2 } = G;
      for (const k of ['fence', 'lamp', 'flag']) {
        if (grp['d_' + k]) { scene.remove(grp['d_' + k]); grp['d_' + k].traverse(m => { if (m.isMesh) m.geometry.dispose(); }); grp['d_' + k] = null; }
        if (!d[k]) continue;
        const g = new THREE.Group(), at = (x, z, y = 0) => [x, hAt(x, z) + y, z];
        if (k === 'fence') {
          const R = 21.5, n = 44, gap = .16;                                              // chừa khoảng góc quanh hướng cổng (+z)
          for (let i = 0; i < n; i++) {
            const a = i / n * Math.PI * 2, a2 = (i + 1) / n * Math.PI * 2, x = Math.sin(a) * R, z = Math.cos(a) * R;
            if (Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < gap) continue;
            box(.3, 1.7, .3, 0x8a5a2b, ...at(x, z, .85), g);
            if (Math.abs(Math.atan2(Math.sin(a2), Math.cos(a2))) < gap) continue;
            const x2 = Math.sin(a2) * R, z2 = Math.cos(a2) * R, L = Math.hypot(x2 - x, z2 - z), y = (hAt(x, z) + hAt(x2, z2)) / 2;
            for (const h of [.6, 1.3]) { const r = box(L, .18, .1, 0xa86c34, (x + x2) / 2, y + h, (z + z2) / 2, g); r.rotation.y = Math.atan2(-(z2 - z), x2 - x); }
          }
        } else if (k === 'lamp') {
          for (const [x, z] of [[-3, 19.5], [3, 19.5], [-3, 14], [3, 14]]) {                 // hai bên lối từ cổng vào (xa chỗ bé đứng lúc vào tổ)
            box(.14, 2.2, .14, 0x3b3b3b, ...at(x, z, 1.1), g);
            G.mesh(G.S(.32, 10, 8), 0xffc23d, ...at(x, z, 2.35), g, { emissive: 0xff9a00, emissiveIntensity: .8 });
            box(.5, .08, .5, 0x3b3b3b, ...at(x, z, 2.68), g);
          }
        } else {
          const [x, z] = [4.6, -16.5];
          box(.16, 6, .16, 0xd9d9d9, ...at(x, z, 3), g);
          const f = box(2, 1.2, .05, 0xe63946, ...at(x + 1.05, z, 5.3), g); f.rotation.y = .15;
          box(1.9, .25, .06, 0xffd23f, ...at(x + 1.05, z, 5.3), g);
          G.mesh(G.S(.18, 8, 6), 0xffd23f, ...at(x, z, 6.1), g);
        }
        scene.add(g); if (V2 && G.V2CH) V2.compactRig(g, { colors: true }); grp['d_' + k] = g;
      }
    }

    /* khủng long con: hiện SHOW() con, đi dạo quanh nhà, đổi ca mỗi 40 giây */
    const SHOW = () => G.V2LOD ? 4 : 6, FULL = () => G.V2LOD ? 2 : 4;
    function spawnKids() {
      const { makeDino, COLS, v2Baby, scene, hAt } = G;
      kids.forEach(k => scene.remove(k.d.g)); kids.length = 0;
      const all = H.babies.concat(queue()).slice(-NEST.babies[4]); if (!all.length) return;
      const n = SHOW(), [px, pz] = AT.pen, fresh = tt < freshUntil ? freshFrom : 1e9;
      // bé vừa về luôn hiện trước (tổ có thể có hàng chục bé, mỗi lúc chỉ hiện vài bé và đổi ca mỗi 40 giây)
      const newer = all.filter((_, i) => i >= fresh).slice(-n), older = all.filter((_, i) => i < fresh), m = n - newer.length;
      const off = m > 0 ? Math.floor(tt / 40) % Math.max(1, Math.ceil(older.length / m)) : 0, pick = older.slice(off * m, off * m + Math.max(0, m)).concat(newer);
      pick.forEach((b, i) => {
        const col = COLS[b.col] ? b.col : 0, d = v2Baby(makeDino(...COLS[col], null, b.kind || 'rex')), a = i / pick.length * 6.28;
        const wk = isWorker(b), [ox, oz] = AT.orchard;
        const x = wk ? ox + Math.cos(a * 1.7) * 2.6 : px + Math.cos(a) * 1.7, z = wk ? oz + 3.4 + Math.sin(a * 1.7) * 1.6 : pz - .4 + Math.sin(a) * 1.5;   // bé lớn hẳn: ra vườn làm việc; còn lại trong chuồng
        const arrive = !wk && all.indexOf(b) >= fresh, sx = arrive ? AT.nursery[0] : x, sz = arrive ? AT.nursery[1] + 3.6 : z;   // bé vừa về: đi từ cửa nhà ấp tới chuồng
        d.g.position.set(sx, hAt(sx, sz), sz); d.g.scale.setScalar(Math.max(.3, Math.min(.9, b.s || .35))); scene.add(d.g);
        const L = G.V2 && G.V2CH ? G.V2.farLod(d.g) : null;               // bản một mesh cho con ở xa
        kids.push({ d, L, arr: arrive, wk, joy: (b.hp || 0) > Date.now(), s: d.g.scale.x, hx: x, hz: z, ph: i * 1.7, dir: a, go: arrive ? [[px, pz + PEN_H + .8], [x, z]] : [] });
      });
    }
    /* bé lớn hẳn (s = 1) đi làm ở vườn, tối đa 10 bé (khớp HOME.work.max) */
    const WORK_MAX = 10;
    const isWorker = b => { if (!b || !(b.s >= 1)) return false; let n = 0; for (const x of H.babies) { if (x.s >= 1) { if (x === b) return n < WORK_MAX; n++; } } return false; };
    let shown = '', kidsK = '', freshFrom = 1e9, freshUntil = 0;
    function render() {
      if (!G.scene) return;
      const k = JSON.stringify([inside, H.bld, H.deco, (H.badges || []).length, H.babies.length + queue().length, VISIT ? H.shelf : me ? me.items.length : 0, VISIT ? H.name : me && me.name]);
      if (k !== shown) { shown = k; buildNursery(); buildPen(); buildShelf(); for (const n in BUILD) if (!OUTER.includes(n)) BUILD[n](); buildOuter(); buildShop(); buildRaidPost(); buildDeco(); }
      const kk = JSON.stringify(H.babies.map(b => [b.s, (b.hp || 0) > Date.now() ? 1 : 0]).concat(queue().length));          // cho ăn làm bé to ra: dựng lại khủng long con
      if (kk !== kidsK) { kidsK = kk; spawnKids(); }
      buildYard();
    }
    /* gửi một lệnh tiêu của (cho ăn / mua trang trí) lên máy chủ; máy chủ trừ két, trả bản tổ mới */
    async function spend(op, b, p) {
      if (busy) return null; if (!online) { G.toast('Cần có mạng để làm việc này. Thử lại sau nhé!', p.i); return null; }
      busy = 1; const r = await req('/' + op, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) }); busy = 0; wseq++;
      const d = r && r.ok ? await r.json().catch(() => null) : null;
      if (!d || !take(d)) { G.toast(r && r.status === 429 ? 'Từ từ thôi, chờ một chút rồi thử lại nhé!' : 'Chưa gửi được. Thử lại sau nhé!', p.i); return null; }
      render(); return d;
    }
    /* cho ăn: chọn bé nhỏ nhất chưa lớn hẳn (trong các bé đã lưu ở máy chủ) */
    const hungry = () => { let k = -1; H.babies.forEach((b, i) => { if (b.s < 1 && (k < 0 || b.s < H.babies[k].s)) k = i; }); return k; };
    function feedKid(p, i0, dish) {
      const i = i0 == null ? hungry() : i0, n = H.babies.length + queue().length, D = DISH.find(x => x.id === (dish || 'berry')), cost = D.cost;
      if (!n) { G.toast('Chưa có khủng long con. Xong một chương thì các bé nở theo bạn sẽ về đây ở!', p.i); return; }
      if (i < 0) { kids.forEach(k => { k.d.roar = .8; }); G.SFX.roar(0, true); G.toast(H.babies.length ? 'Các bé khủng long con đều lớn hẳn rồi! Giỏi quá!' : 'Các bé vừa về tổ, chờ một chút rồi cho ăn nhé!', p.i); return; }
      if (H.bank.fruit < (cost.fruit || 0) || H.bank.gem < (cost.gem || 0)) { G.toast('Két chưa đủ ' + price(cost) + ' để nấu món này. Ra kho ngoài thu hoạch nhé!', p.i); return; }
      if (!online) { G.toast('Cần có mạng để cho ăn. Thử lại sau nhé!', p.i); return; }
      const b = H.babies[i];
      G.ask(p, G.makeQ('v', p), async ok => {
        if (!ok) { G.toast('Chưa đúng. Bé khủng long con vẫn chờ, thử lại nhé!', p.i); return; }
        const d = await spend('feed', { i, kind: b.kind, col: b.col, dish: D.id }, p); if (!d) return;
        if (d.err) { G.toast(d.err === 'poor' ? 'Két không đủ rồi.' : d.err === 'kitchen' ? 'Nhà bếp cần lên cấp để nấu món này.' : d.err === 'grown' ? 'Bé này lớn hẳn rồi!' : 'Danh sách khủng long con vừa đổi, thử lại nhé!', p.i); return; }
        const s = d.babies[i].s, q = grp.pen.position; G.FX.sparkle(q.x, q.y + 1, q.z); G.SFX.good();
        G.floatText(p.d.g.position, '-' + price(cost), '#ffd23f', p.i);
        G.toast(s >= 1 ? 'Bé khủng long con đã lớn hẳn! Bé ra vườn đi làm, mỗi giờ hái thêm quả! 🎉' : 'Bé khủng long con ăn ngon lành, lớn thêm một chút (' + Math.round(s * 100) + '%).', p.i);
      });
    }
    /* ---------- Đi cướp đồ ---------- */
    let raidEl = null, raiding = 0;
    async function rreq(op, b) {
      const ac = new AbortController(), tm = G.calm(8000, () => ac.abort());
      try { const r = await fetch(RAPI + op + '/' + encodeURIComponent(code()), { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b || {}), cache: 'no-store', signal: ac.signal }); tm(); return r.ok ? await r.json() : { err: r.status === 429 ? 'slow' : 'net' }; } catch (e) { tm(); return { err: 'net' }; }
    }
    const RERR = { shield: 'Tổ bạn ấy đang có khiên bảo vệ. Chọn tổ khác nhé!', full: 'Hôm nay tổ bạn ấy bị ghé đủ rồi. Chọn tổ khác nhé!', tired: 'Hôm nay bạn đi cướp đủ 3 lần rồi. Mai quay lại nhé!',
      again: 'Bạn vừa ghé tổ này rồi, mai quay lại nhé!', norev: 'Bạn đã Đòi lại tổ này rồi.', gone: 'Không tìm thấy tổ này.', nohome: 'Vào Tổ của mình một lần trước đã nhé!', slow: 'Từ từ thôi, chờ một chút nhé!', net: 'Chưa nối được máy chủ. Thử lại sau nhé!', ticket: 'Hết giờ đột kích rồi. Thử lại nhé!' };
    const card0 = (id, title) => {
      const el = document.createElement('div'); el.id = id;
      el.style.cssText = 'position:fixed;inset:0;z-index:9;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,.35);font:600 16px Nunito,system-ui,sans-serif';
      const card = document.createElement('div');
      card.style.cssText = 'background:#fffaf0;border:3px solid #c2554a;border-radius:18px;padding:14px 16px;width:min(92vw,400px);max-height:86vh;overflow:auto;box-shadow:0 8px 0 #8f3a30;color:#3b2a14';
      const h = document.createElement('h3'); h.textContent = title; h.style.margin = '0 0 4px'; card.append(h); el.append(card); return { el, card };
    };
    const txt = (tag, t, css, cls) => { const e = document.createElement(tag); e.textContent = t; if (css) e.style.cssText = css; if (cls) e.className = cls; return e; };
    const btn = (t, on, fn, cls, bg = '#ffd23f') => { const b = txt('button', t, 'min-width:92px;padding:8px 10px;border-radius:12px;border:0;font:inherit;color:#3b2a14;background:' + (on ? bg : '#e6e0d4'), cls); b.disabled = !on; b.onclick = fn; return b; };
    const hhmm = t => { const d = new Date(t); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
    function raidClose(p) { if (raidEl) { raidEl.remove(); raidEl = null; } if (p) p.busy = false; }
    async function raidOpen(p) {
      if (raidEl || raiding) return; if (!online) { G.toast(RERR.net, p.i); return; }
      p.busy = true; const { el, card } = card0('homeRaid', '⚔️ Đi cướp đồ'); raidEl = el;
      const wait = txt('p', 'Đang tìm tổ của các bạn…', 'margin:8px 0'); card.append(wait);
      const x = btn('Đóng', true, () => raidClose(p), 'rdX', '#6fb04a'); x.style.cssText += ';width:100%;margin-top:12px;color:#fff';
      el.addEventListener('pointerdown', e => { if (e.target === el) raidClose(p); }); el.addEventListener('keydown', e => { if (e.key === 'Escape') raidClose(p); });
      document.body.append(el); card.append(x); x.focus();
      const f = await rreq('find'); if (raidEl !== el) return; wait.remove();
      if (f.err) { card.insertBefore(txt('p', RERR[f.err] || RERR.net, 'margin:8px 0'), x); return; }
      const left = f.raid ? f.raid.left : 0;
      card.insertBefore(txt('p', 'Lính gác hỏi 3 câu, đúng 2 câu là vào được kho, lấy 3/10 quả và đá quý ở kho ngoài của bạn ấy.', 'margin:0 0 6px;font-size:14px;opacity:.8'), x);
      card.insertBefore(txt('p', 'Hôm nay còn ' + left + ' lượt.', 'margin:0 0 8px', 'rdLeft'), x);
      const row = (label, sub, b) => { const r = txt('div', '', 'display:flex;align-items:center;gap:10px;margin:6px 0'); r.className = 'rdRow'; const t = txt('div', '', 'flex:1'); t.append(txt('b', label), txt('small', sub, 'display:block;opacity:.75')); r.append(t, b); card.insertBefore(r, x); return r; };
      if (!f.list.length) card.insertBefore(txt('p', 'Chưa có tổ nào để ghé. Quay lại sau nhé!', 'margin:6px 0', 'rdNone'), x);
      for (const t of f.list) {
        const r = row((t.home ? '🟢 ' : '🦖 ') + 'Tổ của ' + t.name, (t.home ? 'Bạn ấy đang ở nhà · ' : '') + 'Kho ngoài: ' + t.yard.fruit + ' 🍎 · ' + t.yard.gem + ' 💎', btn('Đột kích', left > 0, () => go(p, t, false), 'rdGo'));
        const v = btn('Ghé thăm', true, () => { raidClose(p); visit(t.hid); }, 'rdVisit', '#9fd8ff'); v.style.minWidth = '80px'; r.append(v);
      }
      const log = (f.raid && f.raid.log) || [];
      if (log.length) {
        card.insertBefore(txt('b', '📜 Ai đã ghé tổ bạn', 'display:block;margin-top:12px'), x);
        for (const e of log.slice(0, 6)) row(e.name + (e.gift ? ' đến thăm, tặng ' + e.gift.fruit + ' 🍎' : e.got ? ' lấy ' + e.got.fruit + ' 🍎' + (e.got.gem ? ', ' + e.got.gem + ' 💎' : '') + (e.baby ? ' và bắt mất một bé khủng long con' : '') : ' bị lính gác đuổi ra'), hhmm(e.t),
          e.gift ? btn('Ghé thăm', true, () => { raidClose(p); visit(e.hid); }, 'rdVisit', '#9fd8ff') : e.back ? btn('Đòi lại', true, () => go(p, { hid: e.hid, name: e.name }, true), 'rdBack', '#ff9f6b') : txt('span', e.used ? 'Đã đòi' : '', 'min-width:92px;text-align:center;opacity:.6'));
      }
    }
    async function go(p, t, rev) {
      raidClose(p); raiding = 1;
      const s = await rreq('start', { target: t.hid, rev });
      if (s.err) { raiding = 0; G.toast(RERR[s.err] || RERR.net, p.i); return; }
      G.SFX.roar(0, true); G.toast('Lính gác tổ của ' + s.tname + ' hỏi 3 câu. Đúng 2 câu là vào được kho!', p.i);
      if (VISIT) net.ev({ e: 'raid0' });
      let n = 0;
      const next = () => {
        if (n >= s.qs.length) { finish(p, s); return; }
        const i = n++, qd = s.qs[i];
        const q = { id: '', label: '', tag: 'Lính gác ' + (i + 1) + '/' + s.qs.length, q: qd.q, opts: qd.opts.slice(), ans: null, say: '', time: 25,
          remote: k => rreq('answer', { id: s.id, n: i, k: k >= 0 ? qd.opts[k] : null }).then(a => { if (!a || !a.ans) throw 0; q.say = a.ans + '. ' + qd.q; return a.ans; }) };
        G.ask(p, q, () => setTimeout(next, 250));
      };
      setTimeout(next, 600);
    }
    async function finish(p, s) {
      const e = await rreq('end', { id: s.id }); raiding = 0;
      if (e.err) { G.toast(RERR[e.err] || RERR.net, p.i); return; }
      if (VISIT) { net.ev({ e: 'raid', win: e.win ? 1 : 0, got: e.got, baby: e.baby ? 1 : 0 }); if (await loadPub()) render(); }
      else if (e.me) { take(e.me); render(); }
      const g = e.got || {}, q = p.d.g.position, goods = g.fruit || g.gem;
      if (e.win && (goods || e.baby)) {
        G.SFX.good(); G.FX.sparkle(q.x, q.y + 1, q.z);
        if (goods) G.floatText(q, '+' + g.fruit + ' 🍎' + (g.gem ? ' +' + g.gem + ' 💎' : ''), '#ffd23f', p.i);
        if (e.baby) { G.SFX.roar(0, true); G.floatText(q, '+1 🦖', '#ffd23f', p.i); }
        G.toast('Vào được ' + (e.baby ? 'tổ' : 'kho tổ') + ' của ' + s.tname + '! ' + (goods ? 'Lấy được ' + g.fruit + ' quả' + (g.gem ? ' và ' + g.gem + ' đá quý' : '') + ', đã cất vào két. ' : '') +
          (e.baby ? 'Còn bắt được một bé khủng long con, bé về ở Tổ của bạn mãi mãi! 🦖' : e.babyFull ? 'Chuồng của bạn đã đầy nên chưa mang được bé khủng long con nào về.' : ''), p.i);
      } else if (e.win) G.toast('Vào được kho tổ của ' + s.tname + ' nhưng kho trống trơn!' + (e.babyFull ? ' Chuồng của bạn đã đầy nên cũng chưa mang được bé nào về.' : ''), p.i);
      else { G.SFX.roar(0, true); G.toast('Lính gác đuổi bạn ra rồi (đúng ' + e.ok + '/3). Lần sau cố lên nhé!', p.i); }
    }
    /* ---------- Thăm tổ bạn ---------- */
    function visit(hid) { try { G.saveAll(true); } catch (e) { } G.gotoCh(1, { m: 'local', n: 1, home: 1, visit: hid }, ''); }
    const GERR = { poor: 'Két của bạn chưa đủ ' + GIFT + ' quả. Về tổ thu hoạch rồi quay lại nhé!', gifts: 'Hôm nay bạn tặng quà đủ 3 lần rồi. Mai tặng tiếp nhé!',
      gave: 'Hôm nay bạn đã tặng quà cho tổ này rồi.', gone: 'Không tìm thấy tổ này.', bad: 'Không tặng được cho tổ này.' };
    async function gift(p) {
      if (busy) return; busy = 1; const g = await rreq('gift', { target: VISIT }); busy = 0;
      if (g.err) { G.toast(GERR[g.err] || RERR[g.err] || RERR.net, p.i); return; }
      const q = grp.gate.position; G.FX.sparkle(q.x, q.y + 2, q.z); G.SFX.good();
      G.floatText(p.d.g.position, '-' + GIFT + ' 🍎', '#ffd23f', p.i);
      G.toast('Đã tặng ' + GIFT + ' quả cho ' + H.name + '! Quả đã vào két của bạn ấy.', p.i);
      net.ev({ e: 'gift' });
    }
    /* ---------- Thăm tổ online: phòng Relay của tổ (chủ = 'own', khách = mã ngẫu nhiên) ---------- */
    const net = (() => {
      let ws = null, mine = '', owner = 0, dead = 0, wait = 3000, helloT = 0, sendT = 0, pingI = 0;
      const peers = new Map();                          // mã kết nối -> { n, k, c, p:[x,z,góc,đi], seen, av }
      const room = () => VISIT || H.id || '';
      const send = o => { try { ws && ws.readyState === 1 && ws.send(JSON.stringify(o)); } catch (e) { } };
      let lx = 0, lz = 0;
      const self = () => { const g = me.d.g.position, mv = Math.hypot(g.x - lx, g.z - lz) > .05 ? 1 : 0; lx = g.x; lz = g.z; return [Math.round(g.x * 100) / 100, Math.round(g.z * 100) / 100, Math.round(me.d.g.rotation.y * 100) / 100, mv]; };
      const who = () => ({ n: me.name || '', k: me.kind || '', c: me.col || 0 });
      function drop(id) { const q = peers.get(id); if (!q) return; if (q.av) G.scene.remove(q.av.d.g); peers.delete(id); }
      function clear() { [...peers.keys()].forEach(drop); }
      function see(id, o) {
        let q = peers.get(id); const fresh = !q;
        if (!q) { q = { n: '', k: '', c: 0, p: null }; peers.set(id, q); }
        if (o.n != null) { q.n = String(o.n).slice(0, 24); q.k = String(o.k || ''); q.c = +o.c || 0; }
        if (Array.isArray(o.p) && o.p.length === 4 && o.p.every(Number.isFinite)) q.p = o.p;
        q.seen = Date.now(); return fresh;
      }
      function open() {
        if (dead || ws || !/^[0-9a-f]{24}$/.test(room())) return;
        try { ws = new WebSocket(WS + room() + '?id=' + mine); } catch (e) { ws = null; return; }
        const w = ws;
        w.onmessage = e => { let o; try { o = JSON.parse(e.data); } catch (x) { return; } if (ws === w) msg(o); };
        w.onclose = () => { if (ws !== w) return; clearInterval(pingI); ws = null; owner = 0; clear(); if (!dead) { setTimeout(open, wait); wait = Math.min(30000, wait * 2); } };
        /* Ping giữ chỗ (máy chủ trả lời tự động): chủ tổ ngồi yên không có khách thì không gửi gì, quá 20 giây máy chủ coi là
           đã rời tổ và đóng kết nối ngay khi có bạn xin vào thăm, nên bạn ấy thấy "chủ không ở nhà". Gửi 8 giây một lần bằng
           setInterval (không theo khung hình) để tab chạy nền vẫn gửi. */
        clearInterval(pingI); pingI = setInterval(() => { try { if (ws === w && w.readyState === 1) w.send('{"op":"ping"}'); } catch (e) { } }, 8000);
      }
      const hello = () => { clearTimeout(helloT); if (!VISIT || !ws) return; send({ op: 'conn', to: 'own', cid: 'h', ...who() }); helloT = setTimeout(hello, 15000); };
      function msg(o) {
        if (o.op === 'open') { wait = 3000; hello(); return; }
        if (o.op === 'taken') { dead = 1; return; }      // tổ đang mở ở máy/tab khác
        // chủ tổ chưa có mặt (hoặc vừa nối lại): hỏi lại sau 3 giây thay vì chờ 15 giây
        if (o.op === 'nopeer') { owner = 0; if (VISIT) { clearTimeout(helloT); helloT = setTimeout(hello, 3000); } return; }
        if (o.op === 'gone') { if (VISIT && o.id === 'own') { if (owner) G.toast(H.name + ' vừa rời tổ.'); owner = 0; clear(); } else drop(o.id); return; }
        const from = o.from || '';
        if (VISIT) {                                     // khách: chỉ nghe chủ tổ
          if (from !== 'own') return;
          if (o.op === 'hi' && !owner) G.toast(H.name + ' đang ở nhà! Chào bạn ấy nhé 👋');
          if (o.op === 'hi' || o.op === 'w') { clearTimeout(helloT); owner = 1; }
          if (o.op === 'w' && Array.isArray(o.all)) { const ids = new Set(); for (const a of o.all) if (Array.isArray(a) && a.length === 5) { const id = String(a[0]); ids.add(id); see(id, { n: a[1], k: a[2], c: a[3], p: a[4] }); } [...peers.keys()].filter(k => !ids.has(k)).forEach(drop); }
          return;
        }
        if (!/^v[a-z0-9]{4,12}$/.test(from)) return;     // chủ tổ: nghe khách
        if (o.op === 'conn' || o.op === 'st') { if (see(from, o) && o.op === 'conn') { G.toast((o.n || 'Một bạn') + ' đến thăm tổ của bạn! 👋'); G.SFX.good(); } if (o.op === 'conn') send({ op: 'hi', to: from }); }
        else if (o.op === 'ev') {
          const q = peers.get(from), n = (q && q.n) || 'Một bạn';
          if (o.e === 'gift') { G.toast(n + ' tặng bạn ' + GIFT + ' 🍎! Quả đã vào két.'); G.SFX.good(); refresh(1); }
          else if (o.e === 'raid0') { G.toast(n + ' đang đột kích tổ bạn! Lính gác đang hỏi bài…'); G.SFX.roar(0, true); }
          else if (o.e === 'raid') { G.toast(o.win ? n + ' qua được lính gác, lấy ' + ((o.got && o.got.fruit) || 0) + ' 🍎 ở kho ngoài' + (o.baby ? ' và bắt mất một bé khủng long con' : '. Ra cột kiếm để Đòi lại') + '!' : n + ' bị lính gác đuổi ra! Tổ được thưởng 1 💎.'); refresh(1); }
        }
      }
      /* khủng long của bạn khác: vẽ đủ khớp cho con gần nhất (Thấp 1, Cao 2), các con khác dùng bản một mesh */
      function avatars(dt) {
        const { makeDino, COLS, HEX, scene, hAt, turn, animDino } = G, now = Date.now(), q0 = me.d.g.position, near = [];
        for (const [id, q] of peers) {
          if (!VISIT && now - q.seen > 8000) { drop(id); continue; }
          if (!q.p) continue;
          if (!q.av) {
            const col = COLS[q.c] ? q.c : 0, d0 = makeDino(...COLS[col], null, q.k || 'rex');
            d0.g.traverse(m => { if (m.isMesh && m.material.map === G.dotTex) m.userData.keep = 1; });   // giữ bóng tròn dưới chân (như đàn khủng long)
            const d = G.v2Baby(d0);                                // rig gọn như đàn khủng long (~11 draw call thay vì ~35)
            d.g.position.set(q.p[0], hAt(q.p[0], q.p[1]), q.p[1]); scene.add(d.g);
            const L = G.V2 && G.V2CH ? G.V2.farLod(d.g) : null;
            if (G.makeTag && q.n) { const t = G.makeTag(q.n, HEX[col] || '#fff'); t.position.y = 3.2; d.g.add(t); }
            q.av = { d, L };
          }
          const g = q.av.d.g, dx = q.p[0] - g.position.x, dz = q.p[1] - g.position.z, dd = Math.hypot(dx, dz);
          if (dd > 12) g.position.set(q.p[0], 0, q.p[1]); else { const k = Math.min(1, dt * 8); g.position.x += dx * k; g.position.z += dz * k; }
          g.position.y = hAt(g.position.x, g.position.z); turn(g, q.p[2], Math.min(1, dt * 8));
          near.push([Math.hypot(g.position.x - q0.x, g.position.z - q0.z), q]);
          if (q.av.full !== false) animDino(q.av.d, q.p[3] || dd > .15 ? 2 : 0, dt);
        }
        near.sort((a, b) => a[0] - b[0]).forEach(([dd, q], i) => { const L = q.av.L; if (!L) return; const full = i < (G.V2LOD ? 1 : 2) && dd < 16; L.hi.visible = full; L.lo.visible = !full; q.av.full = full; });
      }
      return {
        start() { if (ws || dead) return; mine = VISIT ? 'v' + Math.random().toString(36).slice(2, 10) : 'own'; open(); },
        ev(o) { if (VISIT && owner) send({ op: 'ev', to: 'own', ...o }); },
        tick(dt) {
          if (!me || !ws) return; avatars(dt);
          if ((sendT -= dt) > 0) return; sendT = .25;
          if (VISIT) { if (owner) send({ op: 'st', to: 'own', p: self(), ...who() }); return; }
          if (!peers.size) return;
          const all = [['own', me.name || '', me.kind || '', me.col || 0, self()]].concat([...peers].filter(([, q]) => q.p).map(([id, q]) => [id, q.n, q.k, q.c, q.p]));
          for (const id of peers.keys()) send({ op: 'w', to: id, all: all.filter(a => a[0] !== id) });
        },
        get owner() { return owner; }, get n() { return peers.size; }, get on() { return !!ws && ws.readyState === 1; },
        get av() { return [...peers.values()].filter(q => q.av).map(q => { const g = q.av.d.g; return { x: g.position.x, z: g.position.z, full: q.av.full, inScene: g.parent === G.scene }; }); },
      };
    })();
    /* chủ tổ: tải lại tổ (bạn vừa tặng quà / đột kích) và báo nhật ký mới */
    function refresh(quiet) {
      if (VISIT || !online) return; const s0 = wseq;
      req('').then(r => r && r.ok ? r.json() : null).then(d => {
        if (!d || s0 !== wseq) return; take(d); render();
        const log = (H.raid && H.raid.log) || [];
        if (quiet) { if (log.length) LS.set('dinoHomeSeen:' + code(), log[0].t); } else visitors();   // vừa báo qua mạng rồi thì không báo lại
      }).catch(() => { });
    }
    /* quầy trang trí: bảng chọn món, mua bằng một câu hỏi */
    /* vào / ra phòng: đổi nhà thành phòng, thêm tường làm vật cản (và bỏ vật cản tròn của nhà ngoài) */
    const wallSolids = [], outerSolids = {};
    function wallRing(R) {
      const [cx, cz] = R.c, hw = R.w / 2, hd = R.d / 2, out = [];
      for (let x = -hw; x <= hw + .01; x += .8) out.push([x, -hd]);
      for (let z = -hd + .8; z < hd; z += .8) { out.push([-hw, z]); out.push([hw, z]); }
      for (let x = -hw; x <= -1.1; x += .8) out.push([x, hd]);
      for (let x = hw; x >= 1.1; x -= .8) out.push([x, hd]);
      return out.map(([x, z]) => ({ x: cx + x, z: cz + z, r: .5, wall: 1 }));
    }
    function enterRoom(p, n) {
      const R = ROOM[n]; if (!R || inside) return;
      const arr = G.solids, i = arr.findIndex(o => o.x === AT[n][0] && o.z === AT[n][1] && !o.wall);
      if (i >= 0) outerSolids[n] = arr.splice(i, 1)[0];
      for (const w of wallRing(R)) { arr.push(w); wallSolids.push(w); }
      inside = n; const g = p.d.g.position; g.set(R.c[0], G.hAt(R.c[0], R.c[1] + 1.2), R.c[1] + 1.2);
      render(); G.SFX.good(); G.toast('Bạn vào ' + BN[n] + '. Đi ra cửa để ra ngoài nhé!', p.i);
    }
    function leaveRoom(p) {
      if (!inside) return; const n = inside, arr = G.solids;
      for (const w of wallSolids.splice(0)) { const i = arr.indexOf(w); if (i >= 0) arr.splice(i, 1); }
      if (outerSolids[n]) { arr.push(outerSolids[n]); delete outerSolids[n]; }
      inside = null; render();
      if (p) { const R = ROOM[n], g = p.d.g.position, z = R.c[1] + R.d / 2 + 1.8; g.set(R.c[0], G.hAt(R.c[0], z), z); }
    }
    /* Nhà bếp (cấp 1 trở lên): chọn bé và món ăn, nâng cấp bếp; món ngon lớn nhanh hơn và làm bé vui */
    let kitEl = null;
    function kitClose(p) { if (kitEl) { kitEl.remove(); kitEl = null; } if (p) p.busy = false; }
    function kitOpen(p) {
      if (kitEl) return; p.busy = true;
      const L = lv('kitchen'), el = document.createElement('div'); el.id = 'homeKitchen';
      el.style.cssText = 'position:fixed;inset:0;z-index:9;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,.35);font:600 16px Nunito,system-ui,sans-serif';
      const card = document.createElement('div');
      card.style.cssText = 'background:#fffaf0;border:3px solid #c2554a;border-radius:18px;padding:14px 16px;width:min(92vw,400px);max-height:86vh;overflow:auto;box-shadow:0 8px 0 #9a3f36;color:#3b2a14';
      const h = document.createElement('h3'); h.textContent = '🍳 Nhà bếp cấp ' + L; h.style.margin = '0 0 4px';
      const bank = document.createElement('p'); bank.style.margin = '0 0 8px'; bank.textContent = 'Két: ' + H.bank.fruit + ' 🍎 · ' + H.bank.gem + ' 💎';
      card.append(h, bank);
      // chọn bé: các bé chưa lớn hẳn, nhỏ nhất trước (tối đa 8)
      const hungryList = H.babies.map((b, i) => ({ b, i })).filter(x => x.b.s < 1).sort((a, c) => a.b.s - c.b.s).slice(0, 8);
      let pick = hungryList.length ? hungryList[0].i : -1;
      const who = document.createElement('div'); who.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px;margin:4px 0 10px';
      const chips = [];
      for (const { b, i } of hungryList) {
        const c = document.createElement('button'); c.className = 'kitKid'; c.dataset.i = i;
        c.textContent = (b.hp > Date.now() ? '😄 ' : '🦖 ') + Math.round(b.s * 100) + '%';
        c.style.cssText = 'padding:8px 10px;border-radius:12px;border:2px solid #fff;font:inherit;background:#e6e0d4;color:#3b2a14';
        c.onclick = () => { pick = i; chips.forEach(x => { x.style.borderColor = +x.dataset.i === pick ? '#3b2a14' : '#fff'; }); };
        chips.push(c); who.append(c);
      }
      chips.forEach(x => { x.style.borderColor = +x.dataset.i === pick ? '#3b2a14' : '#fff'; });
      if (hungryList.length) { const t = document.createElement('b'); t.textContent = 'Chọn bé'; card.append(t, who); }
      else { const t = document.createElement('p'); t.textContent = H.babies.length ? 'Các bé đều lớn hẳn rồi, đang đi làm ở vườn!' : 'Chưa có khủng long con nào trong chuồng.'; card.append(t); }
      for (const D of DISH) {
        const r = document.createElement('div'); r.style.cssText = 'display:flex;align-items:center;gap:10px;margin:6px 0';
        const t = document.createElement('div'); t.style.flex = '1'; const b1 = document.createElement('b'); b1.textContent = D.ic + ' ' + D.vi;
        const sm = document.createElement('small'); sm.style.cssText = 'display:block;opacity:.75'; sm.textContent = D.k > L ? 'Cần Nhà bếp cấp ' + D.k : D.id === 'berry' ? 'Lớn thêm 10%' : D.id === 'stew' ? 'Lớn thêm 25%' : 'Lớn thêm 40%';
        t.append(b1, sm);
        const ok = D.k <= L && pick >= 0 && H.bank.fruit >= (D.cost.fruit || 0) && H.bank.gem >= (D.cost.gem || 0);
        const b = document.createElement('button'); b.className = 'kitDish kitDish-' + D.id; b.textContent = price(D.cost); b.disabled = !ok;
        b.style.cssText = 'min-width:86px;padding:8px 10px;border-radius:12px;border:0;font:inherit;background:' + (ok ? '#ffd23f' : '#e6e0d4') + ';color:#3b2a14';
        b.onclick = () => { const i = pick; kitClose(p); feedKid(p, i, D.id); };
        r.append(t, b); card.append(r);
      }
      if (L < 3) {
        const u = document.createElement('button'); u.className = 'kitUp'; u.textContent = 'Nâng Nhà bếp (' + COST[L] + ' sao)'; u.style.cssText = 'margin-top:8px;width:100%;padding:10px;border-radius:12px;border:0;font:inherit;background:#f0d9a8;color:#3b2a14';
        u.onclick = () => { kitClose(p); upgrade(p, 'kitchen'); }; card.append(u);
      }
      const x = document.createElement('button'); x.textContent = 'Đóng'; x.className = 'kitX'; x.style.cssText = 'margin-top:10px;width:100%;padding:10px;border-radius:12px;border:0;font:inherit;background:#c2554a;color:#fff';
      x.onclick = () => kitClose(p); card.append(x);
      el.append(card); el.addEventListener('pointerdown', e => { if (e.target === el) kitClose(p); });
      el.addEventListener('keydown', e => { if (e.key === 'Escape') kitClose(p); });
      document.body.append(el); x.focus(); kitEl = el;
    }
    let shopEl = null;
    function shopClose(p) { if (shopEl) { shopEl.remove(); shopEl = null; } if (p) p.busy = false; }
    function shopOpen(p) {
      if (shopEl) return; p.busy = true;
      const d = H.deco || {}, el = document.createElement('div'); el.id = 'homeShop';
      el.style.cssText = 'position:fixed;inset:0;z-index:9;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,.35);font:600 16px Nunito,system-ui,sans-serif';
      const card = document.createElement('div');
      card.style.cssText = 'background:#fffaf0;border:3px solid #6fb04a;border-radius:18px;padding:14px 16px;width:min(92vw,380px);max-height:86vh;overflow:auto;box-shadow:0 8px 0 #4f8f30;color:#3b2a14';
      const h = document.createElement('h3'); h.textContent = '🎨 Quầy trang trí'; h.style.margin = '0 0 4px';
      const bank = document.createElement('p'); bank.className = 'shBank'; bank.style.margin = '0 0 10px'; bank.textContent = 'Két: ' + H.bank.fruit + ' 🍎 · ' + H.bank.gem + ' 💎';
      card.append(h, bank);
      const row = (label, sub, btn, on, fn, cls) => {
        const r = document.createElement('div'); r.style.cssText = 'display:flex;align-items:center;gap:10px;margin:6px 0';
        const t = document.createElement('div'); t.style.flex = '1'; const b1 = document.createElement('b'); b1.textContent = label; const sm = document.createElement('small'); sm.style.cssText = 'display:block;opacity:.75'; sm.textContent = sub; t.append(b1, sm);
        const b = document.createElement('button'); b.textContent = btn; b.disabled = !on; b.className = cls;
        b.style.cssText = 'min-width:86px;padding:8px 10px;border-radius:12px;border:0;font:inherit;background:' + (on ? '#ffd23f' : '#e6e0d4') + ';color:#3b2a14';
        b.onclick = fn; r.append(t, b); card.append(r);
      };
      const can = c => (!c.fruit || H.bank.fruit >= c.fruit) && (!c.gem || H.bank.gem >= c.gem);
      for (const it of DECO) row(it.ic + ' ' + it.vi, '“' + it.en + '”', d[it.id] ? 'Đã có' : price(it.cost), !d[it.id] && can(it.cost), () => buy(p, it.id, ''), 'shBuy shBuy-' + it.id);
      const sw = document.createElement('div'); sw.style.cssText = 'margin:10px 0 4px'; const sl = document.createElement('b'); sl.textContent = '🖌️ Sơn mái nhà (' + price(ROOF_COST) + ')'; sw.append(sl);
      const pal = document.createElement('div'); pal.style.cssText = 'display:flex;gap:8px;flex-wrap:wrap;margin-top:6px';
      for (const [k, [c, en, vi]] of Object.entries(ROOF)) {
        const b = document.createElement('button'); b.className = 'shRoof shRoof-' + k; b.title = en + ' (' + vi + ')'; b.setAttribute('aria-label', 'Sơn mái màu ' + vi + ' (' + en + ')');
        const cur = (d.roof || 'green') === k; b.disabled = cur || !can(ROOF_COST);
        b.style.cssText = 'width:48px;height:48px;border-radius:50%;border:' + (cur ? '4px solid #3b2a14' : '2px solid #fff') + ';background:#' + c.toString(16).padStart(6, '0') + ';opacity:' + (b.disabled && !cur ? .45 : 1);
        b.onclick = () => buy(p, 'roof', k); pal.append(b);
      }
      sw.append(pal); card.append(sw);
      const x = document.createElement('button'); x.textContent = 'Đóng'; x.className = 'shX'; x.style.cssText = 'margin-top:12px;width:100%;padding:10px;border-radius:12px;border:0;font:inherit;background:#6fb04a;color:#fff';
      x.onclick = () => shopClose(p); card.append(x);
      el.append(card); el.addEventListener('pointerdown', e => { if (e.target === el) shopClose(p); });
      el.addEventListener('keydown', e => { if (e.key === 'Escape') shopClose(p); });
      document.body.append(el); x.focus(); shopEl = el;
    }
    function buy(p, id, c) {
      shopClose(p);
      const it = DECO.find(x => x.id === id), name = it ? it.vi + ' (' + it.en + ')' : 'Sơn mái ' + ROOF[c][2] + ' (' + ROOF[c][1] + ')';
      if (G.say) G.say(it ? it.en : ROOF[c][1]);
      G.ask(p, G.makeQ('g', p), async ok => {
        if (!ok) { G.toast('Chưa đúng. Thử lại để mua ' + name + ' nhé!', p.i); return; }
        const d = await spend('deco', { id, c }, p); if (!d) return;
        if (d.err) { G.toast(d.err === 'poor' ? 'Két không đủ để mua ' + name + '.' : d.err === 'owned' ? 'Bạn có ' + name + ' rồi!' : 'Chưa mua được. Thử lại nhé!', p.i); return; }
        G.SFX.good(); const q = p.d.g.position; G.FX.sparkle(q.x, q.y + 1, q.z);
        G.toast('Đã có ' + name + '! Tổ đẹp hơn rồi.', p.i);
      });
    }

    function upgrade(p, k) {
      const L = lv(k); if (L >= 3) { G.toast(BN[k] + ' đã ở cấp cao nhất rồi!', p.i); return; }
      if (!online) { G.toast('Cần có mạng để xây. Thử lại sau nhé!', p.i); return; }
      const c = COST[L]; if (p.stars < c) { G.toast('Cần ' + c + ' sao để ' + (L ? 'nâng cấp ' : 'xây ') + BN[k] + '. Bạn đang có ' + p.stars + ' sao.', p.i); return; }
      G.ask(p, G.makeQ('v', p), ok => {
        if (!ok) { G.toast('Chưa đúng. Thử lại để xây nhé!', p.i); return; }
        const lv0 = nestOf(H.bld).lv; p.stars -= c; wseq++; H.bld = { ...H.bld, [k]: L + 1 }; const N = nestOf(H.bld); G.floatText(p.d.g.position, '-' + c + ' sao', '#ffd23f', p.i);
        const q = grp[k].position; G.FX.sparkle(q.x, q.y + 2, q.z); G.SFX.good();
        const nw = Object.keys(SLOT_LV).filter(n => SLOT_LV[n] === N.lv).map(n => BN[n]);
        if (N.lv > lv0) {   /* lên cấp Tổ: pháo sáng quanh nhà và báo chuồng chứa thêm */
          for (let j = 0; j < 6; j++) setTimeout(() => G.FX.sparkle(q.x + Math.cos(j * 1.05) * 3, q.y + 2 + (j % 3), q.z + Math.sin(j * 1.05) * 3), j * 160);
          G.toast('🎉 Tổ lên cấp ' + N.lv + '! Chuồng chứa được ' + N.max + ' khủng long con.' + (nw.length ? ' Mở ô xây ' + nw.join(', ') + ' ở vòng ngoài!' : ''), p.i);
        } else G.toast(BN[k] + ' lên cấp ' + (L + 1) + ': ' + BFX[k] + (N.next ? ' (Tổ cấp ' + (N.lv + 1) + ' cần ' + (N.next - N.pts) + ' điểm nữa)' : '') + '!', p.i);
        G.saveAll(true); render(); put();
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
      intro: G.VISIT ? '' : 'Đây là Tổ của bạn! Thu hoạch quả, xây vườn và mỏ bằng sao, thăm các bé khủng long con.',
      wr: R0, islk: 1, nprey: 0, nbush: 0, nchest: 0, nests: [], noBig: 1,
      lake: { x: -15, z: -6, r: 4, shore: 6 },
      // chỗ trống (không mọc cây, nấm, đá): quanh mỗi ô, và phủ cả phòng đi lại được của Nhà bếp / Kho đồ (cây chỉ bị chặn trong khoảng 4.5 m quanh mỗi điểm)
      slots: Object.assign(Object.fromEntries(Object.entries(AT).map(([k, v]) => [k, [v[0], v[1], v[2] + 3]])),
        ...Object.entries(ROOM).map(([k, R]) => Object.fromEntries([[-4.8, -2.5], [0, -2.5], [4.8, -2.5], [-4.8, 1.5], [0, 1.5], [4.8, 1.5], [-2.4, 5], [2.4, 5]].map(([x, z], i) => [k + 'Room' + i, [R.c[0] + x, R.c[1] + z, 4.5]])))),
      trees: [Math.round(14 * KA), Math.round(12 * KA)], flowers: Math.round(360 * KA),   // đất rộng thì thêm cây, hoa theo diện tích
      build() {
        const { solids } = G;
        for (const k in AT) if (k !== 'gate' && k !== 'pen') solids.push({ x: AT[k][0], z: AT[k][1], r: AT[k][2] });
        for (const [x, z] of penPosts()) solids.push({ x, z, r: .55 });   // hàng rào chuồng: chừa cửa ở phía +z
        for (const s of [-1, 1]) solids.push({ x: s * 2.6, z: AT.gate[1], r: .5 });
        render();
      },
      tick(dt) {
        tt += dt; const { P, started, hAt, turn, animDino } = G;
        if (inside && P[0]) { const R = ROOM[inside], q = P[0].d.g.position; if (q.z > R.c[1] + R.d / 2 + .6 || Math.abs(q.x - R.c[0]) > R.w / 2 + 1.5) leaveRoom(null); }   // bước qua cửa ra ngoài là tự ra
        if (!inited && started && P[0] && P[0].code) { inited = 1; me = P[0]; load(); }
        if (inited && !online && !loading && Date.now() >= rT) load();   // giờ thật: máy chậm thì giờ trong game (dt) trôi rất chậm
        if (inited && (refT -= dt) <= 0) { refT = 60; if (VISIT) { if (online) loadPub().then(ok => ok && render()); } else refresh(); }
        net.tick(dt);
        if (grp.yard && grp.yard.userData.y !== (y => y.fruit + ':' + y.gem)(yardNow())) buildYard();
        if (me && sig && JSON.stringify(want()) !== sig && !putT) putT = setTimeout(() => { putT = 0; put(); }, 1500);   // đồ mới, đổi tên/khủng long: gửi lại
        if (Math.floor(tt / 40) !== Math.floor((tt - dt) / 40) && H.babies.length + queue().length > SHOW()) spawnKids();
        /* vẽ đủ khớp cho FULL() con gần bé nhất, các con khác dùng bản một mesh */
        if (me && kids.length) { const q = me.d.g.position; kids.map(k => [Math.hypot(k.d.g.position.x - q.x, k.d.g.position.z - q.z), k]).sort((a, b) => a[0] - b[0])
          .forEach(([dd, k], i) => { if (!k.L) return; const full = i < FULL() && dd < 16; k.L.hi.visible = full; k.L.lo.visible = !full; k.full = full; }); }
        kids.forEach(k => {
          const g = k.d.g.position; k.ph += dt; if (Math.sin(k.ph * .7) > .2) k.dir += (Math.random() - .5) * dt * 2;
          const w = k.go && k.go[0], lim = PEN_H - 1, C = k.wk ? AT.orchard : AT.pen, LM = k.wk ? 4.2 : lim, CZ = k.wk ? C[1] + 3.4 : C[1];
          const tx = w ? w[0] : Math.max(C[0] - LM, Math.min(C[0] + LM, k.hx + Math.cos(k.dir) * 2)), tz = w ? w[1] : Math.max(CZ - LM, Math.min(CZ + LM, k.hz + Math.sin(k.dir) * 2)),
            dx = tx - g.x, dz = tz - g.z, d = Math.hypot(dx, dz), sp = d > .3 ? (w ? 2.6 : 1.2) : 0;
          if (w && !sp) k.go.shift();
          if (sp) { g.x += dx / d * sp * dt; g.z += dz / d * sp * dt; turn(k.d.g, Math.atan2(dx, dz), Math.min(1, dt * 4)); }
          g.y = hAt(g.x, g.z) + (k.joy ? Math.abs(Math.sin(k.ph * 4)) * .22 : 0); if (k.full !== false) animDino(k.d, sp / 1.5, dt);   // bé vui nhảy nhót
        });
      },
      cand(p, q, k) {
        const near = (n, r) => Math.hypot(q.x - AT[n][0], q.z - AT[n][1]) < (AT[n][2] + r) * k, pos = n => grp[n] ? grp[n].position : { x: AT[n][0], y: 0, z: AT[n][1] };
        if (VISIT) {                                     // thăm tổ bạn: chỉ xem, tặng quà, đột kích
          if (!online) return;
          if (near('gate', 2.6)) return { type: 'h_gift', pos: pos('gate'), lbl: 'Tặng quà (' + GIFT + ' 🍎)' };
          if (near('raid', 2.4)) return { type: 'h_vraid', pos: pos('raid'), lbl: 'Đột kích tổ này' };
          if (near('yard', 2.4)) { const y = yardNow(); return { type: 'h_vyard', pos: pos('yard'), lbl: 'Kho ngoài: ' + y.fruit + ' 🍎' + (y.gem ? ', ' + y.gem + ' 💎' : '') }; }
          if (near('pen', 1.2)) return { type: 'h_vkids', pos: pos('pen'), lbl: 'Chào khủng long con' };
          if (near('shelf', 2.4)) return { type: 'h_shelf', pos: pos('shelf'), lbl: 'Xem kệ đồ' };
          for (const n in BUILD) if (open(n) && near(n, 2.6)) return { type: 'h_vbld', o: n, pos: pos(n), lbl: BN[n] + (lv(n) ? ' cấp ' + lv(n) : ' (chưa xây)') };
          return;
        }
        if (near('yard', 2.4)) { const y = yardNow(); return { type: 'h_yard', pos: pos('yard'), lbl: 'Thu hoạch (' + y.fruit + ' 🍎' + (y.gem ? ', ' + y.gem + ' 💎' : '') + ')' }; }
        if (near('shelf', 2.4)) return { type: 'h_shelf', pos: pos('shelf'), lbl: 'Xem kệ đồ' };
        if (near('pen', 1.2)) return { type: 'h_kids', pos: pos('pen'), lbl: hungry() >= 0 ? 'Cho ăn (' + FEED + ' 🍎)' : 'Thăm khủng long con' };
        if (near('nursery', 2.6)) return { type: 'h_nest', pos: pos('nursery'), lbl: 'Nhà ấp trứng' };
        if (near('raid', 2.4)) return { type: 'h_raid', pos: pos('raid'), lbl: 'Đi cướp đồ' };
        if (near('shop', 2.4)) return { type: 'h_shop', pos: pos('shop'), lbl: 'Quầy trang trí' };
        if (inside) {                                       // trong phòng: chỉ có đồ trong phòng
          const R = ROOM[inside], at = (x, z) => Math.hypot(q.x - (R.c[0] + x), q.z - (R.c[1] + z)) < 1.9 * k, P3 = (x, z) => ({ x: R.c[0] + x, y: G.hAt(R.c[0] + x, R.c[1] + z), z: R.c[1] + z });
          if (at(0, R.d / 2 - .2)) return { type: 'h_out', pos: P3(0, R.d / 2), lbl: 'Ra ngoài' };
          if (inside === 'kitchen' && at(-.4, -R.d / 2 + 1)) return { type: 'h_kit', o: 'kitchen', pos: P3(-.4, -R.d / 2 + .6), lbl: 'Nấu cho bé (bếp cấp ' + lv('kitchen') + ')' };
          if (inside === 'store' && at(0, -.4)) return { type: 'h_shelf', pos: P3(0, -.4), lbl: 'Xem đồ trong kho' };
          return;
        }
        if (open('kitchen') && lv('kitchen') >= 1 && near('kitchen', 2.6)) return { type: 'h_in', o: 'kitchen', pos: pos('kitchen'), lbl: 'Vào Nhà bếp cấp ' + lv('kitchen') };
        if (open('store') && lv('store') >= 1 && near('store', 2.6)) return { type: 'h_in', o: 'store', pos: pos('store'), lbl: 'Vào Kho đồ cấp ' + lv('store') };
        for (const n in BUILD) if (open(n) && near(n, 2.6)) { const L = lv(n); return { type: 'h_up', o: n, pos: pos(n), lbl: L >= 3 ? BN[n] + ' cấp 3' : (L ? 'Nâng ' : 'Xây ') + BN[n] + ' (' + COST[L] + ' sao)' }; }
      },
      act(p, c) {
        if (c.type === 'h_yard') collect(p);
        else if (c.type === 'h_up') upgrade(p, c.o);
        else if (c.type === 'h_gift') gift(p);
        else if (c.type === 'h_vraid') { if (!raiding) go(p, { hid: VISIT, name: H.name }, false); }
        else if (c.type === 'h_vyard') G.toast('Kho ngoài của ' + H.name + '. Muốn lấy của thì tới cột kiếm đột kích nhé!', p.i);
        else if (c.type === 'h_vkids') { kids.forEach(k => { k.d.roar = .8; }); G.SFX.roar(0, true); G.toast(H.babies.length ? H.name + ' có ' + H.babies.length + ' bé khủng long con. Các bé chào bạn đấy!' : 'Tổ của ' + H.name + ' chưa có khủng long con.', p.i); }
        else if (c.type === 'h_vbld') G.toast(BN[c.o] + (lv(c.o) ? ' cấp ' + lv(c.o) + ': ' + BFX[c.o] + '.' : ' chưa xây.'), p.i);
        else if (c.type === 'h_shelf') {
          const n = (VISIT ? H.shelf || [] : p.items).map(id => (G.ITEMS.find(it => it.id === id) || {}).n).filter(Boolean);
          G.toast(n.length ? (VISIT ? 'Kệ của ' + H.name + ' có ' : 'Kệ có ') + n.length + ' món: ' + n.slice(0, 6).join(', ') + (n.length > 6 ? '…' : '') : 'Kệ còn trống. Mở rương, xong chương để có đồ nhé!', p.i);
        } else if (c.type === 'h_kids') feedKid(p);
        else if (c.type === 'h_nest') G.toast('Nhà ấp trứng. Các bé khủng long con ở trong chuồng bên cạnh, tới đó để cho ăn nhé!', p.i);
        else if (c.type === 'h_kit') kitOpen(p);
        else if (c.type === 'h_in') enterRoom(p, c.o);
        else if (c.type === 'h_out') leaveRoom(p);
        else if (c.type === 'h_shop') shopOpen(p);
        else if (c.type === 'h_raid') raidOpen(p);
        else return false;
        return true;
      },
      hud() { if (VISIT) { const y = yardNow(); return 'Thăm tổ · ' + H.babies.length + ' khủng long con · kho ngoài 🍎 ' + y.fruit + (y.gem ? ' · 💎 ' + y.gem : '') + (net.owner ? ' · 🟢 chủ ở nhà' : ''); }
        const y = yardNow(), N = nestOf(H.bld), n = Math.min(N.max, H.babies.length + queue().length); return 'Tổ cấp ' + N.lv + ' · ' + n + '/' + N.max + ' khủng long con · 🍎 ' + (H.bank.fruit + y.fruit) + ' · 💎 ' + (H.bank.gem + y.gem) + (H.work ? ' · 🧑‍🌾 ' + H.work + ' bé đi làm' : '') + (H.raid && H.raid.shield > 0 ? ' · 🛡️' : ''); },
      misT() { return 'Tổ của ' + (VISIT ? H.name || 'bạn' : me ? me.name : 'bạn'); },
      done() { return false; },
      guide() { if (VISIT) return [{ x: AT.gate[0], z: AT.gate[1] - 2 }]; const y = yardNow(), kids = H.babies.length + queue().length; const n = hungry() >= 0 && H.bank.fruit >= FEED ? 'pen' : y.fruit >= 5 || y.gem >= 2 ? 'yard' : kids ? 'pen' : 'yard'; return [{ x: AT[n][0], z: AT[n][1] }]; },
      guideMsg: 'Đi tới chuồng để cho bé khủng long con ăn, hoặc ra kho ngoài để thu hoạch nhé!',
      dbg: () => ({ R0, blds: Object.keys(grp).filter(k => grp[k]), H, online, visit: VISIT, net: { owner: net.owner, n: net.n, on: net.on, av: net.av }, shop: !!shopEl, kit: !!kitEl, inside, room: ROOM, enter: n => enterRoom(G.P[0], n), workers: kids.filter(k => k.wk).length, joyful: kids.filter(k => k.joy).length, raid: !!raidEl, raiding, hungry: hungry(), kids: kids.length, arrived: kids.filter(k => k.arr).length, full: kids.filter(k => k.full !== false).length, at: AT, yard: yardNow(), q: queue().length, redraw() { shown = ''; render(); } }),   // cho test E2E và chụp ảnh
    };
  });
})();
