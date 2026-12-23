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
     boss         (tùy chọn) trận đấu boss sau khi đủ mục tiêu: {n tên, at [x, z], r bán kính đấu, m [khối], sc, skin màu thân (khối cùng màu này đổi sang col khi boss yếu), col, lbl chữ nút, win câu tiếng Anh khi thắng}.
                  Đấu 3 vòng (Từ vựng, Nghe, Xếp câu) bằng tiến độ chung DR như Rồng lửa chương 10; thắng thì xong chương.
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
    const BS = S.boss || null; let BG = null;                      // boss (nếu có): nhóm 3D
    const goalMet = () => G.shells >= G.goalN();
    const ROUND = ['Từ vựng', 'Nghe', 'Xếp câu'];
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
      if (BS && goalMet()) return bossPanel(box);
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
    const bossPanel = box => {
      const { DR, drNeed } = G; box.hidden = DR.r >= 3;
      $('#tmT').textContent = S.tT; $('#tmN').textContent = 'Đấu ' + BS.n + ': vòng ' + Math.min(DR.r + 1, 3) + '/3';
      const L = $('#tmL'), sig = 'boss:' + DR.r + ':' + DR.h; if (sig === box.dataset.sig) return; box.dataset.sig = sig; L.innerHTML = '';
      for (const t of ['Ra chỗ ' + BS.n + ' đang đứng, bấm nút để đấu.', 'Vòng ' + Math.min(DR.r + 1, 3) + ': ' + ROUND[Math.min(DR.r, 2)] + ' · ' + DR.h + '/' + drNeed() + ' câu đúng']) { const r = document.createElement('p'), tx = document.createElement('span'); tx.textContent = t; r.append(tx); L.appendChild(r); }
    };
    const bossHurt = quiet => {
      if (!BG) return; const { DR, FX, SFX } = G; BG.scale.setScalar(BS.sc * (1 - DR.r * .15));
      if (DR.r >= 3) BG.traverse(o => { if (o.isMesh && o.userData.skin) o.material.color.set(BS.col); });
      if (!quiet) { const g = BG.position; FX.sparkle(g.x, g.y + 4, g.z); SFX.splash(); SFX.rumble(); }
    };
    const bossWake = () => { if (!BG || BG.visible) return; BG.visible = true; G.SFX.roar(G.panOf(BG.position)); G.toast(BS.n + ' xuất hiện! Cả đội ra chỗ nó đứng, đấu 3 vòng: Từ vựng, Nghe, Xếp câu.'); upd(true); };
    const lmk = {}; S.marks.forEach(m => { lmk[m.k] = { x: m.x, z: m.z, n: m.n, h: m.h || 5 }; });
    const slots = {}; S.marks.forEach(m => { slots[m.k] = [m.x, m.z, (m.r || 4) + 2]; }); if (BS) slots.boss = [BS.at[0], BS.at[1], (BS.r || 10) + 2]; TH.forEach((t, i) => { slots['t' + i] = [t.at[0], t.at[1], 3]; });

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
        if (BS) { /* boss: ẩn tới khi đủ mục tiêu; thân tô màu (userData.skin) đổi màu khi yếu */
          BG = new G.THREE.Group(); const [x, z] = BS.at; PRIM(G, BG, BS.m); BG.traverse(o => { if (o.isMesh && o.material.color.getHex() === BS.skin) { o.material = o.material.clone(); o.userData.skin = 1; } });
          BG.position.set(x, hAt(x, z), z); BG.scale.setScalar(BS.sc); BG.visible = false; scene.add(BG);
        }
      },
      ...(BS ? {
        shUpd() { if (goalMet()) bossWake(); upd(true); },
        drUpd() { if (BG) { BG.visible = goalMet(); bossHurt(true); } upd(true); },
        done() { return G.DR.r >= 3; },
        hud() { const { DR, drNeed } = G; return goalMet() ? 'vòng ' + Math.min(DR.r + 1, 3) + '/3 · ' + DR.h + '/' + drNeed() : ''; },
        misT() { return goalMet() ? 'Đấu ' + BS.n + ' (bấm nút ở chỗ nó đứng)' : ''; },
      } : {}),
      tick(dt) {
        const { P, hAt, has, shells } = G; tt += dt;
        if (BG && BG.visible) { BG.position.y = G.hAt(BG.position.x, BG.position.z) + Math.sin(tt * 1.3) * .35; BG.rotation.y = Math.sin(tt * .4) * .25; }
        else if (BG && goalMet()) bossWake();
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
        const { shells, goalN, dist, hAt, DR } = G;
        if (BS && goalMet()) { if (DR.r < 3 && Math.hypot(q.x - BS.at[0], q.z - BS.at[1]) < (BS.r || 10) * k) return { type: 'boss', pos: { x: BS.at[0], y: hAt(BS.at[0], BS.at[1]), z: BS.at[1] }, lbl: BS.lbl || 'Đấu ' + BS.n }; return; }
        if (shells >= goalN()) return;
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
        } else if (c.type === 'boss') { const { DR, makeQ, makeOrderQ } = G, r = DR.r;
          ask(p, r === 0 ? makeQ('v', p) : r === 1 ? makeQ('l', p) : makeOrderQ(p), ok => { if (ok) world('boss', r, p.i); else { SFX.splash(); toast(BS.n + ' quẫy mạnh! Cả đội cố lên!', p.i); } });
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
        if (k === 'boss') {
          const { DR, drNeed, SFX, say, floatText, FX, toast } = G; if (i !== DR.r) return true; DR.h++; p.stars += 15; const o = BG.position; FX.sparkle(o.x, o.y + 4, o.z); SFX.good(); floatText(p.d.g.position, '+15 sao', '#ffd23f', p.i);
          if (DR.h >= drNeed()) { DR.r++; DR.h = 0; bossHurt(); toast(DR.r < 3 ? BS.n + ' yếu đi! Vòng ' + (DR.r + 1) + ': ' + ROUND[DR.r] + '.' : BS.n + ' đã thành bạn của đảo!');
            if (DR.r >= 3 && BS.win) setTimeout(() => say(BS.win), 1200); }
          upd(true); return true;
        }
        if (k !== 'give') return undefined;
        const { floatText, castleUpd, toast, goalN, FX, SFX, has } = G;
        if (i !== G.shells) return true; const a = A[ORD[i]]; G.shells++; FA = -1; FP = -1;
        const n = 20 + (S.item && has(p, S.item) ? 5 : 0); p.stars += n; floatText(p.d.g.position, '+' + n + ' sao', '#ffd23f', p.i);
        if (a) { FX.sparkle(a.g.position.x, a.g.position.y + 1, a.g.position.z); SFX.good(); }
        castleUpd(); upd(true); toast(p.name + ' giao xong! ' + Math.min(G.shells, goalN()) + '/' + goalN());
        return true;
      },
      dbg: () => ({ boss: !!(BG && BG.visible), BS: BS && { x: BS.at[0], z: BS.at[1] }, t: tgt(), FA, FP, A: A.map(a => ({ w: TH[a.i].w, x: a.g.position.x, z: a.g.position.z })), ST: { x: ST.x, z: ST.z, r: ST.r || 4 } }), // cho test E2E
      snap() { return { f: [FA, FP] }; },
      apply(cx) { if (cx && Array.isArray(cx.f)) { FA = cx.f[0]; FP = cx.f[1]; upd(); } },
      guide(p) {
        if (BS && goalMet()) return [{ x: BS.at[0], z: BS.at[1] }];
        const t = tgt(); if (t < 0) return [];
        if (FA === t && FP === p.i) return [{ x: ST.x, z: ST.z }];
        const a = A[t]; return a ? [{ x: a.g.position.x, z: a.g.position.z }] : [];
      },
    };
  };
})();
