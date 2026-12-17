/* Chương 10: Núi Lửa. Lấy đá (trả lời câu ôn tập) xây tường chặn dung nham, rồi cả đội đấu Rồng lửa 3 vòng
   ở đấu trường: Từ vựng, Nghe, Xếp câu. Mỗi 80 giây có 20 giây dung nham dâng.
   Dời nguyên từ game.js, giữ đúng luật, số sao, thứ tự gọi rnd(). Tiến độ đấu rồng (DR, drSet, drNeed) vẫn ở lõi
   và đi trong khóa `dr` cũ của bản lưu/tin online, để máy bản cũ và mới chơi chung vẫn hiểu nhau. */
DinoCh(10, G => {
  const ARENA = { x: 24, z: -40 }, lavaM = [];
  let dragon = null;
  const $ = s => document.querySelector(s);
  /* câu ôn tập: lấy ngẫu nhiên một loại câu của các chương trước */
  const makeReview = p => {
    const { makeQ, makeCountQ, makeOrderQ, makeFlyQ } = G;
    const f = [() => makeQ('v', p), () => makeQ('g', p), () => makeQ('l', p), () => makeCountQ(p), () => makeOrderQ(p), () => makeFlyQ(p, 0), () => makeQ('r', p)][Math.random() * 7 | 0], q = f();
    q.tag = 'Ôn tập · ' + q.tag; q.time = Math.max(20, Math.round(q.time * .8)); return q;
  };
  const dragonRoar = () => { if (!dragon) return; dragon.d.roar = 1.2; const g = dragon.g.position; G.SFX.roar(G.panOf(g)); G.FX.fire(g.x, g.y + 6, g.z + 3); };
  const dragonWake = () => {
    if (!dragon || dragon.g.visible) return; dragon.g.visible = true; dragonRoar();
    G.toast('Rồng lửa thức dậy ở đấu trường! Cả đội đến vòng lửa để đấu 3 vòng: Từ vựng, Nghe, Xếp câu.'); $('#goalL').textContent = 'Rồng lửa';
  };
  const dragonHurt = quiet => {
    if (!dragon) return; const { THREE, DR, FX, SFX } = G, k = 1 - DR.r * .18; dragon.g.scale.setScalar(2.6 * k);
    if (DR.r >= 3) { dragon.d.g.traverse(m => { if (m.isMesh && m.material && m.material.color && !m.material.userData.gold) { m.material = m.material.clone(); m.material.color.lerp(new THREE.Color(0xffd23f), .55); m.material.userData.gold = 1; } }); }
    if (!quiet) { dragonRoar(); const g = dragon.g.position; FX.sparkle(g.x, g.y + 4, g.z); SFX.rumble(); }
  };
  const goalMet = () => G.shells >= G.goalN();
  return {
    intro: 'Lấy đá xây tường chặn dung nham bằng câu ôn tập, rồi cả đội đấu Rồng lửa 3 vòng!',
    mixThemes: true,          // câu hỏi theo chủ đề lấy từ mọi chương (ôn tập)
    atmo() { /* trời, sương, nắng núi lửa */
      const { scene, sky, sun, HEMI, sunDisc } = G;
      scene.fog.color.set(0x4a2e28); scene.fog.near = 40; scene.fog.far = 140; const U = sky.material.uniforms; U.top.value.set(0x2a1416); U.mid.value.set(0x8a3f2a); U.bot.value.set(0x4a2a22);
      sun.color.set(0xffb27a); sun.intensity = 1.25; HEMI.color.set(0xffc9a0); HEMI.intensity = .55; sunDisc.material.color.set(0xff8a4a);
    },
    // màu nền xa, màu đá bazan phủ đất [màu, độ phủ, độ lệch], núi xa, số cây, cây ngoài đảo, màu đá, cỏ thưa, hoa, thú nhỏ, tán cây
    ground: 0x3d3534,
    soil: [0x3d3534, .82, .1],
    mt: 0x3a302e,
    trees: [34, 6],
    farTrees: 0,
    rock: 0x4a3f3c,
    sparse: true,
    flowers: 0,
    crit: ['lizard', 'beetle', 'lizard', 'mouse', 'beetle', 'lizard', 'chick'],
    tone: [.5, .6, .5, .6],
    /* nhặt đá thay cho hái quả: mỗi khối đá +1 vào tường */
    pick: {
      lbl: 'Lấy đá xây tường', name: 'đống đá', got: ' mang được khối đá! Tường đá: ',
      q: p => makeReview(p),
      bush(g) { /* đống đá phát sáng thay cho bụi quả */
        const { THREE, mesh, jit, dotTex } = G;
        const br = new THREE.Group(); g.add(br); for (let k = 0; k < 4; k++) { const c = mesh(jit(new THREE.IcosahedronGeometry(.5, 1), .15), [0x6b6460, 0x7a726c, 0x5a5450][k % 3], (k % 2 - .5) * .7, .35 + (k > 1 ? .45 : 0), (k >> 1) * .2 - .1, br); c.scale.set(1, .8, 1); }
        const gl = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTex, color: 0xffb060, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); gl.scale.setScalar(2.4); gl.position.y = .6; br.add(gl);
        return br;
      },
    },
    castleAt: [6, -26], castleOpen: true, // tường đá đặt chỗ khác và không chặn đường
    castle(g, add, T) { /* tường đá 8 khối, hiện dần theo số khối đá */
      const { THREE, mesh, jit } = G;
      for (let k = 0; k < 8; k++) { const t = T(); const x = (k - 3.5) * 2.1; mesh(jit(new THREE.BoxGeometry(2, 1.6, 1.4), .05), [0x6b6460, 0x7a726c][k % 2], x, .8, Math.abs(x) * .12, t); mesh(jit(new THREE.BoxGeometry(1.2, .9, 1.1), .05), 0x5a5450, x + .3, 2, Math.abs(x) * .12, t); add(t); }
    },
    build() { /* miệng núi lửa, suối dung nham, vòng lửa đấu trường, Rồng lửa (ẩn tới khi xây xong tường) */
      const { THREE, FX, emit, G0, mesh, jit, hAt, scene, solids, makeDino } = G;
      FX.fire = (x, y, z) => emit(x, y, z, 24, { colors: [0xff5a1f, 0xffa21f, 0xffe066], speed: 3, up: 2.2, g: -1.5, life: .9, size: .55, add: true });
      const vg = G0(0, -96); const vc = mesh(jit(new THREE.ConeGeometry(46, 58, 30, 6, true), .05), 0x3a2e2c, 0, 26, 0, vg); vc.castShadow = false; mesh(new THREE.CylinderGeometry(7, 8, 1.2, 24), new THREE.MeshBasicMaterial({ color: 0xff5a1f }), 0, 55, 0, vg);
      const lmat = new THREE.MeshStandardMaterial({ color: 0xff5a1f, emissive: 0xff4a10, emissiveIntensity: 1, roughness: .4 });
      [[-30, -50, 6, 40, .5], [40, 10, 5, 30, -.9], [-44, 20, 5, 26, 1.2]].forEach(([x, z, w, l, ry]) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, l, 1, 1), lmat); m.rotation.set(-Math.PI / 2, 0, ry); m.position.set(x, hAt(x, z) + .12, z); scene.add(m); lavaM.push(m); solids.push({ x, z, r: w / 2 + .3 }); });
      const ring = new THREE.Mesh(new THREE.RingGeometry(8.5, 9.3, 48), new THREE.MeshBasicMaterial({ color: 0xff8a3d, transparent: true, opacity: .7 })); ring.rotation.x = -Math.PI / 2; ring.position.set(ARENA.x, hAt(ARENA.x, ARENA.z) + .08, ARENA.z); scene.add(ring);
      const d = makeDino(0xc0392b, 0xffb347, 0x6a1010, 'dragon', 'rex'); d.g.scale.setScalar(2.6); d.g.position.set(ARENA.x, hAt(ARENA.x, ARENA.z), ARENA.z - 3); d.g.rotation.y = 0;
      for (const s of [-1, 1]) { const w = mesh(new THREE.ConeGeometry(1.4, 3.6, 3), 0x8a1f1f, s * 1.6, 2.6, -.6, d.b); w.rotation.set(0, 0, s * 1.25); w.scale.z = .15; }
      for (const s of [-1, 1]) { const h = mesh(new THREE.ConeGeometry(.12, .5, 6), 0xfff3d6, s * .22, .45, -.1, d.head); h.rotation.x = -.4; }
      d.g.visible = false; scene.add(d.g); dragon = { g: d.g, d, ft: 0 }; solids.push({ x: ARENA.x, z: ARENA.z - 3, r: 2.6 });
    },
    tick(dt) { /* dung nham dâng mỗi 80 giây (20 giây cuối), rồng phun lửa */
      const { EVT, DR, SFX, toast, hAt, tSec, animDino, FX } = G, t = Date.now() / 1000, on = t % 80 > 60;
      lavaM.forEach((m, i) => { m.material.emissiveIntensity = .8 + .4 * Math.sin(tSec * 2 + i) + (on ? .6 : 0); m.position.y = hAt(m.position.x, m.position.z) + .12 + (on ? .25 : 0); });
      if (on && !EVT.on) { EVT.on = true; SFX.rumble(); toast(!goalMet() ? 'Dung nham dâng lên! Mau xây tường đá!' : 'Núi lửa rung chuyển! Rồng lửa đang giận dữ.'); } else if (!on && EVT.on) EVT.on = false;
      if (dragon && dragon.g.visible) { animDino(dragon.d, 0, dt); if (DR.r < 3 && (dragon.ft -= dt) <= 0) { dragon.ft = 2.2 + Math.random() * 2; const g = dragon.g.position; FX.fire(g.x, g.y + 5.5, g.z + 3); } }
      if (goalMet() && dragon && !dragon.g.visible) dragonWake();
    },
    // số khối đá đổi (nhặt được hoặc đồng bộ từ máy khác): đủ thì rồng thức dậy
    shUpd() { if (goalMet()) dragonWake(); },
    // tiến độ đấu rồng (khóa `dr`) vừa nhận từ bản lưu/máy khác
    drUpd() { if (dragon) { dragon.g.visible = goalMet(); dragonHurt(true); } },
    cand(p, q) {
      const { DR, hAt } = G;
      if (goalMet() && DR.r < 3 && Math.hypot(q.x - ARENA.x, q.z - ARENA.z) < 10) return { type: 'dragon', pos: { x: ARENA.x, y: hAt(ARENA.x, ARENA.z), z: ARENA.z }, lbl: 'Đấu Rồng lửa' };
    },
    act(p, c) {
      if (c.type !== 'dragon') return false;
      const { DR, ask, makeQ, makeOrderQ, world, toast } = G, r = DR.r;
      ask(p, r === 0 ? makeQ('v', p) : r === 1 ? makeQ('l', p) : makeOrderQ(p), ok => { if (ok) world('drag', r, p.i); else { dragonRoar(); toast('Rồng lửa phun lửa! Cả đội cố lên!', p.i); } });
      return true;
    },
    world(k, i, p) {
      if (k !== 'drag') return undefined;
      const { DR, drNeed, FX, SFX, floatText, toast } = G;
      if (i !== DR.r) return true; DR.h++; p.stars += 15; const d = dragon.g.position; FX.sparkle(d.x, d.y + 3, d.z); SFX.good(); floatText(p.d.g.position, '+15 sao', '#ffd23f', p.i);
      if (DR.h >= drNeed()) { DR.r++; DR.h = 0; dragonHurt(); toast(DR.r < 3 ? 'Rồng lửa yếu đi! Vòng ' + (DR.r + 1) + ': ' + ['Từ vựng', 'Nghe', 'Xếp câu'][DR.r] + '.' : 'Rồng lửa đã thua và trở thành bạn của đảo!'); }
      return true;
    },
    done() { return G.DR.r >= 3; },
    // chữ ô mục tiêu và dòng nhiệm vụ sau khi xây xong tường
    hud() { const { DR, drNeed } = G; return goalMet() ? 'vòng ' + Math.min(DR.r + 1, 3) + '/3 · ' + DR.h + '/' + drNeed() : ''; },
    misT() { return goalMet() ? 'Đấu Rồng lửa ở đấu trường' : ''; },
    guide() { if (goalMet()) return [{ x: ARENA.x, z: ARENA.z }]; const L = []; G.bushes.filter(b => b.has).forEach(b => L.push(b.g.position)); return L; },
  };
});
