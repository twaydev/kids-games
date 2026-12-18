/* Kỹ năng rơi (sức mạnh tạm thời) và biểu cảm của khủng long người chơi.
   game.js gọi DinoBuff(G, X) một lần: G là cổng vào game.js (như file chương), X thêm vài thứ G chưa có (prey).
   Móc trong game.js: spd/hun/reach/star/sneak nhân vào luật cũ (không có kỹ năng thì đều là 1/false nên luật y như cũ),
   mood(p,k) báo sự kiện (đúng, sai, được tặng…), drop(p,pos,chắc) làm rơi một quả kỹ năng, face(p,dt) chạy mỗi khung
   sau animDino/moodFx cho mọi khủng long người chơi (cả bạn ở máy khác), net(p)/rx(p,m) gửi/nhận qua tin 'me'.
   Quả kỹ năng là của riêng người làm rơi (không đồng bộ thế giới); kỹ năng và biểu cảm đang có thì gửi kèm tin 'me'
   (khóa bf, bt, mo, mn) nên bạn chơi cùng thấy khủng long to ra, đổi màu, buồn, vui… Bản cũ không đọc các khóa này. */
(function (W) {
  /* Danh sách kỹ năng: ic biểu tượng, n tên, fx tác dụng, en câu tiếng Anh đọc khi nhặt, t số giây, c màu quả, w độ hay rơi */
  const BUFS = {
    run:     { ic: '⚡', n: 'Chạy nhanh x2', fx: 'chạy nhanh gấp đôi',             en: 'Super speed!',        t: 15, c: 0xffc61a, w: 3 },
    big:     { ic: '🍄', n: 'Khổng lồ x2',   fx: 'to gấp đôi, vồ mồi xa hơn',     en: 'I am so big!',        t: 15, c: 0xff5a3d, w: 3 },
    nose:    { ic: '👃', n: 'Mũi thính',     fx: 'đánh hơi thấy mồi từ xa',        en: 'I can smell food!',   t: 20, c: 0x5fcf4a, w: 2 },
    full:    { ic: '🍗', n: 'No lâu',        fx: 'không thấy đói',                 en: 'I am not hungry!',    t: 20, c: 0xff8fc8, w: 2 },
    star:    { ic: '⭐', n: 'Sao x2',        fx: 'ăn được gấp đôi sao',            en: 'Double stars!',       t: 20, c: 0xffe14d, w: 2 },
    sneak:   { ic: '🐾', n: 'Rón rén',       fx: 'con mồi không chạy trốn',        en: 'Shh! Walk quietly.',  t: 20, c: 0xa77cff, w: 2 },
    rainbow: { ic: '🌈', n: 'Cầu vồng',      fx: 'đổi màu cầu vồng',               en: 'Look at my colours!', t: 12, c: 0x3fb8f5, w: 1 }
  };
  /* Biểu cảm (chỉ bằng động tác, đầu, mắt, miệng; không có biểu tượng): n chữ ở thẻ người chơi. Trạng thái kéo dài (theo độ no, ngủ) và tức thời (sự kiện, có t giây) */
  const MOODS = {
    ok:     { n: 'Bình thường' },
    happy:  { n: 'Vui vẻ' },
    full:   { n: 'No căng bụng' },
    hungry: { n: 'Đói bụng' },
    starve: { n: 'Đói lả' },
    sleep:  { n: 'Buồn ngủ' },
    yay:    { n: 'Thích quá', t: 1.6 },
    sad:    { n: 'Buồn', t: 2.6 },
    wow:    { n: 'Ngạc nhiên', t: 1.2 },
    love:   { n: 'Thương bạn', t: 2.2 },
    burp:   { n: 'Ợ một cái', t: 1.3 },
    proud:  { n: 'Oai quá', t: 1.8 }
  };
  const TTS = Object.values(BUFS).map(b => b.en);
  W.DINO_BUFF = { BUFS, MOODS, TTS };
  try { (W.DINO_TTS = W.DINO_TTS || []).push(...TTS) } catch (e) {}

  W.DinoBuff = (G, X) => {
    const THREE = G.THREE, scene = G.scene;
    const on = (p, k) => !!(p && p.bf && p.bf.k === k && p.bf.t > 0);
    const near = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
    const v3 = new THREE.Vector3(), vR = new THREE.Vector3();

    /* Biểu tượng kỹ năng trên quả rơi (emoji vẽ lên canvas): một texture cho mỗi kỹ năng, dùng chung */
    const TEX = {};
    const tex = e => {
      if (TEX[e]) return TEX[e];
      const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
      g.fillStyle = 'rgba(255,255,255,.92)'; g.beginPath(); g.arc(64, 64, 58, 0, 7); g.fill();
      g.font = '76px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(e, 64, 70);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return (TEX[e] = t);
    };
    const sprite = () => {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex('🙂'), depthTest: false, transparent: true, fog: false, toneMapped: false }));
      s.renderOrder = 22; s.visible = false; return s;
    };

    /* ---------- Quả kỹ năng rơi ra: quả cầu phát sáng + biểu tượng, mỗi người chơi tối đa 1 quả (2 draw call) ---------- */
    const orbs = [];
    const ORB_G = new THREE.IcosahedronGeometry(.5, 2);
    function pickKind() {
      let s = 0; for (const k in BUFS) s += BUFS[k].w;
      let r = Math.random() * s; for (const k in BUFS) { r -= BUFS[k].w; if (r <= 0) return k } return 'run';
    }
    function drop(p, pos, sure) {
      if (!p || p.off || !p.d) return;
      if (!sure && Math.random() > .4) return;
      let o = orbs.find(o => o.p === p);
      if (!o) {
        const g = new THREE.Group();
        const m = new THREE.Mesh(ORB_G, new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: .55, roughness: .25, metalness: .1 }));
        const s = sprite(); s.visible = true; s.scale.setScalar(1.25); s.position.y = 1.15;
        g.add(m, s); scene.add(g); o = { p, g, m, s }; orbs.push(o);
      }
      const k = pickKind(), B = BUFS[k];
      // rơi cạnh chỗ con mồi, lệch về phía khủng long một chút để bé thấy ngay
      const dp = p.d.g.position, a = Math.atan2(pos.x - dp.x, pos.z - dp.z) + (Math.random() - .5);
      const x = dp.x + Math.sin(a) * 2.6, z = dp.z + Math.cos(a) * 2.6;
      o.k = k; o.t = 25; o.y = G.hAt(x, z); o.g.position.set(x, o.y + 6, z); o.vy = 0; o.g.visible = true;
      o.m.material.color.setHex(B.c); o.m.material.emissive.setHex(B.c); o.s.material.map = tex(B.ic);
      try { G.SFX.pop(G.panOf(o.g.position)) } catch (e) {}
      mood(p, 'wow');
      G.toast('Một quả ' + B.ic + ' ' + B.n + ' rơi ra! Đi tới nhặt nhé.', p.i);
    }
    function tickOrbs(dt) {
      const t = G.tSec;
      for (const o of orbs) {
        if (!o.g.visible) continue;
        const p = o.p;
        if (p.off || !p.d) { o.g.visible = false; continue }
        o.t -= dt;
        // rơi xuống rồi nảy, sau đó lơ lửng xoay tròn
        const gy = o.y + .9 + Math.sin(t * 3) * .18;
        if (o.g.position.y > gy || o.vy) { o.vy -= 22 * dt; o.g.position.y += o.vy * dt; if (o.g.position.y < gy) { o.g.position.y = gy; o.vy = o.vy < -4 ? -o.vy * .35 : 0 } }
        else o.g.position.y = gy;
        o.m.rotation.y += dt * 2; o.m.rotation.x += dt * .7;
        o.m.scale.setScalar(1 + Math.sin(t * 6) * .06);
        // 5 giây cuối thì nhấp nháy rồi biến mất
        o.g.visible = o.t > 5 || Math.sin(o.t * 14) > -.3; if (o.t <= 0) { o.g.visible = false; continue }
        if (Math.random() < dt * 3) G.emit(o.g.position.x, o.g.position.y, o.g.position.z, 1, { color: BUFS[o.k].c, speed: .5, up: 1, g: -.4, life: .9, size: .25, add: true, spread: 1 });
        const sc = p.d.g.scale.x;
        if (near(p.d.g.position, o.g.position) < 1.8 * sc + .6 && !p.busy) { o.g.visible = false; give(p, o.k) }
      }
    }
    function give(p, k) {
      const B = BUFS[k]; if (!B) return;
      p.bf = { k, t: B.t, max: B.t };
      const g = p.d.g.position;
      try { G.FX.sparkle(g.x, g.y, g.z); G.SFX.good() } catch (e) {}
      G.emit(g.x, g.y + 1.5, g.z, 8, { color: B.c, speed: 3, up: 3, g: 4, life: 1, size: .3, add: true });
      G.floatText(g, B.ic + ' ' + B.n, '#ffd23f', p.i);
      G.toast(p.name + ' nhặt được ' + B.ic + ' ' + B.n + ': ' + B.fx + ' trong ' + B.t + ' giây!', p.i);
      mood(p, k === 'big' ? 'proud' : 'yay');
      // chỉ đọc cho khủng long của máy này (người chơi trên máy khác tự nghe ở máy họ)
      if (!G.NET.role || p.i === G.NET.me) try { G.say(B.en) } catch (e) {}
    }

    /* ---------- Biểu cảm ---------- */
    function mood(p, k) {
      if (!p || !MOODS[k]) return;
      p.mo = { k, t: MOODS[k].t || 2 }; p.moL = k; p.mn = ((p.mn || 0) + 1) % 1000; p.zz = 0;
    }
    // trạng thái kéo dài, theo độ no và lúc đứng yên lâu
    function base(p) {
      if (on(p, 'full')) return p.food > 72 ? 'happy' : 'ok';
      if ((p.zz || 0) > 20 && !p.busy) return 'sleep';
      if (p.food < 15) return 'starve';
      if (p.food < 40) return 'hungry';
      if (p.food >= 92) return 'full';
      if (p.food > 72) return 'happy';
      return 'ok';
    }
    const cur = p => (p.mo && p.mo.t > 0 ? p.mo.k : base(p));
    const HUE = new THREE.Color();
    function face(p, dt) {
      const d = p.d; if (!d || p.off) return;
      const t = G.tSec, g = d.g.position;
      // tốc độ thật (cả bạn ở máy khác) để biết đang đứng yên hay chạy
      const lx = p._bx ?? g.x, lz = p._bz ?? g.z; p._bx = g.x; p._bz = g.z;
      const v = dt > 0 ? Math.min(14, Math.hypot(g.x - lx, g.z - lz) / dt) : 0; p._bv = (p._bv || 0) + (v - (p._bv || 0)) * Math.min(1, dt * 6);
      const mv = p._bv > .4;
      if (mv || p.busy) { if ((p.zz || 0) > 20 && mv) mood(p, 'wow'); p.zz = 0 } else p.zz = (p.zz || 0) + dt;
      if (p.bf) { p.bf.t -= dt; if (p.bf.t <= 0) { const B = BUFS[p.bf.k]; p.bf = null; if (B && (!G.NET.role || p.i === G.NET.me)) G.toast('Hết ' + B.ic + ' ' + B.n + '.', p.i) } }
      if (p.mo) { p.mo.t -= dt; if (p.mo.t <= 0) p.mo = null }
      // trạng thái kéo dài mới (theo độ no, ngủ); vừa no căng thì ợ một cái
      const bk = base(p);
      if (bk !== p.mk) { const was = p.mk; p.mk = bk; if (bk === 'full' && was) mood(p, 'burp') }
      const k = cur(p);

      /* Tư thế cho từng biểu cảm (không dùng biểu tượng): đầu, miệng, mắt, thân, đuôi.
         d.xh (cúi/ngẩng đầu), d.xj (há miệng), d.xy (hạ thân) đọc trong animDino; còn lại đặt thẳng, có làm mượt */
      let xh = 0, xj = 0, xy = 0, lid = -1, hy = null, rz = 0, bx = 0, tailX = 0, tailY = 0, happyEyes = false, belly = 1;
      const b = d.b, body = d.body, sy = body.userData.sy || body.scale.y, ph = t + d.seed;
      if (!body.userData.sx) { body.userData.sx = body.scale.x; body.userData.sz = body.scale.z }
      const a = p.mo ? 1 - p.mo.t / (MOODS[k].t || 2) : 0; // tiến độ biểu cảm tức thời, 0 → 1
      if (k === 'sleep') {
        // nằm rạp, đầu gục nghiêng sang một bên, nhắm mắt, đuôi cuộn lại, thở chậm và sâu
        xh = .75; xy = .55; lid = 1; rz = .35; bx = .06; tailY = .35; tailX = .15;
        body.scale.y = sy * (1 + Math.sin(t * 1.4) * .07);
        xj = Math.max(0, Math.sin(t * 1.4)) * .08;
      } else if (k === 'starve') {
        // đói lả: đầu gục thấp, nghiêng, mắt lờ đờ; đứng yên thì nằm bẹp, đuôi lết đất, thở dốc
        xh = .6; rz = .18; lid = .7; tailX = .35;
        if (!mv) { xy = .45; bx = .08; body.scale.y = sy * (1 + Math.sin(t * 3) * .05) } else xy = .12;
        hy = Math.sin(t * .7) * .15;
      } else if (k === 'hungry') {
        // đói bụng: cúi đầu đánh hơi, ngó quanh hoặc nhìn chằm chằm con mồi gần nhất, liếm mép
        xh = .22; tailX = .12;
        let best = null, bd = 16; for (const r of X.prey) { if (!r.alive) continue; const dd = near(g, r.g.position); if (dd < bd) { bd = dd; best = r } }
        if (best && !mv) { const want = Math.atan2(best.g.position.x - g.x, best.g.position.z - g.z) - d.g.rotation.y; hy = Math.max(-.8, Math.min(.8, Math.atan2(Math.sin(want), Math.cos(want)))) }
        else if (!mv) hy = Math.sin(t * 1.6) * .55;
        if (Math.sin(t * 1.3 + d.seed) > .9) xj = .32; // liếm mép
        if (!mv) xh += Math.max(0, Math.sin(t * 6)) * .08; // hít hít
      } else if (k === 'happy') {
        // vui: lắc lư đầu, miệng cười, đuôi vẫy mạnh
        rz = Math.sin(ph * 3) * .18; xj = .12; xh = -.1; tailY = Math.sin(t * 9) * .25;
      } else if (k === 'full') {
        // no căng: bụng tròn, ngửa đầu thỏa mãn, mắt lim dim, đi lạch bạch
        belly = 1.15; xh = -.18; lid = .5; rz = Math.sin(t * 1.2) * .1;
        if (mv) b.rotation.z += Math.sin(d.ph) * .08;
      } else if (k === 'burp') {
        belly = 1.15 + (a < .4 ? Math.sin(a / .4 * Math.PI) * .12 : 0);
        if (a > .35 && a < .7) { xj = .65; xh = -.35; bx = -.08 } else { lid = .5 }
      } else if (k === 'yay') {
        // thích quá: nhảy xoay một vòng, ngẩng đầu há miệng, mắt cười, đuôi vẫy tít
        b.position.y += Math.abs(Math.sin(a * Math.PI * 3)) * .6; b.rotation.y = a < .6 ? a / .6 * Math.PI * 2 : 0;
        xj = .5; xh = -.4; happyEyes = true; tailY = Math.sin(t * 16) * .35; tailX = -.15;
        if (Math.random() < dt * 8) G.emit(g.x, g.y + d.tagY * .7 * d.g.scale.x, g.z, 1, { colors: [0xffe066, 0xffffff, 0xff9ecf], speed: 2, up: 2, g: 3, life: .8, size: .28, add: true });
      } else if (k === 'proud') {
        // oai: ưỡn ngực, ngẩng cao đầu, đuôi dựng
        xh = -.5; xj = .2; bx = -.1; tailX = -.25; b.position.y += .1;
      } else if (k === 'sad') {
        // buồn: cúi gằm, lắc đầu chậm, mắt cụp, đuôi rủ, thân xệ, rơi nước mắt
        xh = .65; xy = .15; lid = .6; rz = -.12; hy = Math.sin(t * 2.2) * .3; tailX = .3;
        if (Math.random() < dt * 5) { d.head.getWorldPosition(v3); G.emit(v3.x, v3.y, v3.z, 1, { color: 0x6cc3f0, speed: .5, up: .3, g: 7, life: .7, size: .2 }) }
      } else if (k === 'wow') {
        // ngạc nhiên: giật mình bật lên, rụt đầu ra sau, mắt tròn xoe, há miệng
        xh = -.45; xj = .55; lid = 0; bx = -.12; tailX = -.2;
        if (a < .3) b.position.y += Math.sin(a / .3 * Math.PI) * .45;
      } else if (k === 'love') {
        // thương bạn: nghiêng đầu, mắt cười, đung đưa người, đuôi vẫy nhẹ
        xh = -.12; rz = .35 + Math.sin(t * 4) * .08; happyEyes = true; b.rotation.z += Math.sin(t * 5) * .1; tailY = Math.sin(t * 6) * .2;
        if (Math.random() < dt * 6) G.emit(g.x, g.y + d.tagY * .8, g.z, 1, { colors: [0xff5a8a, 0xff9ecf], speed: .8, up: 1.4, g: -.3, life: 1.2, size: .34, add: true });
      }
      if (on(p, 'sneak')) { xy = Math.max(xy, .18); xh = Math.max(xh, .2) } // rón rén: khom người, cúi đầu
      if (k !== 'yay') b.rotation.y = 0;
      // làm mượt các phần đặt thẳng (không có trong animDino) để chuyển biểu cảm không bị giật
      const ks = Math.min(1, dt * 5);
      d.xyS = (d.xyS || 0) + (xy - (d.xyS || 0)) * ks;
      d.bxS = (d.bxS || 0) + (bx - (d.bxS || 0)) * ks; b.rotation.x = d.bxS;
      d.rzS = (d.rzS || 0) + (rz - (d.rzS || 0)) * ks; d.head.rotation.z = d.rzS;
      if (hy != null) { d.look += (hy - d.look) * ks; d.head.rotation.y = d.look }
      d.tXS = (d.tXS || 0) + (tailX - (d.tXS || 0)) * ks;
      d.tail.forEach((q, i) => { q.rotation.x += d.tXS * (i ? .6 : 1); q.rotation.y += tailY * (i + 1) * .25 });
      body.scale.x = body.userData.sx * belly; body.scale.z = body.userData.sz * belly;
      d.xh = xh; d.xj = xj; d.xy = d.xyS;
      if (lid >= 0 && d.blink >= .13) d.lids.forEach(l => l.scale.y = Math.max(.01, lid));
      // mắt cười (^ ^): nhắm mí và hiện cung mắt cả hai bên
      if (happyEyes) d.lids.forEach(l => l.scale.y = 1);
      if (d.lids.arcs) { if (happyEyes) d.lids.arcs.forEach(c => c.visible = true); else if (d.lids.arcs[0].visible) d.lids.arcs[0].visible = false }

      /* kỹ năng đang có */
      const big = on(p, 'big') ? 2 : 1, s0 = d.g.scale.x, s = s0 + (big - s0) * Math.min(1, dt * 4);
      if (Math.abs(s - s0) > 1e-4) d.g.scale.setScalar(Math.abs(s - big) < 1e-3 ? big : s);
      // thẻ tên gắn trong khủng long: giữ nguyên cỡ chữ khi khủng long to ra
      if (p.tag && p.tag.parent === d.g) { const u = p.tag.userData; if (!u.s0) u.s0 = p.tag.scale.clone(); if (u.k !== d.g.scale.x) { u.k = d.g.scale.x; p.tag.scale.copy(u.s0).divideScalar(u.k) } }
      if (p.bf) {
        const B = BUFS[p.bf.k];
        if (p.bf.k === 'run' && mv && Math.random() < dt * 14) G.emit(g.x, g.y + .5, g.z, 1, { colors: [0xffe066, 0xffffff, 0xffc61a], speed: .6, up: .5, g: 0, life: .45, size: .35, add: true, spread: 1 });
        else if (p.bf.k === 'rainbow') { HUE.setHSL((t * .25 + p.i * .3) % 1, .75, .58); d.MC.color.copy(HUE); HUE.setHSL((t * .25 + p.i * .3 + .5) % 1, .7, .8); d.MB.color.copy(HUE); if (Math.random() < dt * 5) G.emit(g.x, g.y + 1.5, g.z, 1, { colors: [0xff5252, 0xffe14d, 0x4cd964, 0x40a9ff, 0xa66cff], speed: 1.2, up: 1, g: 1, life: .8, size: .26, add: true }) }
        else if (p.bf.k === 'big' && mv && Math.random() < dt * 3) G.FX.dust(g.x, g.y, g.z, 3);
        else if (Math.random() < dt * 4) G.emit(g.x, g.y + d.tagY * .5 * s, g.z, 1, { color: B.c, speed: .6, up: 1, g: -.2, life: .9, size: .22, add: true, spread: 1.4 });
      }
    }

    /* ---------- chữ trên thẻ người chơi ---------- */
    function txt(p) {
      const k = cur(p), M = MOODS[k];
      let s = M.n;
      if (p.bf && BUFS[p.bf.k]) s += ' · ' + BUFS[p.bf.k].ic + ' ' + Math.ceil(p.bf.t) + 's';
      return s;
    }

    /* ---------- online: gửi kèm tin 'me', nhận từ bạn ---------- */
    const net = p => ({ bf: p.bf ? p.bf.k : '', bt: p.bf ? Math.ceil(p.bf.t) : 0, mo: p.mo ? p.mo.k : '', mn: p.mn || 0 });
    function rx(p, m) {
      if (m.bf && BUFS[m.bf] && m.bt > 0) { if (!p.bf || p.bf.k !== m.bf || Math.abs(p.bf.t - m.bt) > 2) p.bf = { k: m.bf, t: m.bt, max: BUFS[m.bf].t } }
      else if (m.bf === '' && p.bf) p.bf = null;
      if (m.mn != null && m.mn !== p.mnR) { const first = p.mnR == null; p.mnR = m.mn; if (!first && m.mo && MOODS[m.mo] && MOODS[m.mo].t) { const n = p.mn; mood(p, m.mo); p.mn = n; p.moR = m.mo } }
    }

    // Lỗi trong phần biểu cảm không được làm dừng vòng lặp game (lưu, câu hỏi…): bắt lại, báo một lần
    let warned = false;
    const safe = f => (...a) => { try { return f(...a) } catch (e) { if (!warned) { warned = true; console.error('[buff]', e) } } };
    const api = {
      BUFS, MOODS,
      spd: p => (on(p, 'run') ? 2 : 1),
      hun: p => (on(p, 'full') ? 0 : 1),
      reach: p => (on(p, 'nose') ? 2 : 1) * (on(p, 'big') ? 1.6 : 1),
      star: p => (on(p, 'star') ? 2 : 1),
      sneak: p => on(p, 'sneak'),
      on, drop: safe(drop), give, mood: safe(mood), face: safe(face), txt, net, rx: safe(rx), cur,
      tick: safe(tickOrbs),
      get orbs() { return orbs }
    };
    W.__dinoBuff = api;
    return api;
  };
})(window);
