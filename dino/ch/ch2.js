/* Chương 2: Bãi biển San hô. Đảo cát giữa biển: nhặt vỏ sò (bụi chung của game) để xây lâu đài cát. Mỗi 80 giây có
   16 giây thủy triều lên: biển dâng, vỏ sò xa bờ (>40) bị che, đảo thu hẹp; cả đội trả lời đúng 3 câu thì đẩy lùi
   được sóng (+10 sao mỗi bạn), sóng rút để lại vỏ sò mới ven biển.
   Dời nguyên từ game.js, giữ đúng luật, số sao, chữ, thứ tự gọi rnd(). TIDE vẫn nằm ở lõi (chương 3, 6 cũng dùng). */
DinoCh(2, G => {
  let sea = null, foam = null, C = null;
  // thủy triều theo giờ thật: 16 giây cuối mỗi chu kỳ 80 giây (trả về số chu kỳ + 1, 0 = không có triều)
  const tideNow = () => { const T = G.TIDE, t = Date.now() / 1000, ci = Math.floor(t / T.T); return ci !== T.beat && t - ci * T.T > T.T - T.H ? ci + 1 : 0; };
  const covered = b => G.TIDE.lv > .3 && Math.hypot(b.x, b.z) > 40 * G.ISLK; // đảo giãn theo ISLK (diện tích x5)
  return {
    get intro() { return 'Nhặt ' + G.goalN() + ' vỏ sò để xây lâu đài cát! Bắt mồi thì nghe rồi chọn từ. Coi chừng thủy triều!'; },
    // màu sương, trời, mặt đất phản chiếu
    sky: { fog: 0xd8eff4, mid: 0xbfe7f6, bot: 0xe4f5f6, gnd: 0xe6d29a },
    // đảo nhỏ giữa biển: bán kính 66, không núi/rừng ngoài rìa, đồi cát cao dần rồi chìm xuống biển
    wr: 66, coast: 1,
    lift(x, z, d) { d /= G.ISLK; return .6 * (1 - G.sm((d - 56) / 12)) - (d > 64 ? (d - 64) * .3 * G.ISLK : 0); },
    paint(c, x, z, h) { /* cát khô ở giữa, cát ướt sát mép nước */
      const { THREE, sm } = G;
      if (!C) C = [new THREE.Color(0xd9c58a), new THREE.Color(0xf3dfa6), new THREE.Color(0xb89a62)];
      const d = Math.hypot(x, z) / G.ISLK; c.lerp(C[0], 1 - sm((40 - d) / 10) * .85 + (Math.random() - .5) * .05); c.lerp(C[1], .55); if (h < .15) c.lerp(C[2], sm((.15 - h) / .5) * .8);
    },
    grain: [.1, 3.2],
    sea() { /* biển và bọt sóng quanh đảo */
      const { THREE, scene, WATER_Y, WR, V2CH, V2 } = G;
      sea = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), new THREE.MeshStandardMaterial({ color: 0x2aa9cc, roughness: .12, metalness: .2, transparent: true, opacity: .92 }));
      sea.rotation.x = -Math.PI / 2; sea.position.y = WATER_Y - .05; sea.receiveShadow = true; scene.add(sea); if (V2CH) V2.waterMat(sea.material, 900, { tile: 7, deep: 0x0b6f93, strength: .7 });
      foam = new THREE.Mesh(new THREE.RingGeometry(WR - 1.2, WR + 1.6, 120), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .45, depthWrite: false }));
      foam.rotation.x = -Math.PI / 2; foam.position.y = WATER_Y - .02; scene.add(foam);
    },
    wrCut() { return 8 * G.ISLK * G.TIDE.lv; },
    // 70% là dừa; 60 cây, chừa trống bán kính 11 ở giữa; không đặt đá chỗ lâu đài (0,-6)
    palm: .7, trees: [60, 11], clear: [0, -6, 5],
    grass: [.2, 38], flowers: 110, flR: 34,
    crit: ['crab', 'turtle', 'crab', 'chick', 'frog', 'crab', 'beetle'],
    bush(g, n) { /* vỏ sò nằm trên ụ cát (không chặn đường) */
      const { THREE, mesh, S, dotTex } = G;
      mesh(S(.9, 14, 8), 0xe9d08f, 0, -.35, 0, g).scale.set(1.2, .5, 1.2); const br = new THREE.Group(); g.add(br); const pc = [0xffb3c7, 0xffd2a8, 0xfff0d6, 0xc9b5ff][n % 4];
      const sh = mesh(new THREE.SphereGeometry(.55, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), pc, -.15, .12, 0, br, { roughness: .45 }); sh.scale.set(1, .42, 1.05); sh.rotation.x = -.35;
      for (let k = 0; k < 5; k++) { const r = mesh(new THREE.BoxGeometry(.05, .05, 1.05), 0xffffff, -.15 + (k - 2) * .19, .3 - Math.abs(k - 2) * .05, 0, br); r.rotation.x = -.35; r.castShadow = false; }
      const co = mesh(new THREE.ConeGeometry(.22, .75, 9), 0xfff3dc, .45, .22, .25, br, { roughness: .5 }); co.rotation.set(1.3, 0, .5);
      const gl = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTex, color: 0xfff0b0, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); gl.scale.setScalar(2.4); gl.position.y = .5; br.add(gl);
      return [br, 0];
    },
    berry: { lbl: 'Nhặt vỏ sò', hint: 'vỏ sò', got: ' nhặt được vỏ sò! Lâu đài cát: ' },
    covered,
    castle(g, add, T) { /* lâu đài cát ở (0,-6), hiện dần theo số vỏ sò */
      const { THREE, mesh } = G, SC = 0xe7c983, SD = 0xd6b36c;
      add(mesh(new THREE.BoxGeometry(3.2, .8, 3.2), SC, 0, .4, 0, g));
      for (const [x, z] of [[-1.5, -1.5], [1.5, -1.5], [-1.5, 1.5], [1.5, 1.5]]) {
        const t = T(); t.position.set(x, 0, z); mesh(new THREE.CylinderGeometry(.5, .6, 1.9, 12), SD, 0, .95, 0, t);
        for (let k = 0; k < 6; k++) mesh(new THREE.BoxGeometry(.2, .25, .2), SD, Math.cos(k) * .45, 2, Math.sin(k) * .45, t); add(t);
      }
      add(mesh(new THREE.BoxGeometry(2.2, 1.5, 2.2), SC, 0, 1.55, 0, g));
      { const t = T(); mesh(new THREE.CylinderGeometry(.7, .8, 1.4, 14), SD, 0, 2.9, 0, t); mesh(new THREE.ConeGeometry(.85, 1, 14), 0xd98b5f, 0, 4.1, 0, t); add(t); }
      { const t = T(); for (const x of [-1.1, 0, 1.1]) mesh(new THREE.BoxGeometry(.3, .3, .3), SD, x, 2.45, 1.1, t); mesh(new THREE.BoxGeometry(.6, .8, .1), 0x8b5a2b, 0, 1.2, 1.12, t); add(t); }
      { const t = T(); mesh(new THREE.CylinderGeometry(.03, .03, 1.4, 5), 0x6b4a2f, 0, 5.2, 0, t); const f = mesh(new THREE.BoxGeometry(.7, .42, .03), 0xe63946, .36, 5.7, 0, t); f.castShadow = false; add(t); }
      { const t = T(); [[-1.9, 0], [1.9, .6], [0, 1.95], [-.8, -1.95]].forEach(([x, z], k) => { const s = mesh(new THREE.SphereGeometry(.2, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), [0xffb3c7, 0xffd2a8, 0xc9b5ff, 0xfff0d6][k], x, .8, z, t); s.scale.y = .5; }); add(t); }
    },
    castleR: 2.3,
    // trả lời đúng lúc triều lên: tính một lần đẩy sóng
    right(p) { const T = G.TIDE; if (T.on && !T.won) G.world('tide', T.on, p.i); },
    world(k, i, p) {
      if (k !== 'tide') return undefined;
      const { TIDE, FX, SFX, P, NET, floatText } = G;
      if (i !== TIDE.on || TIDE.won) return true;
      TIDE.hits++; const g = p.d.g.position; FX.splash(g.x, g.y, g.z); floatText(g, 'Sóng lùi ' + TIDE.hits + '/3', '#7fd6ff');
      if (TIDE.hits >= 3) { TIDE.won = true; TIDE.beat = i - 1; SFX.good(); P.filter(o => !o.off && (!NET.role || o.i === NET.me)).forEach(o => o.stars += 10); }
      return true;
    },
    tick(dt) {
      const { TIDE, SFX, toast, bushes, WATER_Y, tSec } = G, hi = tideNow();
      if (hi && !TIDE.on) { TIDE.on = hi; TIDE.hits = 0; TIDE.won = false; SFX.splash(null, 1.6); setTimeout(() => SFX.splash(null, 1.2), 500); toast('Thủy triều lên! Chạy lên đồi cát. Cả đội trả lời đúng 3 câu để đẩy lùi sóng.'); }
      else if (!hi && TIDE.on) { TIDE.on = 0; bushes.forEach(b => { if (Math.hypot(b.x, b.z) > 40 * G.ISLK && !b.has) { b.has = true; b.t = 0; } }); toast(TIDE.won ? 'Cả đội đẩy lùi được thủy triều! Mỗi bạn +10 sao.' : 'Sóng rút rồi! Sóng để lại vỏ sò mới ven biển.'); }
      TIDE.lv += ((TIDE.on ? 1 : 0) - TIDE.lv) * Math.min(1, dt * .6); sea.position.y = WATER_Y - .05 + TIDE.lv * .7;
      bushes.forEach(b => { b.br.visible = b.has && !covered(b); });
      foam.material.opacity = .3 + .2 * Math.sin(tSec * 1.3); const k = (1 + .012 * Math.sin(tSec * 1.3)) * (1 - .16 * TIDE.lv); foam.scale.set(k, k, 1); foam.position.y = sea.position.y + .03;
    },
    hud() { const { TIDE, shells, goalN } = G; return Math.min(shells, goalN()) + '/' + goalN() + (TIDE.on && !TIDE.won ? ' · Triều ' + TIDE.hits + '/3' : ''); },
    guide() { return G.bushes.filter(b => b.has).map(b => b.g.position); },
  };
});
