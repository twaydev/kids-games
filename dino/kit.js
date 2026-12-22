/* Khung chương "Tìm theo thẻ, dẫn về" cho chương 21 trở đi (dino/kit.js).
   Mỗi chương chỉ khai báo dữ liệu (cảnh, 8 vật cần tìm, thẻ gợi ý theo cấp, câu hỏi) trong dino/ch/chN.js:
     DinoKit(N, SPEC)   (hàm DinoKit nằm ở chapters.js, nó đăng ký DinoCh(N, G => DINO_KIT(G, N, SPEC)))
   Cách chơi (giống chương 11): thẻ ở khung #tmap tả một vật theo cấp của bé (Starters ngắn, Movers thêm màu/chỗ, Flyers
   đố). Bé tìm đúng vật, bấm nút "Là cái này!", trả lời đúng câu hỏi thì vật đi theo, dẫn về điểm giao (station) rồi
   bấm "Giao" để +20 sao và +1 mục tiêu. Thứ tự vật cố định (ORD) nên mọi máy online cùng một mục tiêu; số vật đã giao là
   `shells` chung. Khóa riêng của chương: cx.f = [vật đang đi theo, người dẫn].

   SPEC:
     tT, cN       tên khung (vd 'Thú của công viên') và chữ sau số mục tiêu (vd 'đã về chuồng')
     intro        câu giới thiệu
     lbl, give    chữ nút khi chọn vật và khi giao
     item         id vật thưởng của chương (có thêm 5 sao mỗi lần giao)
     station      khóa của địa điểm giao trong marks
     marks        [{k, x, z, n, h, r, m: [khối], ry}] địa điểm: tên tiếng Anh n, cao h (cho bảng tên), bán kính chặn r
     things       [{w, e, at: [x, z], m: [khối], sc, c: {starters, movers, flyers}, q: {movers, flyers}}]
                  q: [câu có ___, đáp án, sai1, sai2, sai3]; thiếu thì lấy câu từ vựng theo chủ đề chương
     ord          thứ tự cần tìm (mặc định xen kẽ)
     look         tone, tuft, trees, flowers, crit, ground, tint, mt, rock, grassK, glare, smooth, env... (móc cảnh chung)
   Khối: [loại, màu, [kích thước], [x, y, z], [xoay], [co giãn]]; loại s cầu(r) b hộp(w,h,d) c trụ(rt,rb,h) k nón(r,h) o vòng(r,ống) */
(function () {
  const PRIM = (G, g, list) => {
    const { THREE, mesh } = G;
    for (const [t, c, a, p, r, s] of list) {
      const geo = t === 's' ? new THREE.SphereGeometry(a[0], 10, 8) : t === 'b' ? new THREE.BoxGeometry(a[0], a[1], a[2]) : t === 'c' ? new THREE.CylinderGeometry(a[0], a[1], a[2], a[3] || 10)
        : t === 'k' ? new THREE.ConeGeometry(a[0], a[1], a[2] || 10) : new THREE.TorusGeometry(a[0], a[1], 6, 16);
      const o = mesh(geo, c, p[0], p[1], p[2], g); if (r) o.rotation.set(r[0], r[1], r[2]); if (s) o.scale.set(s[0], s[1], s[2]);
    }
  };
  globalThis.DINO_KIT = (G, N, S) => {
    const $ = s => document.querySelector(s);
    const TH = S.things, ORD = S.ord || TH.map((_, i) => i).sort((a, b) => ((a * 5 + 3) % TH.length) - ((b * 5 + 3) % TH.length) || a - b);
    const ST = S.marks.find(m => m.k === S.station);
    const A = [];                                                 // vật: {i, g, b, ph, hx, hz}
    let FA = -1, FP = -1, tt = 0;                                 // vật đang đi theo, người dẫn
    const tgt = () => G.shells < TH.length ? ORD[G.shells] : -1;
    const lvOf = p => p.lv || G.LK;
    const clue = (i, lv) => TH[i].c[lv] || TH[i].c.starters;
    const slot = j => { const a = j * 2.4 + .5, r = 5 + (j % 2) * 1.8; return { x: ST.x + Math.cos(a) * r, z: ST.z + Math.sin(a) * r }; };
    const home = t => { let [x, z] = t.at; const K = G.LAKE; if (K) { const d = Math.hypot(x - K.x, z - K.z); if (d < K.r + 1.5) { x = K.x + (x - K.x) / (d || 1) * (K.r + 1.5); z = K.z + (z - K.z) / (d || 1) * (K.r + 1.5); } } return [x, z]; };

    /* câu hỏi sau khi chọn đúng vật: câu riêng của vật (Movers, Flyers) hoặc câu từ vựng theo chủ đề */
    function qOf(p, i) {
      const lv = lvOf(p), q = TH[i].q && TH[i].q[lv]; if (!q) return G.makeQ('v', p);
      const [s, ans, ...w] = q, say = s.replace('___', ans);
      return { id: 'kit' + N + '-' + lv[0] + '-' + i, label: say, tag: S.tT, passage: TH[i].e + ' ' + TH[i].w, q: s, opts: G.shuffle([ans, ...w]), ans, say, time: lv === 'flyers' ? 34 : 30 };
    }
    /* ---------- vật động: mọi khối là con của b, compactRig gộp còn 1 draw call ---------- */
    function thing(t) {
      const g = new G.THREE.Group(), b = new G.THREE.Group(); g.add(b); PRIM(G, b, t.m);
      if (G.V2) G.V2.compactRig(g, { colors: true });
      g.scale.setScalar(t.sc || 1.3);
      const bl = G.blobShadow(g, 1); bl.visible = G.SHADOWLESS;
      return { g, b };
    }
    /* ---------- khung thẻ (#tmap) ---------- */
    const upd = force => {
      const { started, NET, P, shells, goalN, SFX, say } = G, box = $('#tmap'); if (!started) { box.hidden = true; return; }
      const ps = NET.role ? [P[NET.me]] : P.filter(p => !p.off), t = tgt(); box.hidden = shells >= goalN();
      $('#tmT').textContent = S.tT; $('#tmN').textContent = Math.min(shells, goalN()) + '/' + goalN() + ' ' + S.cN;
      const L = $('#tmL'), sig = shells + ':' + FA + ':' + FP + ':' + ps.map(p => p.i + lvOf(p)).join('|'); if (sig === box.dataset.sig && !force) return; box.dataset.sig = sig; L.innerHTML = '';
      if (FA >= 0 && FA === t) { const r = document.createElement('p'), lead = P[FP]; r.textContent = (lead ? lead.name : 'Bạn') + ' đang dẫn đi giao ở ' + ST.n + '.'; L.appendChild(r); return; }
      if (t < 0) return;
      const seen = new Set();
      ps.forEach(p => {
        const lv = lvOf(p); if (seen.has(lv)) return; seen.add(lv);
        const s = clue(t, lv), r = document.createElement('p'), tx = document.createElement('span'), b = document.createElement('button'); tx.textContent = s; r.append(tx);
        b.textContent = 'Nghe'; b.onclick = () => { SFX.init(); say(s); }; r.append(b); L.appendChild(r);
      });
    };
    const lmk = {}; S.marks.forEach(m => { lmk[m.k] = { x: m.x, z: m.z, n: m.n, h: m.h || 5 }; });
    const slots = {}; S.marks.forEach(m => { slots[m.k] = [m.x, m.z, (m.r || 4) + 2]; }); TH.forEach((t, i) => { slots['t' + i] = [t.at[0], t.at[1], 3]; });

    return {
      intro: S.intro,
      lmk, slots,
      ...S.look,
      landmarks() { /* địa điểm: tĩnh, gộp mesh */
        const { THREE, scene, hAt, solids } = G;
        for (const m of S.marks) {
          const g = new THREE.Group(); g.position.set(m.x, hAt(m.x, m.z), m.z); g.rotation.y = m.ry || 0; scene.add(g); PRIM(G, g, m.m);
          solids.push({ x: m.x, z: m.z, r: m.r || 4 });
        }
      },
      build() { /* các vật cần tìm (động) */
        const { scene, hAt, rnd } = G;
        TH.forEach((t, i) => {
          const o = thing(t), [x, z] = home(t); o.g.position.set(x, hAt(x, z), z); o.g.rotation.y = rnd() * 6.28; scene.add(o.g);
          A.push({ i, ...o, ph: rnd() * 6, hx: x, hz: z });
        });
      },
      tick(dt) {
        const { P, hAt, has, shells } = G; tt += dt;
        const t = tgt(), done = new Set(ORD.slice(0, Math.min(shells, TH.length)));
        if (FA >= 0 && (FA !== t || !P[FP] || P[FP].off)) { FA = -1; FP = -1; }
        A.forEach(a => {
          const g = a.g.position; let tx = a.hx, tz = a.hz, v = 2.5, follow = false;
          if (done.has(a.i)) { const s = slot(ORD.indexOf(a.i)); tx = s.x; tz = s.z; }
          else if (FA === a.i) { const q = P[FP].d.g.position, ry = P[FP].d.g.rotation.y; tx = q.x - Math.sin(ry) * 2.6; tz = q.z - Math.cos(ry) * 2.6; follow = true; v = Math.max(6.5, Math.hypot(tx - g.x, tz - g.z) * 1.5); }
          const dx = tx - g.x, dz = tz - g.z, d = Math.hypot(dx, dz), st = Math.min(d, v * dt), moving = d > .15;
          if (d > .01) { g.x += dx / d * st; g.z += dz / d * st; }
          if (moving && d > .3) { let e = Math.atan2(dx, dz) - a.g.rotation.y; e = Math.atan2(Math.sin(e), Math.cos(e)); a.g.rotation.y += e * Math.min(1, dt * 6); }
          g.y = hAt(g.x, g.z);
          a.b.position.y = moving ? Math.abs(Math.sin(tt * 9 + a.ph)) * .25 : Math.sin(tt * 2 + a.ph) * .06;
          a.b.rotation.z = !moving && !follow && !done.has(a.i) ? Math.sin(tt * 1.3 + a.ph) * .05 : 0;
        });
      },
      mapUpd: upd,
      cand(p, q, k) {
        const { shells, goalN, dist, hAt } = G; if (shells >= goalN()) return;
        if (FP === p.i && FA === tgt() && Math.hypot(q.x - ST.x, q.z - ST.z) < (ST.r || 4) + 5) return { type: 'give', pos: { x: ST.x, y: hAt(ST.x, ST.z), z: ST.z }, o: FA, lbl: S.give || 'Giao ở đây' };
        const done = new Set(ORD.slice(0, shells));
        for (const a of A) if (!done.has(a.i) && FA !== a.i && dist(q, a.g.position) < 3.6 * k) return { type: 'find', pos: a.g.position, o: a.i, lbl: S.lbl || 'Là cái này!' };
      },
      act(p, c) {
        const { toast, ask, SFX, say, world, track, P } = G;
        if (c.type === 'find') {
          const t = tgt();
          if (FA >= 0 && FA === t) { toast(FP === p.i ? 'Dẫn vật đang đi theo đi giao ở ' + ST.n + ' trước nhé!' : (P[FP] ? P[FP].name : 'Bạn') + ' đang dẫn đi giao. Chờ chút nhé!', p.i); return true; }
          track(p, 'Đọc hiểu', 'kit' + N + '-' + lvOf(p) + '-' + t, clue(t, lvOf(p)), c.o === t);
          if (c.o !== t) { SFX.bad(); G.cheer(p, false); say(clue(c.o, 'movers')); toast('Chưa đúng. Nghe cái này nè, rồi đọc lại thẻ nhé!', p.i); return true; }
          ask(p, qOf(p, t), ok => { if (!ok) { toast('Chưa được. Thử lại nhé!', p.i); return; } world('fol', c.o, p.i); });
        } else if (c.type === 'give') world('give', G.shells, p.i);
        else return false;
        return true;
      },
      world(k, i, p, pi) {
        if (k === 'fol') {
          if (i !== tgt() || FA >= 0) return true; FA = i; FP = pi; const a = A[i];
          if (a) { G.SFX.pop(G.panOf(a.g.position)); G.FX.sparkle(a.g.position.x, a.g.position.y + 1, a.g.position.z); }
          G.toast(p.name + ' tìm đúng rồi! Dẫn đi giao ở ' + ST.n + ' nhé.'); upd(true); return true;
        }
        if (k !== 'give') return undefined;
        const { floatText, castleUpd, toast, goalN, FX, SFX, has } = G;
        if (i !== G.shells) return true; const a = A[ORD[i]]; G.shells++; FA = -1; FP = -1;
        const n = 20 + (S.item && has(p, S.item) ? 5 : 0); p.stars += n; floatText(p.d.g.position, '+' + n + ' sao', '#ffd23f', p.i);
        if (a) { FX.sparkle(a.g.position.x, a.g.position.y + 1, a.g.position.z); SFX.good(); }
        castleUpd(); upd(true); toast(p.name + ' giao xong! ' + Math.min(G.shells, goalN()) + '/' + goalN());
        return true;
      },
      dbg: () => ({ t: tgt(), FA, FP, A: A.map(a => ({ w: TH[a.i].w, x: a.g.position.x, z: a.g.position.z })), ST: { x: ST.x, z: ST.z, r: ST.r || 4 } }), // cho test E2E
      snap() { return { f: [FA, FP] }; },
      apply(cx) { if (cx && Array.isArray(cx.f)) { FA = cx.f[0]; FP = cx.f[1]; upd(); } },
      guide(p) {
        const t = tgt(); if (t < 0) return [];
        if (FA === t && FP === p.i) return [{ x: ST.x, z: ST.z }];
        const a = A[t]; return a ? [{ x: a.g.position.x, z: a.g.position.z }] : [];
      },
    };
  };
})();
