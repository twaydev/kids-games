/* Chương 6: Núi Tuyết. Đẽo khối băng bằng câu xếp chữ (makeOrderQ) để xây nhà băng. Trời lạnh nên đói nhanh,
   ở gần lửa trại thì đỡ đói. Mỗi 100 giây có 22 giây bão tuyết: đói nhanh gấp đôi, sương mù dày, tuyết rơi mạnh.
   Dời nguyên từ game.js, giữ đúng luật, số sao, thứ tự gọi rnd(). Bão tuyết vẫn dùng TIDE chung (như chương 2)
   và makeOrderQ vẫn ở lõi vì chương 10 ôn lại. */
DinoCh(6, G => {
  const fireFl = [], snowP = { pts: null }, bushIce = {};
  const snowTick = dt => { /* tuyết rơi quanh camera người chơi 1, bão thì rơi nhanh và dạt theo gió */
    const P2 = snowP.pts; if (!P2) return; const { TIDE, CS } = G, a = P2.geometry.attributes.position, sp = 2 + 7 * TIDE.lv, wx = 1.5 + 8 * TIDE.lv; P2.position.set(CS[0].T.x, 0, CS[0].T.z);
    for (let i = 0; i < a.count; i++) { let y = a.getY(i) - sp * dt, x = a.getX(i) + wx * dt * .3; if (y < 0) { y += 30 } if (x > 35) x -= 70; a.setXY(i, x, y) } a.needsUpdate = true; P2.material.size = .85 + .3 * TIDE.lv;
  };
  return {
    intro: 'Xếp câu đúng để đẽo khối băng xây nhà băng. Trời lạnh nên đói nhanh, bão tuyết thì đến lửa trại sưởi ấm!',
    lmk: { fire: { x: 9, z: -15, n: 'campfire', h: 3.6 } },
    // cảnh chung: màu tán cây, bụi cỏ, không hoa, thú nhỏ xứ lạnh, nền xa, phủ tuyết lên đất, đất mịn, núi xa, đá, cỏ thưa
    tone: [.6, .6, .6, .5, .6, .5, .6, .5],
    tuft: 0x7f9a8a,
    flowers: 0,
    crit: ['penguin', 'rabbit', 'penguin', 'mouse', 'penguin', 'rabbit', 'chick'],
    ground: 0xeef4f8,
    tint: [0xf4f8fc, .82, .08],
    smooth: 1,
    mt: 0xeef3f8,
    rock: 0x9aa3ad,
    grassK: .12,
    flakes: 1, // đã có tuyết rơi riêng: sự kiện Giáng sinh không thêm tuyết
    env() { /* sương và bầu trời xứ tuyết */
      const { scene, sky } = G; scene.fog.color.set(0xe6eef5); scene.fog.near = 50; scene.fog.far = 140;
      sky.material.uniforms.mid.value.set(0xd6e6f3); sky.material.uniforms.bot.value.set(0xeef4f8); sky.material.uniforms.top.value.set(0x6fa3d6);
    },
    bush(g) { /* khối băng thay cho bụi quả */
      const { THREE, mesh, dotTex } = G, br = new THREE.Group(); g.add(br);
      /* v2: 5 khối băng dùng chung một vật liệu màu đỉnh (iceMat) và gắn mergeT để gộp thành 1 mesh (5 draw call -> 1) */
      const ice = G.V2CH ? (bushIce.m || (bushIce.m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .15, metalness: .1, transparent: true, opacity: .92 }))) : null;
      for (let k = 0; k < 5; k++) {
        const col = [0xcfeaf8, 0xb8dff5, 0xe2f3fc][k % 3], px = (k % 3 - 1) * .62, py = .28 + (k > 2 ? .55 : 0), pz = (k > 2 ? 0 : (k % 2) * .3 - .15);
        if (ice) {
          const bg = new THREE.BoxGeometry(.7, .55, .7), cc = new THREE.Color(col), n = bg.attributes.position.count, ca = new Float32Array(n * 3);
          for (let i = 0; i < n; i++) { ca[i * 3] = cc.r; ca[i * 3 + 1] = cc.g; ca[i * 3 + 2] = cc.b }
          bg.setAttribute('color', new THREE.BufferAttribute(ca, 3));
          const c = new THREE.Mesh(bg, ice); c.position.set(px, py, pz); c.rotation.y = k * .7; c.userData.mergeT = 1; br.add(c);
        } else { const c = mesh(new THREE.BoxGeometry(.7, .55, .7), col, px, py, pz, br, { roughness: .15, metalness: .1, transparent: true, opacity: .92 }); c.rotation.y = k * .7 }
      }
      const gl = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTex, color: 0xbfe8ff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); gl.scale.setScalar(2.6); gl.position.y = .6; br.add(gl);
      return [br, .9];
    },
    // chữ cho "bụi" của chương: nút, thông báo khi lấy được, gợi ý khi đứng xa
    bushTx: { lbl: 'Đẽo khối băng', got: ' đẽo được khối băng! Nhà băng: ', hint: 'khối băng' },
    bushQ(p) { return G.makeOrderQ(p); },
    castle(g, add, T) { /* nhà băng, hiện dần theo số khối băng */
      const { THREE, mesh } = G;
      for (let k = 0; k < 5; k++) { const r = 2.3 - k * .35; add(mesh(new THREE.CylinderGeometry(r - .22, r, .55, 20), [0xffffff, 0xe8f4fc][k % 2], 0, .28 + k * .55, 0, g, { roughness: .35 })) }
      { const c = mesh(new THREE.SphereGeometry(.85, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), 0xffffff, 0, 2.75, 0, g, { roughness: .35 }); add(c) }
      { const t = T(); const tn = mesh(new THREE.CylinderGeometry(.75, .75, 1.3, 14, 1, true, 0, Math.PI), 0xe8f4fc, 0, 0, 2.3, t, { side: THREE.DoubleSide }); tn.rotation.x = Math.PI / 2; mesh(new THREE.CircleGeometry(.6, 14, 0, Math.PI), 0x3a5a7a, 0, .02, 2.95, t); add(t) }
      { const t = T(); mesh(new THREE.CircleGeometry(.3, 12), 0x9fd8ff, 1.6, 1.4, 1, t, { emissive: 0x9fd8ff, emissiveIntensity: .5 }).rotation.y = 1; add(t) }
    },
    build() { /* lửa trại, hồ đóng băng, tuyết rơi */
      const { THREE, mesh, jit, G0, solids, dotTex, water, scene, LMK } = G, F = LMK.fire, g = G0(F.x, F.z);
      for (let k = 0; k < 5; k++) { const l = mesh(new THREE.CylinderGeometry(.14, .14, 1.6, 6), 0x6b4a2a, 0, .2, 0, g); l.rotation.set(Math.PI / 2, k * 1.26, 0) }
      for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; mesh(jit(new THREE.IcosahedronGeometry(.3, 1), .1), 0x8d8a82, Math.cos(a) * 1.2, .15, Math.sin(a) * 1.2, g) }
      [[.5, 1.3, 0xff5a1f], [.35, 1, 0xffa21f], [.2, .7, 0xffe066]].forEach(([r, h, c]) => { const f = new THREE.Mesh(new THREE.ConeGeometry(r, h, 8), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: .9 })); f.position.y = .3 + h / 2; g.add(f); fireFl.push(f) });
      const gl = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTex, color: 0xff9a3d, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); gl.scale.setScalar(5); gl.position.y = 1; g.add(gl); solids.push({ x: F.x, z: F.z, r: 1.5 });
      water.material.color.set(0xcfeaf5); water.material.opacity = .95;
      const N = G.coarse ? 900 : 2200, pos = new Float32Array(N * 3); for (let i = 0; i < N; i++) { pos[i * 3] = (Math.random() - .5) * 70; pos[i * 3 + 1] = Math.random() * 30; pos[i * 3 + 2] = (Math.random() - .5) * 70 }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); snowP.pts = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xffffff, size: .85, transparent: true, opacity: 1, map: dotTex, depthWrite: false })); snowP.pts.frustumCulled = false; scene.add(snowP.pts);
    },
    tick(dt) { /* bão tuyết: 22 giây cuối mỗi 100 giây (theo giờ thật, mọi máy cùng lúc) */
      const { TIDE, scene, SFX, toast, tSec } = G, t = Date.now() / 1000, st = t % 100 > 78 ? 1 : 0;
      TIDE.lv += (st - TIDE.lv) * Math.min(1, dt * .5); scene.fog.near = 50 - 40 * TIDE.lv; scene.fog.far = 140 - 100 * TIDE.lv;
      if (st && !TIDE.on) { TIDE.on = 1; SFX.rumble(); toast('Bão tuyết! Đói nhanh gấp đôi. Đến lửa trại để sưởi ấm!') } else if (!st && TIDE.on) { TIDE.on = 0; toast('Hết bão rồi! Tiếp tục xây nhà băng nào.') }
      snowTick(dt); fireFl.forEach((f, i) => { f.scale.y = .85 + .3 * Math.abs(Math.sin(tSec * 7 + i * 2)); f.rotation.y += dt * 2 });
    },
    cold(p) { /* hệ số đói vì lạnh: áo len thì như thường, gần lửa trại đỡ đói, khăn quàng đỡ một phần, bão thì gấp đôi */
      const { has, LMK, TIDE } = G; if (has(p, 'sweater')) return 1;
      const F = LMK.fire, g = p.d.g.position; if (Math.hypot(g.x - F.x, g.z - F.z) < 7) return .3; return (has(p, 'scarf') ? 1.2 : 1.5) * (TIDE.on ? 2 : 1);
    },
    hud() { const { TIDE, shells, goalN } = G; return Math.min(shells, goalN()) + '/' + goalN() + (TIDE.on ? ' · Bão tuyết!' : ''); },
  };
});
