/* Chương 13: Đại hội Thể thao. Sân vận động (stadium) nằm ở vành đất mới phía đông của đảo rộng: đường chạy hình bầu dục
   dài chừng 350 m, 5 cổng câu hỏi và vạch đích. Bé vào vạch xuất phát, đếm ngược rồi chạy một vòng cùng 4 vận động viên
   máy (tốc độ cố định). Tới cổng thì trả lời 1 câu: đúng thì được tăng tốc vài giây, sai thì vẫn chạy tiếp (không phạt).
   Đồng hồ cuộc đua (cả bé lẫn máy) dừng lúc bé đang trả lời, nên máy chậm hay bé đọc chậm vẫn công bằng.
   Về đích trong top 3 thì tính 1 lượt mục tiêu (`shells` chung, qua world('race')). Mỗi bé có cuộc đua riêng (R[p.i]);
   khi online, vận động viên máy hiện theo cuộc đua của chính mình. */
(function () {
  const ORDN = ['first', 'second', 'third', 'fourth', 'fifth'];
  const T = globalThis.DINO_TTS = globalThis.DINO_TTS || [];
  ORDN.forEach(o => T.push('You came ' + o + '!'));
  T.push("Go to the stadium. It's in the east.", 'Three, two, one, go!', 'Run through the gate!');

  /* sân ở vành đất mới phía đông (bán kính gốc 80 + 35): bầu dục bán trục 32 (đông-tây) và 62 (bắc-nam) */
  const E = { cx: 115, cz: 0, a: 32, b: 62 };
  /* chỗ cây, đá, con mồi phải tránh: dọc đường chạy, trong sân, khán đài (nearLmk so khoảng cách từng điểm) */
  const SL = {};
  for (let i = 0; i < 72; i++) { const u = i / 72 * Math.PI * 2; SL['t' + i] = [E.cx + Math.cos(u) * E.a, E.cz + Math.sin(u) * E.b, 6]; }
  for (let x = -E.a + 8; x < E.a; x += 9) for (let z = -E.b + 8; z < E.b; z += 9) if ((x / E.a) ** 2 + (z / E.b) ** 2 < .8) SL['i' + x + '_' + z] = [E.cx + x, E.cz + z, 6];
  for (const z of [-14, -7, 0, 7, 14]) SL['s' + z] = [E.cx + E.a + 10, z, 6];

  DinoCh(13, G => {
    const $ = s => document.querySelector(s);
    const NG = 5, AIV = [7.4, 6.3, 5.5, 4.8], BOOST = 1.65;          // số cổng; tốc độ máy (m/giây); hệ số tăng tốc
    const AIC = [[0xd8483a, 'red'], [0x4a86d8, 'blue'], [0xf0c83a, 'yellow'], [0x9a62c8, 'purple']];
    let TR = null, L = 0, sky = null, ring = null, tt = 0;          // đường chạy: mẫu {x, z, s}, chiều dài L
    const R = {};                                                 // cuộc đua của từng bé: {st, t, cd, next, bt, ask}
    const AI = [];
    /* điểm trên đường chạy theo quãng đường s (0..L), bắt đầu ở phía gần giữa đảo, chạy ngược chiều kim đồng hồ */
    function at(s) {
      s = ((s % L) + L) % L; let lo = 0, hi = TR.length - 1;
      while (hi - lo > 1) { const m = (lo + hi) >> 1; if (TR[m].s <= s) lo = m; else hi = m; }
      const A = TR[lo], B = TR[hi], k = (s - A.s) / Math.max(1e-6, B.s - A.s);
      return { x: A.x + (B.x - A.x) * k, z: A.z + (B.z - A.z) * k, ry: Math.atan2(B.x - A.x, B.z - A.z) };
    }
    const gateS = k => L * (k + 1) / (NG + 1);                     // cổng k (0..NG-1); đích ở s = L
    const rOf = p => R[p.i] || (R[p.i] = { st: 0, t: 0, cd: 0, next: 0, bt: 0, ask: 0 });
    const local = p => !p.off && (!G.NET.role || p.i === G.NET.me);
    const done = () => G.shells >= G.goalN();
    const rankOf = (r, s) => 1 + AIV.filter(v => v * r.t > s).length;   // hạng lúc này (s: quãng bé đã chạy)
    const progS = r => r.next >= NG ? gateS(NG - 1) + 1 : r.next ? gateS(r.next - 1) : 0;

    /* ---------- vận động viên máy: khủng long gọn 1 draw call, áo có màu ---------- */
    function runner(c) {
      const { THREE, mesh, S } = G, g = new THREE.Group(), b = new THREE.Group(); g.add(b);
      const sp = (r, col, x, y, z, sx = 1, sy = 1, sz = 1) => { const o = mesh(S(r, 10, 8), col, x, y, z, b); o.scale.set(sx, sy, sz); return o; };
      const legs = [];
      sp(1, c, 0, 1.25, 0, .5, .55, .7); sp(.75, 0xffffff, 0, 1.3, .2, .5, .4, .62);
      { const n = mesh(new THREE.CylinderGeometry(.2, .28, .7, 8), c, 0, 1.85, .45, b); n.rotation.x = .5; }
      sp(.36, c, 0, 2.2, .8, .9, .85, 1.15); for (const s of [-1, 1]) sp(.06, 0x161616, s * .2, 2.32, 1.06);
      sp(.2, 0xffffff, 0, 2.48, .72, 1.6, .35, 1.4);
      { const t = mesh(new THREE.ConeGeometry(.3, 1.3, 8), c, 0, 1.1, -1.05, b); t.rotation.x = -1.8; }
      for (const x of [-.25, .25]) { const l = mesh(new THREE.CylinderGeometry(.14, .11, .95, 7), new G.THREE.Color(c).multiplyScalar(.75).getHex(), x, .48, 0, b); legs.push(l); }
      if (G.V2) G.V2.compactRig(g, { colors: true });
      g.scale.setScalar(1.25);
      const bl = G.blobShadow(g, .9); bl.visible = G.SHADOWLESS;
      return { g, b };
    }

    /* ---------- khung "Đại hội Thể thao" (#tmap) ---------- */
    const panelUpd = force => {
      const { started, P, shells, goalN, SFX, say } = G, box = $('#tmap'); if (!started) { box.hidden = true; return; }
      box.hidden = done();
      $('#tmT').textContent = 'Đại hội Thể thao'; $('#tmN').textContent = Math.min(shells, goalN()) + '/' + goalN() + ' lần về top 3';
      const ps = P.filter(local), Lb = $('#tmL');
      const rows = ps.map(p => { const r = rOf(p); return r.st === 0 ? ['Tới sân vận động (stadium) phía đông, vào vạch xuất phát.', "Go to the stadium. It's in the east."]
        : r.st === 1 ? ['Chuẩn bị… ' + Math.ceil(r.cd), ''] : ['Cổng ' + Math.min(r.next + 1, NG) + '/' + NG + (r.next >= NG ? ' · chạy về đích!' : '') + ' · hạng ' + rankOf(r, progS(r)), '']; });
      const sig = shells + ':' + rows.map(x => x[0]).join('|'); if (sig === box.dataset.sig && !force) return; box.dataset.sig = sig; Lb.innerHTML = '';
      const seen = new Set();
      rows.forEach(([s, en]) => {
        if (seen.has(s)) return; seen.add(s);
        const r = document.createElement('p'), tx = document.createElement('span'); tx.textContent = s; r.append(tx);
        if (en) { const b = document.createElement('button'); b.textContent = 'Nghe'; b.onclick = () => { SFX.init(); say(en); }; r.append(b); }
        Lb.appendChild(r);
      });
    };

    function finish(p, r) {
      const rank = 1 + AIV.filter(v => L / v < r.t).length, { toast, say, floatText } = G;
      r.st = 0; say('You came ' + ORDN[rank - 1] + '!');
      if (rank <= 3) G.world('race', G.shells, p.i);
      else { p.stars += 5; floatText(p.d.g.position, '+5 sao', '#ffd23f', p.i); toast(p.name + ' về thứ ' + rank + '. Chạy lại, trả lời đúng ở cổng để tăng tốc nhé!', p.i); }
      panelUpd(true);
    }
    function gateQ(p, r) {
      r.ask = 1; G.say('Run through the gate!');
      G.ask(p, G.makeQ('v', p), ok => { r.ask = 0; if (ok) { r.bt = G.has(p, 'trainers') ? 6.5 : 4.5; G.toast('Tăng tốc!', p.i); } else G.toast('Chạy tiếp nào!', p.i); panelUpd(true); });
    }

    return {
      intro: 'Đại hội Thể thao bắt đầu! Tới sân vận động, chạy qua các cổng và trả lời đúng để tăng tốc.',
      lmk: { stadium: { x: E.cx + E.a + 9, z: 0, n: 'stadium', h: 9 } },
      slots: SL,
      tone: [.2, .26, .34, .72, .78, .16, .74, .22],
      tuft: 0x6cae44,
      flowers: 800,
      crit: ['rabbit', 'chick', 'beetle', 'rabbit', 'mouse'],
      spd(p) { const r = R[p.i]; return r && r.st === 2 && r.bt > 0 ? BOOST : 1; },
      landmarks() { /* đường chạy, cổng, vạch đích, khán đài, cột cờ: tĩnh, gộp mesh */
        const { THREE, mesh, scene, hAt, solids } = G, N = 360;
        // mẫu đường chạy (u = π là điểm gần giữa đảo)
        TR = []; L = 0;
        for (let i = 0; i <= N; i++) { const u = Math.PI + i / N * Math.PI * 2, x = E.cx + Math.cos(u) * E.a, z = E.cz + Math.sin(u) * E.b;
          if (i) L += Math.hypot(x - TR[i - 1].x, z - TR[i - 1].z); TR.push({ x, z, s: L }); }
        // dải đường chạy (màu gạch) và 2 vạch trắng: mỗi loại một mesh theo mặt đất
        { const strip = (k0, k1, y, c) => { const pos = [], idx = [];
            for (let i = 0; i <= N; i++) { const A = TR[Math.max(0, i - 1)], B = TR[Math.min(N, i + 1)], dx = B.x - A.x, dz = B.z - A.z, l = Math.hypot(dx, dz) || 1, nx = dz / l, nz = -dx / l;
              for (const k of [k0, k1]) { const x = TR[i].x + nx * k, z = TR[i].z + nz * k; pos.push(x, hAt(x, z) + y, z); } }
            for (let i = 0; i < N; i++) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
            const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
            if (g.attributes.normal.array[1] < 0) { g.setIndex(idx.map((v, j) => idx[j - (j % 3) + [0, 2, 1][j % 3]])); g.computeVertexNormals(); }
            const m = mesh(g, c, 0, 0, 0, scene); m.receiveShadow = true; m.castShadow = false; };
          strip(-4.2, 4.2, .08, 0xc8603a); strip(-3.95, -3.75, .1, 0xf4f2ee); strip(3.75, 3.95, .1, 0xf4f2ee); strip(-.1, .1, .1, 0xf4f2ee); }
        const grp = (x, z, ry) => { const g = new THREE.Group(); g.position.set(x, hAt(x, z), z); g.rotation.y = ry || 0; scene.add(g); return g; };
        const box = (w, h, d, c, x, y, z, p) => mesh(new THREE.BoxGeometry(w, h, d), c, x, y, z, p);
        // 5 cổng: hai cột, băng rôn có số; vạch đích ca-rô
        for (let k = 0; k <= NG; k++) {
          const q = at(k < NG ? gateS(k) : 0), g = grp(q.x, q.z, q.ry + Math.PI / 2), fin = k === NG, cc = fin ? 0x2a2a2e : [0xd8483a, 0x4a86d8, 0xf0c83a, 0x5fae4a, 0x9a62c8][k];
          for (const s of [-1, 1]) box(.45, 4.4, .45, cc, s * 4.6, 2.2, 0, g);
          box(9.6, 1, .3, fin ? 0xf4f2ee : cc, 0, 4.3, 0, g);
          if (fin) for (let i = 0; i < 8; i++) { box(1.05, .06, .5, i % 2 ? 0x1a1a1a : 0xffffff, -3.7 + i * 1.05, .14, -.25, g); box(1.05, .06, .5, i % 2 ? 0xffffff : 0x1a1a1a, -3.7 + i * 1.05, .14, .25, g); }
          else for (let i = 0; i <= k; i++) G.mesh(G.S(.22, 8, 6), 0xffffff, (i - k / 2) * .6, 4.3, .2, g);
        }
        // khán đài ở phía ngoài cùng (đông), khán giả là khối màu
        { const x = E.cx + E.a + 9, g = grp(x, 0, Math.PI / 2), cs = [0xd8483a, 0x4a86d8, 0xf0c83a, 0x5fae4a, 0xf08ab8, 0xf2f0ea];
          for (let r = 0; r < 4; r++) { box(30, .8, 1.6, 0xc8c4bc, 0, .4 + r * .8, r * 1.6 - 2.4, g); box(30, .8 + r * .8, 1.6, 0xb0aca4, 0, (.8 + r * .8) / 2, r * 1.6 - 2.4, g);
            for (let i = 0; i < 18; i++) { const y = .8 + r * .8 + .45; box(.6, .9, .5, cs[(i * 7 + r * 3) % cs.length], -13.5 + i * 1.6 + (r % 2) * .4, y, r * 1.6 - 2.4, g); G.mesh(G.S(.25, 8, 6), 0xf2d6b8, -13.5 + i * 1.6 + (r % 2) * .4, y + .65, r * 1.6 - 2.4, g); } }
          box(30, 3.6, .3, 0x5aa0c8, 0, 1.8, 4.2, g); box(32, .3, 8, 0x5aa0c8, 0, 6, 1, g);
          solids.push({ x, z: -8, r: 6 }, { x, z: 0, r: 6 }, { x, z: 8, r: 6 }); }
        // cột cờ quanh sân
        for (let i = 0; i < 10; i++) { const u = i / 10 * Math.PI * 2, x = E.cx + Math.cos(u) * (E.a + 6.5), z = E.cz + Math.sin(u) * (E.b + 6.5); if (x > E.cx + E.a) continue;
          const g = grp(x, z); mesh(new THREE.CylinderGeometry(.07, .07, 5, 5), 0xd8d4cc, 0, 2.5, 0, g); box(.04, .9, 1.4, [0xd8483a, 0x4a86d8, 0xf0c83a, 0x5fae4a][i % 4], 0, 4.4, .7, g); }
      },
      build() { /* 4 vận động viên máy + vòng sáng ở cổng tiếp theo (động) */
        const { scene, hAt, THREE } = G;
        AIC.forEach(([c], i) => { const o = runner(c); const q = at(-2 - i * 1.6); o.g.position.set(q.x + (i - 1.5) * .9, hAt(q.x, q.z), q.z); o.g.rotation.y = q.ry; scene.add(o.g); AI.push({ ...o, v: AIV[i], i }); if (G.DYNC) G.DYNC.push(o.g); });
        ring = new THREE.Mesh(new THREE.TorusGeometry(4.6, .25, 8, 32), new THREE.MeshBasicMaterial({ color: 0xffe27a, transparent: true, opacity: .75, fog: false }));
        ring.visible = false; scene.add(ring);
        sky = new THREE.Mesh(new THREE.CylinderGeometry(.8, 1.4, 50, 10, 1, true), new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: .28, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
        const q = at(0); sky.position.set(q.x, hAt(q.x, q.z) + 25, q.z); scene.add(sky);
      },
      tick(dt) {
        const { P, hAt, toast, say } = G; tt += dt;
        let lead = null;
        for (const p of P) {
          if (!local(p)) continue; const r = rOf(p), g = p.d.g.position;
          if (r.st === 1) { // đếm ngược: giữ bé ở vạch
            const q = at(0); g.x = q.x; g.z = q.z; const c0 = Math.ceil(r.cd); r.cd -= dt;
            if (Math.ceil(r.cd) !== c0) { if (r.cd > 0) toast(String(Math.ceil(r.cd)), p.i); else { r.st = 2; r.t = 0; toast('Chạy!', p.i); } panelUpd(true); }
          } else if (r.st === 2) {
            if (!r.ask) { r.t += dt; if (r.bt > 0) r.bt -= dt; }
            if (r.next < NG) { const q = at(gateS(r.next)); if (!r.ask && Math.hypot(g.x - q.x, g.z - q.z) < 5.5) { r.next++; gateQ(p, r); panelUpd(true); } }
            else { const q = at(0); if (Math.hypot(g.x - q.x, g.z - q.z) < 5.5) finish(p, r); }
            if (Math.random() < dt * 2) panelUpd();
            if (r.bt > 0 && Math.random() < dt * 12) G.FX.sparkle(g.x, g.y + .5, g.z);
          }
          if (!lead && r.st) lead = { p, r };
        }
        // vận động viên máy: theo cuộc đua của bé đầu tiên đang đua; không đua thì đứng khởi động sau vạch
        AI.forEach((a, i) => {
          const run = lead && lead.r.st === 2, s = run ? Math.min(L, a.v * lead.r.t) : -2 - i * 1.6, q = at(s), off = (i - 1.5) * 1.1;
          const nx = Math.cos(q.ry), nz = -Math.sin(q.ry), x = q.x + nx * off, z = q.z + nz * off;
          a.g.position.set(x, hAt(x, z), z); a.g.rotation.y = q.ry;
          const mv = run && s < L, ph = tt * (mv ? 11 : 3) + i;
          a.b.position.y = mv ? Math.abs(Math.sin(ph)) * .3 : Math.max(0, Math.sin(ph)) * .08; a.b.rotation.x = mv ? .18 : 0;
        });
        // vòng sáng ở cổng tiếp theo của bé đầu tiên đang đua
        if (ring) { const r = lead && lead.r.st === 2 ? lead.r : null; ring.visible = !!r; if (r) { const q = at(r.next < NG ? gateS(r.next) : 0); ring.position.set(q.x, hAt(q.x, q.z) + 2.4, q.z); ring.rotation.y = q.ry; ring.scale.setScalar(1 + Math.sin(tt * 4) * .05); } }
        if (sky) sky.visible = !lead;
      },
      mapUpd: panelUpd,
      cand(p, q, k) {
        if (done() || !TR) return; const r = rOf(p), s = at(0);
        if (!r.st && Math.hypot(q.x - s.x, q.z - s.z) < 7 * k) return { type: 'start', pos: { x: s.x, y: G.hAt(s.x, s.z), z: s.z }, o: 0, lbl: 'Vào vạch xuất phát' };
      },
      act(p, c) {
        if (c.type !== 'start') return false;
        const r = rOf(p); if (r.st) return true;
        Object.assign(r, { st: 1, cd: 3, t: 0, next: 0, bt: 0, ask: 0 });
        const q = at(0); p.d.g.rotation.y = q.ry; G.say('Three, two, one, go!'); G.toast('3', p.i); panelUpd(true);
        return true;
      },
      world(k, i, p) {
        if (k !== 'race') return undefined;
        if (i !== G.shells) return true; G.shells++; p.stars += 20; G.floatText(p.d.g.position, '+20 sao', '#ffd23f', p.i);
        G.FX.sparkle(p.d.g.position.x, p.d.g.position.y + 2, p.d.g.position.z); G.SFX.good(); G.castleUpd();
        G.toast(p.name + ' về top 3! ' + Math.min(G.shells, G.goalN()) + '/' + G.goalN()); panelUpd(true);
        return true;
      },
      dbg: () => ({ L, start: at(0), gates: Array.from({ length: NG }, (_, k) => at(gateS(k))), R: JSON.parse(JSON.stringify(R)), AIV }), // cho test E2E
      guide(p) {
        if (done() || !TR) return []; const r = rOf(p);
        if (r.st === 2) { const q = at(r.next < NG ? gateS(r.next) : 0); return [{ x: q.x, z: q.z }]; }
        const q = at(0); return [{ x: q.x, z: q.z }];
      },
    };
  });
})();
