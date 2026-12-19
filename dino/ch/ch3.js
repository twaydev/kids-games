/* Chương 3: Rừng rậm Kho báu. Đọc bản đồ kho báu bằng tiếng Anh (câu theo trình độ của bé), đi tới đúng chỗ
   (under, behind, next to, in, on, between…) rồi bấm Đào ở đây. Đào đúng: +20 sao, hiện rương vàng 6 giây.
   Cứ 95 giây có 20 giây sương mù dày. Dời nguyên từ game.js, giữ đúng luật, số sao, câu chữ và thứ tự gọi rnd(). */
DinoCh(3, G => {
  /* chỗ có thể đào: [x, z, bán kính] (game.js cũng tránh đặt cây/đá đè lên các chỗ này qua móc slots) */
  const SLOTS = {
    redU: [-24, 4, 2.8], redN: [-19.5, 4, 2.5], hutF: [22, 18, 2.6], hutB: [22, 10, 2.6], hutN: [26.5, 14, 2.6], boatI: [-8.4, -10, 2.4], boatN: [-6.6, -5.4, 2.4],
    blueU: [6, -24, 2.8], blueN: [10.5, -24, 2.5], rockO: [-10, 20, 3.8], rockN: [-10, 25.5, 2.5], fallU: [0, 52.5, 2.8], fallN: [6, 52, 2.5], mid: [-17, 12, 2.8],
  };
  /* bản đồ kho báu: [chỗ đúng, câu cho starters, movers, flyers] */
  const TRS = [
    ['redU', "The treasure is under the red tree.", "Find the tree with red leaves. The treasure is under it, not next to it.", "The treasure isn't near the water. Look for the tall tree with red leaves and dig under it."],
    ['hutB', "The treasure is behind the hut.", "Go to the old hut. The treasure isn't in front of the door. It's behind the hut.", "Walk to the old hut, but don't dig by the green door. The treasure is on the other side, behind the hut."],
    ['boatI', "The treasure is in the boat.", "Go to the pond. There's a small boat there. The treasure is in the boat.", "Someone left the treasure in a small wooden boat. You'll find the boat next to the pond."],
    ['blueN', "The treasure is next to the blue tree.", "Find the tree with blue leaves. Don't dig under it. The treasure is next to it.", "The pirates hid it beside a strange tree with blue leaves. It isn't underneath the tree, it's next to it."],
    ['hutF', "The treasure is in front of the hut.", "Go to the old hut and find the door. The treasure is in front of the hut.", "Look for the hut with the green door. The treasure is buried right in front of it, not behind it."],
    ['rockO', "The treasure is on the big rock.", "The treasure is on the biggest rock in the jungle. Go and find it!", "There's a huge grey rock in the middle of the trees. The treasure is on top of it, not next to it."],
    ['fallU', "The treasure is under the waterfall.", "Listen for the water! The treasure is under the waterfall.", "Follow the sound of falling water to the cliff. The treasure is under the waterfall, in the little pool."],
    ['mid', "The treasure is between the big rock and the red tree.", "Go to the big rock. Then walk to the red tree. The treasure is between them.", "Stand halfway between the huge grey rock and the tree with red leaves. That's where you should dig."]];
  /* thứ tự bản đồ cố định (mọi máy như nhau), kho báu thứ n dùng bản đồ TORD[n] */
  const TORD = (() => { const a = TRS.map((_, i) => i); let x = 11; for (let i = a.length - 1; i > 0; i--) { x = (x * 16807) % 2147483647; const j = x % (i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; })();
  const trNow = () => TRS[TORD[G.shells % TRS.length]];
  let fall = null;
  return {
    intro: 'Đọc bản đồ kho báu, đi tới đúng chỗ rồi bấm Đào ở đây!',
    guideMsg: 'Đọc bản đồ kho báu ở trên rồi đi tìm nhé!',
    // h: độ cao biển tên (như bản cũ)
    lmk: { red: { x: -24, z: 4, n: 'red tree', h: 7.6 }, blue: { x: 6, z: -24, n: 'blue tree', h: 7.6 }, hut: { x: 22, z: 14, n: 'old hut', h: 6 }, boat: { x: -8.4, z: -10, n: 'boat', h: 2.6 },
      rock: { x: -10, z: 20, n: 'big rock', h: 3.6 }, fall: { x: 0, z: 56, n: 'waterfall', h: 10.5 } },
    slots: SLOTS,
    // bảng màu tán cây, số cây trong đảo, số bụi cỏ (rừng rậm nên nhiều hơn)
    tone: [.1, .1, .2, .95, .6, .78, .1, .3],
    trees: [170, 6],
    tufts: 230,
    crit: ['frog', 'lizard', 'beetle', 'snake', 'parrot', 'lizard', 'frog'],
    decor() { /* sương nhẹ sẵn, dây leo và cây dương xỉ lớn */
      const { THREE, mesh, scene, hAt, rnd, freeSpot, WR } = G;
      scene.fog.near = 45; scene.fog.far = 125;
      for (let n = 0, N = 30 * G.AK | 0; n < N; n++) { // số lượng theo diện tích đảo; 30 cây đầu giữ đúng chỗ cũ (dòng rnd 0)
        G.RS = n >= 30; const q = n < 30 ? freeSpot(8, G.WR0 - 4, 1) : freeSpot(G.WR0 - 4, WR - 4, 1); /* phần thêm nằm ở vùng đất mới */ if (!q) continue; const [x, z] = q;
        if (G.V2 && G.V2.jungle && G.V2.jungle.isOn()) { for (let i = 0; i < 9; i++) rnd(); G.V2.jungle.put('fern', x, hAt(x, z), z, n * 1.3, 1.1 + (n % 5) * .12); continue; } // rừng vẽ bằng code: giữ đúng số lần gọi rnd()
        const g = new THREE.Group(); g.position.set(x, hAt(x, z), z);
        for (let i = 0; i < 9; i++) { const f = mesh(new THREE.ConeGeometry(.35, 3, 4), 0x2f8a3f, 0, 0, 0, g); f.geometry.translate(0, 1.5, 0); f.rotation.set(0, i * .7, 1 + rnd() * .25); f.scale.z = .25; f.castShadow = false; }
        scene.add(g);
      }
      G.RS = 0;
    },
    landmarks() { /* cây đỏ, cây xanh, chòi cũ, thuyền, tảng đá lớn, thác nước (chạy trước khi gộp mesh tĩnh) */
      const { THREE, mesh, scene, hAt, solids, canopy, jit, V2LOD, WATER_Y, LMK: L } = G;
      const G1 = (x, z) => { const g = new THREE.Group(); g.position.set(x, hAt(x, z), z); scene.add(g); return g; };
      { const g = G1(L.red.x, L.red.z); mesh(new THREE.CylinderGeometry(.5, .8, 5, 10), 0x5c3b26, 0, 2.5, 0, g); canopy(g, 1.5, [0xd9342b, 0xe8552f, 0xc22a22, 0xf0743a], 8, 3.6, 2.4); solids.push({ x: L.red.x, z: L.red.z, r: .9 }); }
      { const g = G1(L.blue.x, L.blue.z); mesh(new THREE.CylinderGeometry(.45, .75, 4.6, 10), 0x5a4a3a, 0, 2.3, 0, g); canopy(g, 1.4, [0x3f7fe0, 0x5b97f0, 0x2f6fd6, 0x7fb2ff], 8, 3.4, 2.4); solids.push({ x: L.blue.x, z: L.blue.z, r: .9 }); }
      {
        const g = G1(L.hut.x, L.hut.z); mesh(new THREE.BoxGeometry(4, 2.6, 4), 0x9c6b3e, 0, 1.3, 0, g); const rf = mesh(new THREE.ConeGeometry(3.4, 2.2, 4), 0x6b4a2a, 0, 3.7, 0, g); rf.rotation.y = Math.PI / 4;
        mesh(new THREE.BoxGeometry(1.1, 1.8, .12), 0x2e9b4a, 0, .9, 2.02, g); mesh(new THREE.BoxGeometry(.8, .7, .1), 0x2b2b2b, 1.2, 1.6, -2.02, g); solids.push({ x: L.hut.x, z: L.hut.z, r: 2.6 });
      }
      {
        const g = G1(L.boat.x, L.boat.z); g.position.y = Math.max(g.position.y, WATER_Y + .1); g.rotation.y = .4;
        const hull = mesh(new THREE.CylinderGeometry(1, 1, 3.4, 14, 1, true, 0, Math.PI), 0x8b5a2b, 0, .85, 0, g, { side: THREE.DoubleSide }); hull.rotation.set(Math.PI / 2, 0, Math.PI);
        mesh(new THREE.BoxGeometry(1.9, .1, .4), 0x6b4220, 0, .75, 0, g); const oar = mesh(new THREE.BoxGeometry(.1, .08, 2.4), 0xc9a26b, .7, 1, .3, g); oar.rotation.y = .3;
      }
      { const g = G1(L.rock.x, L.rock.z); const r = mesh(jit(new THREE.IcosahedronGeometry(1, V2LOD ? 1 : 2), .15), 0x8d8a82, 0, .9, 0, g); r.scale.set(2.5, 1.3, 2.3); solids.push({ x: L.rock.x, z: L.rock.z, r: 2.3 }); }
      {
        const g = G1(L.fall.x, L.fall.z); const c = mesh(jit(new THREE.BoxGeometry(14, 9, 4, 6, 4, 2), .06), 0x7a6f62, 0, 4.5, 1, g); c.castShadow = false;
        for (const x of [-5.5, 5.5]) canopy(g, 1, [0x3f8f3a, 0x4aa043, 0x357a33], 4, 9.2, 2.2);
        const pool = mesh(new THREE.CircleGeometry(2.6, 28), 0x2f9bc9, 0, .06, -3.5, g, { roughness: .1, metalness: .2 }); pool.rotation.x = -Math.PI / 2; pool.castShadow = false; solids.push({ x: L.fall.x, z: L.fall.z + 1, r: 5.5 });
      }
      const wm = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 8.6, 1, 8), new THREE.MeshStandardMaterial({ color: 0x8fd3f5, roughness: .1, transparent: true, opacity: .85, emissive: 0x3f8fc9, emissiveIntensity: .3 }));
      wm.position.set(L.fall.x, hAt(L.fall.x, L.fall.z) + 4.4, L.fall.z - 1.05); wm.rotation.y = Math.PI; wm.userData.dyn = 1; scene.add(wm); fall = wm;
    },
    tick(dt) { /* sương mù: 20 giây cuối mỗi 95 giây (dùng TIDE chung như bản cũ); thác nước lấp lánh */
      const { TIDE, scene, toast } = G, t = Date.now() / 1000, ph = t % 95, fg = ph > 75 ? 1 : 0;
      TIDE.lv += (fg - TIDE.lv) * Math.min(1, dt * .5); scene.fog.near = 45 - 33 * TIDE.lv; scene.fog.far = 125 - 85 * TIDE.lv;
      if (fg && !TIDE.on) { TIDE.on = 1; toast('Sương mù! Khó nhìn đường rồi. Đọc kỹ bản đồ nhé.'); } else if (!fg && TIDE.on) { TIDE.on = 0; toast('Sương mù tan rồi!'); }
      if (fall) fall.material.emissiveIntensity = .25 + .12 * Math.sin(G.tSec * 9);
    },
    cand(p, q) {
      const { has, hAt } = G;
      let best = null, bd = 1e9;
      for (const id in SLOTS) { const [x, z, r] = SLOTS[id], d = Math.hypot(q.x - x, q.z - z); if (d < r * (has(p, 'safari') ? 1.3 : 1) && d < bd) { bd = d; best = id; } }
      if (best) { const [x, z] = SLOTS[best]; return { type: 'dig', pos: { x, y: hAt(x, z), z }, o: best, lbl: 'Đào ở đây' }; }
    },
    act(p, c) {
      if (c.type !== 'dig') return false;
      const { SFX, FX, panOf, toast, track, world, goalN, LK } = G;
      const now = performance.now(); if (now - (p.digT || 0) < 2500) return true; p.digT = now; const pos = c.pos; p.d.chomp = .6; SFX.step(1, panOf(pos)); FX.dust(pos.x, pos.y, pos.z, 10);
      if (G.shells >= goalN()) { toast('Đã tìm đủ kho báu rồi!', p.i); return true; }
      { const T = trNow(), lvI = { starters: 1, movers: 2 }[p.lv || LK] || 3; track(p, 'Đọc chỉ dẫn', 'dig-' + (p.lv || LK) + '-' + T[0], T[lvI], c.o === T[0]); }
      if (c.o === trNow()[0]) { G.cheer(p, true); world('treasure', G.shells, p.i); } else { SFX.bad(); G.cheer(p, false); toast('Không có kho báu ở đây. Đọc lại bản đồ nhé!', p.i); }
      return true;
    },
    world(k, i, p) {
      if (k !== 'treasure') return undefined;
      if (i !== G.shells) return true;
      const { THREE, mesh, scene, hAt, SFX, FX, panOf, floatText, toast, goalN, mapUpd } = G;
      const id = trNow()[0], [x, z] = SLOTS[id], y = hAt(x, z); G.shells++; SFX.good(); SFX.pop(panOf({ x, z })); FX.sparkle(x, y, z); FX.hatch(x, y, z);
      const g = new THREE.Group(); g.position.set(x, y, z); mesh(new THREE.BoxGeometry(1.1, .62, .75), 0x8b5a2b, 0, .31, 0, g); mesh(new THREE.BoxGeometry(1.14, .26, .79), 0xffc83d, 0, .75, 0, g, { metalness: .6, roughness: .3 }); scene.add(g);
      setTimeout(() => { scene.remove(g); }, 6000); p.stars += 20; floatText({ x, y, z }, '+20 sao', '#ffd23f', p.i);
      const sh = G.shells, n = goalN();
      toast(p.name + ' tìm thấy kho báu! ' + Math.min(sh, n) + '/' + n + (sh < n ? ' · Xem bản đồ mới.' : '')); mapUpd();
      return true;
    },
    map() { /* khung bản đồ kho báu (#tmap trong index.html): câu chỉ dẫn theo trình độ từng bé, nút Nghe */
      const { started, NET, P, LK, LV, SFX, say, goalN } = G, $ = s => document.querySelector(s);
      const box = $('#tmap'), sh = G.shells, n = goalN(); box.hidden = !started || sh >= n; $('#tmN').textContent = Math.min(sh + 1, n) + '/' + n; const L = $('#tmL');
      const ps = NET.role ? [P[NET.me]] : P.filter(p => !p.off), seen = new Set();
      /* câu chỉ dẫn không đổi thì giữ nguyên các dòng cũ: không thay nút Nghe ngay dưới ngón tay bé đang chạm */
      const key = sh + '|' + ps.map(p => p.lv || LK).join(','); if (L.dataset.k === key && L.childElementCount) return; L.dataset.k = key; L.innerHTML = '';
      ps.forEach(p => {
        const lv = p.lv || LK; if (seen.has(lv)) return; seen.add(lv); const t = trNow()[{ starters: 1, movers: 2, flyers: 3 }[lv] || 3];
        const r = document.createElement('p'), w = document.createElement('i'), tx = document.createElement('span'), b = document.createElement('button');
        w.textContent = LV[lv].name; tx.textContent = t; b.textContent = 'Nghe'; b.onclick = () => { SFX.init(); say(t); };
        if (ps.length > 1) r.append(w); r.append(tx, b); L.appendChild(r);
      });
    },
    guide() { return []; },
  };
});
