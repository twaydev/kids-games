// jungle.js - cây cỏ, đá vẽ hoàn toàn bằng code cho mọi chương (bắt đầu từ rừng nhiệt đới chương 3; không dùng bộ mẫu có sẵn).
//  - Lá của các loài chung (cây tròn, lá kim, dừa, nấm...) có màu trung tính, nhuộm theo màu tán cây v1 của từng chương.
// Kỹ thuật:
//  - Cây sinh bằng thuật toán (tre, chuối, cau, đa, dương xỉ, cây lá to, đá rêu): ống thân theo đường cong,
//    lá dải gập gân giữa, lá kép, tán xù; bóng râm (AO) và màu nắng nướng sẵn vào màu đỉnh.
//  - Một BatchedMesh cho cả rừng: MỘT lần vẽ cho mọi cây, máy tự bỏ cây ngoài khung nhìn (từng cây).
//  - Đổi độ chi tiết theo khoảng cách (LOD): gần dùng bản nhiều mặt, xa dùng bản ít mặt, xa nữa thì ẩn.
//  - Shader: gió lay theo vị trí cây (không tốn CPU), nắng xuyên lá khi nhìn ngược sáng, lá sáng cả hai mặt.
//  - Tia nắng xiên (một lần vẽ), phấn hoa bay (một lần vẽ, chuyển động trên GPU), bóng lá lốm đốm trôi trên đất.
// Game (dino/game.js) gọi: take() thay cho scene.add() lúc dựng cây, build() sau khi gộp mesh tĩnh, tick() mỗi khung.
import * as THREE from 'three';

const uT = { value: 0 };
const _c = new THREE.Color(), _v = new THREE.Vector3(), _w = new THREE.Vector3();

/* ---------- bộ dựng hình ---------- */
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const col = (hex, k = 1) => _c.set(hex).multiplyScalar(k).clone();

class B {
  constructor() { this.p = []; this.n = []; this.c = []; this.f = []; this.l = []; this.i = []; this.L = 1; }
  v(p, n, c, f) { this.p.push(p.x, p.y, p.z); this.n.push(n.x, n.y, n.z); this.c.push(c.r, c.g, c.b); this.f.push(f); this.l.push(this.L); return this.p.length / 3 - 1; }
  t(a, b, c) { this.i.push(a, b, c); }
  q(a, b, c, d) { this.i.push(a, b, c, a, c, d); }
  geo() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('flex', new THREE.Float32BufferAttribute(this.f, 1));
    g.setAttribute('lm', new THREE.Float32BufferAttribute(this.l, 1)); // 1 = nhuộm theo màu riêng từng cây (lá), 0 = giữ màu nướng sẵn (thân, quả, tuyết)
    g.setIndex(this.i);
    const ng = g.toNonIndexed(); g.dispose(); // BatchedMesh cần mọi hình cùng kiểu (không chỉ số)
    ng.computeBoundingSphere(); ng.computeBoundingBox();
    return ng;
  }
}

/** Ống thân theo dãy điểm pts [{p, r}], sides cạnh. cf(t, a) -> màu, ff(t) -> độ lay. */
function tube(b, pts, sides, cf, ff) {
  const rows = [], up = new THREE.Vector3(0, 1, 0);
  for (let k = 0; k < pts.length; k++) {
    const a = pts[Math.max(0, k - 1)].p, c = pts[Math.min(pts.length - 1, k + 1)].p;
    const tg = c.clone().sub(a).normalize(), ref = Math.abs(tg.y) > .95 ? new THREE.Vector3(1, 0, 0) : up;
    const x = new THREE.Vector3().crossVectors(ref, tg).normalize(), y = new THREE.Vector3().crossVectors(tg, x);
    const t = k / (pts.length - 1), row = [];
    for (let s = 0; s <= sides; s++) {
      const an = s / sides * Math.PI * 2, n = x.clone().multiplyScalar(Math.cos(an)).addScaledVector(y, Math.sin(an));
      row.push(b.v(pts[k].p.clone().addScaledVector(n, pts[k].r), n, cf(t, an), ff(t)));
    }
    rows.push(row);
  }
  for (let k = 0; k < rows.length - 1; k++) for (let s = 0; s < sides; s++) b.q(rows[k][s], rows[k][s + 1], rows[k + 1][s + 1], rows[k + 1][s]);
}

/** Lá dải: gốc o, hướng ngang yaw, dài L, rộng W, ns đốt; rise độ vểnh, droop độ rủ; tear: xé rìa (chuối). */
function blade(b, o, yaw, L, W, ns, rise, droop, cA, cB, f0, f1, R, tear = 0, fold = .25) {
  const d = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw)), sd = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
  const P = t => o.clone().addScaledVector(d, L * t * (1 - .25 * droop * t)).add(new THREE.Vector3(0, L * (rise * t - droop * t * t), 0));
  let prev = null;
  for (let k = 0; k <= ns; k++) {
    const t = k / ns, p = P(t), tg = P(Math.min(1, t + .02)).sub(P(Math.max(0, t - .02))).normalize();
    let w = W * Math.sin(Math.PI * Math.min(1, t * 1.08)) ** .7; if (tear && k > 0 && k < ns && R() < tear) w *= .35;
    const n = new THREE.Vector3().crossVectors(tg, sd).normalize(); if (n.y < 0) n.negate();
    const cm = cA.clone().lerp(cB, t), ce = cm.clone().multiplyScalar(1.12), f = f0 + (f1 - f0) * t;
    const mid = b.v(p.clone().addScaledVector(n, W * fold * .3), n, cm.clone().multiplyScalar(.92), f);
    const l = b.v(p.clone().addScaledVector(sd, w), n.clone().addScaledVector(sd, .35).normalize(), ce, f + .05);
    const r = b.v(p.clone().addScaledVector(sd, -w), n.clone().addScaledVector(sd, -.35).normalize(), ce, f + .05);
    if (prev) { b.q(prev[1], prev[0], mid, l); b.q(prev[0], prev[2], r, mid); }
    prev = [mid, l, r];
  }
}

/** Lá kép (cau, dương xỉ): cuống cong, các lá chét hai bên là tam giác mảnh. */
function pinnate(b, o, yaw, L, ns, nl, ll, rise, droop, cA, cB, f0, f1) {
  const d = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw)), sd = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
  const P = t => o.clone().addScaledVector(d, L * t).add(new THREE.Vector3(0, L * (rise * t - droop * t * t), 0));
  blade(b, o, yaw, L, L * .012, ns, rise, droop, cA, cA, f0, f1, Math.random, 0, 0); // cuống
  const up = new THREE.Vector3(0, 1, 0);
  for (let k = 1; k <= nl; k++) {
    const t = .12 + .85 * k / nl, p = P(t), q0 = P(t - .04), q1 = P(Math.min(1, t + .04)), len = ll * Math.sin(Math.PI * (.15 + .8 * t)) ** .6;
    const c = cA.clone().lerp(cB, t), f = f0 + (f1 - f0) * t;
    for (const s of [1, -1]) {
      const tip = p.clone().addScaledVector(sd, s * len).addScaledVector(d, len * .45).addScaledVector(up, -len * (.25 + .4 * t));
      const n = new THREE.Vector3().crossVectors(tip.clone().sub(q0), q1.clone().sub(q0)).normalize(); if (n.y < 0) n.negate();
      b.t(b.v(q0, n, c, f), b.v(q1, n, c, f), b.v(tip, n, c.clone().multiplyScalar(1.15), f + .12));
    }
  }
}

/** Tán xù: khối cầu nhiễu, pháp tuyến hướng ra từ tâm tán (nhìn mềm như bông), dưới tối trên sáng. */
function blob(b, cen, r, det, cTop, cBot, canopyC, f, R, sy = 1) {
  const ico = new THREE.IcosahedronGeometry(1, det), pos = ico.attributes.position, idx = [];
  const map = new Map();
  for (let k = 0; k < pos.count; k++) {
    const key = `${pos.getX(k).toFixed(3)},${pos.getY(k).toFixed(3)},${pos.getZ(k).toFixed(3)}`;
    if (!map.has(key)) {
      _v.fromBufferAttribute(pos, k); const j = 1 + (R() - .5) * .28;
      const p = cen.clone().addScaledVector(_v, r * j); p.y -= Math.max(0, -_v.y) * r * .35; // đáy tán hơi bẹt
      p.y = cen.y + (p.y - cen.y) * sy;
      const n = p.clone().sub(canopyC).normalize().lerp(_v, .35).normalize();
      const lt = THREE.MathUtils.clamp(.55 + .5 * n.y + .15 * (R() - .5), .35, 1.1);
      const sn = SNOW && n.y + (R() - .5) * .35 > .5, L0 = b.L; if (sn) b.L = 0;
      map.set(key, b.v(p, n, sn ? col(0xeef4ff, .82 + .18 * n.y) : cBot.clone().lerp(cTop, lt).multiplyScalar(.75 + .35 * lt), f));
      b.L = L0;
    }
    idx.push(map.get(key));
  }
  for (let k = 0; k < idx.length; k += 3) b.t(idx[k], idx[k + 1], idx[k + 2]);
  ico.dispose();
}

/** Bóng nướng sẵn cho đá: chỗ lõm (nz < 1) và phần sát đất tối lại, pha chút xanh tím. nz: độ phồng của đỉnh, y: độ cao đỉnh. */
function rockAO(c, nz, y) {
  const a = (.62 + .38 * THREE.MathUtils.smoothstep(nz, .84, 1.06)) * (.56 + .44 * THREE.MathUtils.smoothstep(y, -.28, .32));
  c.multiplyScalar(a); c.b *= 1 + (1 - a) * .22;
  return c;
}

/* ---------- các loài cây ---------- */
const MK = {
  bamboo(R, hi) {
    const b = new B(), n = hi ? 6 : 3, sides = hi ? 5 : 3, segs = hi ? 5 : 3;
    for (let i = 0; i < n; i++) {
      const a = i / n * 6.28 + R() * .6, d = .25 + R() * .55, h = 6 + R() * 3, lean = .06 + R() * .1;
      const base = new THREE.Vector3(Math.cos(a) * d, 0, Math.sin(a) * d), dir = new THREE.Vector3(Math.cos(a) * lean, 1, Math.sin(a) * lean).normalize();
      const pts = []; for (let k = 0; k <= segs; k++) { const t = k / segs, p = base.clone().addScaledVector(dir, h * t); p.x += Math.cos(a) * t * t * h * .12; p.z += Math.sin(a) * t * t * h * .12; pts.push({ p, r: .1 * (1 - .4 * t) }); }
      const cA = col(i % 2 ? 0x76ad3a : 0x8cbf45);
      tube(b, pts, sides, t => cA.clone().multiplyScalar(.68 + .42 * t), t => t * t * .8);
      const sp = hi ? 3 : 2;
      for (let s = 0; s < sp; s++) {
        const t = .5 + .5 * (s + 1) / sp, p = pts[Math.round(t * segs)].p, nl = hi ? 4 : 3;
        for (let l = 0; l < nl; l++) blade(b, p, a + (l - nl / 2) * .55 + R() * .3, .9 + R() * .4, .09, 1, .25, .9, col(0x4f9e38), col(0x86c94e), .7 * t, 1, R);
      }
    }
    return b.geo();
  },
  banana(R, hi) {
    const b = new B(), sh = 1.8 + R() * .6, pts = [];
    for (let k = 0; k <= (hi ? 3 : 1); k++) { const t = k / (hi ? 3 : 1); pts.push({ p: new THREE.Vector3(0, sh * t, 0), r: .28 * (1 - .35 * t) }); }
    tube(b, pts, hi ? 7 : 4, t => col(0x4e6e2a).lerp(col(0x7fa846), t), t => t * .3);
    const nl = hi ? 8 : 5;
    for (let i = 0; i < nl; i++) {
      const y = i / nl * 6.28 + R() * .4, L = 2.2 + R() * .9;
      blade(b, new THREE.Vector3(0, sh * (.92 + R() * .1), 0), y, L, .45 + R() * .1, hi ? 6 : 3, .9 + R() * .5, 1.4 + R() * .5, col(0x3f8f34), col(0x79c64e), .35, 1, R, hi ? .35 : 0, .3);
    }
    if (hi && R() < .7) { // buồng chuối và bắp chuối tím: điểm màu
      blob(b, new THREE.Vector3(.35, sh * .78, .1), .3, 0, col(0xb9d65a), col(0x7d9a35), new THREE.Vector3(.35, sh * .78, .1), .3, R);
      blob(b, new THREE.Vector3(.42, sh * .5, .12), .14, 0, col(0x9a3a6a), col(0x5e1f44), new THREE.Vector3(.42, sh * .5, .12), .3, R);
    }
    return b.geo();
  },
  areca(R, hi) {
    const b = new B(), h = 7 + R() * 2.2, segs = hi ? 9 : 3, bend = (R() - .5) * 1.4, pts = [];
    for (let k = 0; k <= segs; k++) { const t = k / segs; pts.push({ p: new THREE.Vector3(bend * t * t, h * t, bend * .4 * t * t), r: .16 * (1 - .3 * t) }); }
    const ring = col(0x6f6656), bark = col(0x9d927c), shaft = col(0x7fae4a);
    tube(b, pts, hi ? 6 : 4, (t, an) => (t > .86 ? shaft : (hi && (t * 30 % 1) < .18 ? ring : bark.clone().multiplyScalar(.75 + .3 * t))), t => t * t * .35);
    const top = pts[segs].p, nf = hi ? 9 : 6;
    for (let i = 0; i < nf; i++) pinnate(b, top, i / nf * 6.28 + R() * .3, 2.6 + R() * .6, hi ? 5 : 2, hi ? 10 : 4, .75, .55, 1.25, col(0x3a8c38), col(0x6cbb4a), .4, 1);
    return b.geo();
  },
  banyan(R, hi) {
    const b = new B(), th = 3.2, pts = [];
    for (let k = 0; k <= (hi ? 5 : 2); k++) { const t = k / (hi ? 5 : 2); pts.push({ p: new THREE.Vector3(0, th * t, 0), r: .75 * (1 - .35 * t) + .45 * (1 - t) ** 4 }); }
    tube(b, pts, hi ? 10 : 6, (t, an) => col(0x6a5240).lerp(col(0x8f775a), t).multiplyScalar(.85 + .15 * Math.sin(an * 5)), () => 0);
    if (hi) for (let i = 0; i < 7; i++) { // rễ phụ thõng xuống từ cành
      const a = i * .9 + R() * .4, r = 1.6 + R() * 1.2, top = new THREE.Vector3(Math.cos(a) * r, th + .6 + R() * .6, Math.sin(a) * r);
      tube(b, [{ p: top, r: .05 }, { p: top.clone().setY(top.y * .5), r: .06 }, { p: top.clone().setY(-.1), r: .09 }], 3, () => col(0x8a7258), t => (1 - t) * 0);
    }
    const cc = new THREE.Vector3(0, th + 1.8, 0), nb = hi ? 6 : 4, tones = [0x2f7d3a, 0x3f9645, 0x4aa34c];
    for (let i = 0; i < nb; i++) {
      const a = i / nb * 6.28 + R() * .5, d = i === 0 ? 0 : 1.6 + R() * .9, cen = new THREE.Vector3(Math.cos(a) * d, th + 1.3 + R() * 1.2 + (i === 0 ? .8 : 0), Math.sin(a) * d);
      blob(b, cen, (1.5 + R() * .6) * (hi ? 1 : 1.12), hi ? 1 : 0, col(tones[i % 3], 1.15), col(0x1f4f2a), cc, .25, R);
    }
    return b.geo();
  },
  fern(R, hi) {
    const b = new B(), nf = hi ? 7 : 5;
    for (let i = 0; i < nf; i++) pinnate(b, new THREE.Vector3(0, .05, 0), i / nf * 6.28 + R() * .4, 1.3 + R() * .5, 2, hi ? 6 : 3, .32, .9, 1.25, col(0x2f7d33), col(0x6fbf4f), .2, .9);
    return b.geo();
  },
  tuft(R, hi) { // cây lá to sát đất (môn, ráy): vài cuống, mỗi cuống một lá rộng
    const b = new B(), n = hi ? 4 : 3;
    for (let i = 0; i < n; i++) {
      const a = i / n * 6.28 + R() * .5, h = .45 + R() * .35, top = new THREE.Vector3(Math.cos(a) * .2, h, Math.sin(a) * .2);
      blade(b, new THREE.Vector3(0, 0, 0), a, h * 1.1, .03, 1, .9, 0, col(0x5f8f3a), col(0x5f8f3a), 0, .4, R, 0, 0);
      blade(b, top, a, .75 + R() * .3, .3, hi ? 3 : 2, .15, .8, col(0x3e8a36), col(0x77c34f), .5, 1, R, 0, .4);
    }
    return b.geo();
  },
  rock(R, hi) {
    const b = new B(), ico = new THREE.IcosahedronGeometry(1, hi ? 2 : 1), pos = ico.attributes.position, map = new Map(), idx = [];
    const ph = [R() * 9, R() * 9, R() * 9];
    for (let k = 0; k < pos.count; k++) {
      const key = `${pos.getX(k).toFixed(3)},${pos.getY(k).toFixed(3)},${pos.getZ(k).toFixed(3)}`;
      if (!map.has(key)) {
        _v.fromBufferAttribute(pos, k);
        const nz = 1 + .18 * Math.sin(_v.x * 3 + ph[0]) * Math.sin(_v.z * 2.6 + ph[1]) + .1 * Math.sin(_v.y * 5 + ph[2]);
        const p = _v.clone().multiplyScalar(nz); p.y = p.y < 0 ? p.y * .3 : p.y * .75;
        const moss = THREE.MathUtils.smoothstep(_v.y, .25, .7), c = col(0x8a877e).lerp(col(0x5c8a3a), moss * .85).multiplyScalar(.7 + .3 * (_v.y * .5 + .5));
        map.set(key, b.v(p, _v.clone(), rockAO(c, nz, p.y), 0));
      }
      idx.push(map.get(key));
    }
    for (let k = 0; k < idx.length; k += 3) b.t(idx[k], idx[k + 1], idx[k + 2]);
    ico.dispose();
    const g = b.geo(); g.computeVertexNormals(); // không chỉ số -> mặt cắt góc cạnh như đá thật
    return g;
  },  /* ---- các loài cho mọi chương khác: lá màu trung tính, nhuộm theo màu tán của từng cây v1 (lm = 1) ---- */
  round(R, hi, v, o = {}) { // cây lá tròn: thân cong, 1–2 cành, tán nhiều khối xù
    const b = new B(), h = (o.h || 2.9) * (.9 + R() * .2), tr = o.tr || .3, cr = o.cr || 1.6, bend = (R() - .5) * .5;
    b.L = 0;
    const pts = []; for (let k = 0; k <= (hi ? 4 : 2); k++) { const t = k / (hi ? 4 : 2); pts.push({ p: new THREE.Vector3(bend * t * t, h * t, bend * .5 * t * t), r: tr * (1 - .45 * t) + tr * .5 * (1 - t) ** 5 }); }
    const bark = col(o.bark || 0x6b4a30);
    tube(b, pts, hi ? 7 : 4, (t, an) => bark.clone().multiplyScalar(.7 + .3 * t + .08 * Math.sin(an * 4 + t * 9)), t => t * t * .1);
    const top = pts[pts.length - 1].p, cc = top.clone().add(new THREE.Vector3(0, cr * .7, 0));
    if (hi) for (let i = 0; i < 2; i++) { const a = R() * 6.28, e = top.clone().add(new THREE.Vector3(Math.cos(a) * cr * .7, cr * .5, Math.sin(a) * cr * .7)); tube(b, [{ p: top.clone().addScaledVector(new THREE.Vector3(0, -1, 0), h * .2), r: tr * .45 }, { p: e, r: tr * .18 }], 4, () => bark.clone().multiplyScalar(.8), () => .1); }
    b.L = 1;
    const nb = hi ? (o.n || 6) : 3, tones = [1, .9, 1.08];
    for (let i = 0; i < nb; i++) {
      const a = i / nb * 6.28 + R() * .6, d = i === 0 ? 0 : cr * (.55 + R() * .3), y = i === 0 ? cr * .85 : cr * (.2 + R() * .55);
      blob(b, cc.clone().add(new THREE.Vector3(Math.cos(a) * d, y - cr * .4, Math.sin(a) * d)), cr * (i === 0 ? .95 : .7 + R() * .2) * (hi ? 1 : 1.2), hi ? 1 : 0, col(0xfff1d2, tones[i % 3]), col(0x37424e), cc, .25, R, o.sy || 1);
    }
    if (o.fruit != null) { // quả: màu nướng sẵn, không nhuộm
      const fc = col(Array.isArray(o.fruit) ? o.fruit[v % o.fruit.length] : o.fruit); b.L = 0;
      for (let i = 0; i < (hi ? 9 : 4); i++) { const a = R() * 6.28, y = cc.y - cr * .3 + R() * cr * .9, d = cr * (1.05 + R() * .2); const c = new THREE.Vector3(Math.cos(a) * d, y, Math.sin(a) * d); blob(b, c, .17 * (o.fs || 1), 0, fc.clone().multiplyScalar(1.15), fc.clone().multiplyScalar(.6), c, .25, R, 1.2); }
      b.L = 1;
    }
    return b.geo();
  },
  birch(R, hi) { // bạch dương: thân trắng có vằn đen, tán nhỏ cao
    const b = new B(), h = 4.6 + R() * .8, pts = [];
    for (let k = 0; k <= (hi ? 4 : 2); k++) { const t = k / (hi ? 4 : 2); pts.push({ p: new THREE.Vector3((R() - .5) * .15 * t, h * t, (R() - .5) * .15 * t), r: .17 * (1 - .4 * t) }); }
    b.L = 0;
    const wh = col(0xf0ece2), dk = col(0x2b2b2b);
    tube(b, pts, hi ? 6 : 4, (t, an) => ((Math.sin(t * 40 + an * 2) > .82) && hi ? dk : wh.clone().multiplyScalar(.8 + .2 * t)), t => t * t * .2);
    b.L = 1;
    const cc = new THREE.Vector3(0, h + .3, 0), nb = hi ? 4 : 2;
    for (let i = 0; i < nb; i++) { const a = i * 1.9 + R(), d = i ? .55 : 0; blob(b, new THREE.Vector3(Math.cos(a) * d, h - .3 + i * .55 + R() * .3, Math.sin(a) * d), (hi ? 1 : 1.25) * (1 - i * .08), hi ? 1 : 0, col(0xfff1d2), col(0x3a4650), cc, .3, R, 1.25); }
    return b.geo();
  },
  conifer(R, hi, v, o = {}) { // cây lá kim: các tầng "váy" lá có răng cưa rủ xuống, trên sáng dưới tối
    const b = new B(), th = o.th || 1.5, nt = hi ? (o.t || 4) : Math.max(2, (o.t || 4) - 1), r0 = o.r || 1.9, H = o.H || 4.6, sp = hi ? 11 : 6;
    b.L = 0;
    tube(b, [{ p: new THREE.Vector3(0, 0, 0), r: o.tr || .22 }, { p: new THREE.Vector3(0, th + H * .6, 0), r: (o.tr || .22) * .4 }], hi ? 6 : 4, t => col(o.bark || 0x5a3b24).multiplyScalar(.75 + .3 * t), () => 0);
    b.L = 1;
    const lt = col(0xfff1d2), dk = col(0x34404a);
    for (let k = 0; k < nt; k++) {
      const u = k / Math.max(1, nt - 1), r = r0 * (1 - .62 * u) * (hi ? 1 : 1.08), y0 = th + H * .78 * (k / nt), h = (H / nt) * 1.75 * (1 - .25 * u), tw = R() * 6.28;
      const apex = new THREE.Vector3(0, y0 + h, 0), f0 = .05 + .25 * u, cTop = lt.clone().multiplyScalar(.78 + .3 * u);
      const rim = [];
      for (let i = 0; i < sp * 2; i++) {
        const a = tw + i / (sp * 2) * 6.28, out = i % 2 === 0, rr = r * (out ? 1 + (R() - .5) * .18 : .7), dy = out ? -h * .22 : h * .12;
        rim.push({ p: new THREE.Vector3(Math.cos(a) * rr, y0 + dy, Math.sin(a) * rr), a, out });
      }
      const ia = b.p.length / 3; // đỉnh tầng
      const L0 = b.L, snA = SNOW; if (snA) b.L = 0;
      b.v(apex, new THREE.Vector3(0, 1, 0), snA ? col(0xeef4ff) : cTop, f0 * .5);
      b.L = L0;
      const top = rim.map(q => { const n = new THREE.Vector3(Math.cos(q.a) * .7, .72, Math.sin(q.a) * .7).normalize(); const sn = SNOW && !q.out; if (sn) b.L = 0; const id = b.v(q.p, n, sn ? col(0xe4ecf6) : (q.out ? dk.clone().lerp(cTop, .45) : cTop.clone().multiplyScalar(.82)), f0 + (q.out ? .12 : 0)); b.L = L0; return id; });
      for (let i = 0; i < top.length; i++) b.t(ia, top[(i + 1) % top.length], top[i]);
      const bc = b.v(new THREE.Vector3(0, y0 + h * .18, 0), new THREE.Vector3(0, -1, 0), dk.clone().multiplyScalar(.55), f0 * .5);
      const bot = rim.map(q => b.v(q.p, new THREE.Vector3(Math.cos(q.a) * .4, -.9, Math.sin(q.a) * .4).normalize(), dk.clone().multiplyScalar(.7), f0 + (q.out ? .12 : 0)));
      for (let i = 0; i < bot.length; i++) b.t(bc, bot[i], bot[(i + 1) % bot.length]);
    }
    return b.geo();
  },
  cypress(R, hi) { // bách: cột lá thuôn
    const b = new B(); b.L = 0;
    tube(b, [{ p: new THREE.Vector3(0, 0, 0), r: .16 }, { p: new THREE.Vector3(0, 1.4, 0), r: .12 }], 4, () => col(0x5a4430), () => 0);
    b.L = 1;
    const n = hi ? 5 : 3, cc = new THREE.Vector3(0, 4.2, 0);
    for (let i = 0; i < n; i++) { const t = i / (n - 1); blob(b, new THREE.Vector3((R() - .5) * .15, 1.6 + t * 5, (R() - .5) * .15), (.95 - .55 * t) * (hi ? 1 : 1.15), hi ? 1 : 0, col(0xfff1d2), col(0x34404a), cc, .1 + .25 * t, R, 1.35); }
    return b.geo();
  },
  shroom(R, hi) { // nấm khổng lồ: mũ nhuộm theo màu (đỏ/xanh), chấm trắng và chân nướng sẵn
    const b = new B(), h = 1.95, cr = 1.55, rows = hi ? 6 : 3, segs = hi ? 16 : 8;
    b.L = 0;
    tube(b, [{ p: new THREE.Vector3(0, 0, 0), r: .44 }, { p: new THREE.Vector3(.05, h * .5, 0), r: .32 }, { p: new THREE.Vector3(0, h, 0), r: .3 }], hi ? 10 : 6, t => col(0xf4ecdc).multiplyScalar(.75 + .25 * t), t => t * .05);
    const gill = b.v(new THREE.Vector3(0, h + .05, 0), new THREE.Vector3(0, -1, 0), col(0xc8b89a), .05), ring = [];
    for (let s = 0; s < segs; s++) { const a = s / segs * 6.28; ring.push(b.v(new THREE.Vector3(Math.cos(a) * cr, h + .02, Math.sin(a) * cr), new THREE.Vector3(0, -1, 0), col(0xe8dcc4), .08)); }
    for (let s = 0; s < segs; s++) b.t(gill, ring[s], ring[(s + 1) % segs]);
    b.L = 1;
    const grid = [];
    for (let k = 0; k <= rows; k++) {
      const ph = k / rows * Math.PI / 2, rr = cr * Math.cos(ph) * (1 + .06 * Math.sin(ph * 3)), y = h + Math.sin(ph) * cr * .72, row = [];
      for (let s = 0; s <= segs; s++) { const a = s / segs * 6.28, n = new THREE.Vector3(Math.cos(a) * Math.cos(ph), Math.sin(ph) * 1.3, Math.sin(a) * Math.cos(ph)).normalize(); row.push(b.v(new THREE.Vector3(Math.cos(a) * rr, y, Math.sin(a) * rr), n, col(0xfff1d2).multiplyScalar(.62 + .45 * Math.sin(ph)), .08)); }
      grid.push(row);
    }
    for (let k = 0; k < rows; k++) for (let s = 0; s < segs; s++) b.q(grid[k][s], grid[k][s + 1], grid[k + 1][s + 1], grid[k + 1][s]);
    b.L = 0;
    for (let i = 0; i < (hi ? 9 : 5); i++) { const a = i * 2.4 + R() * .4, ph = .35 + (i % 3) * .3, c = new THREE.Vector3(Math.cos(a) * cr * Math.cos(ph) * .98, h + Math.sin(ph) * cr * .72 + .03, Math.sin(a) * cr * Math.cos(ph) * .98); blob(b, c, .16 + R() * .06, 0, col(0xffffff), col(0xe0e0e0), c.clone().sub(new THREE.Vector3(0, .3, 0)), .08, R, .45); }
    return b.geo();
  },
  palm(R, hi) { // dừa: thân cong có ngấn, lá kép dài rủ
    const b = new B(), segs = hi ? 8 : 4, h = 4.7, lean = .9 + R() * .5, pts = [];
    for (let k = 0; k <= segs; k++) { const t = k / segs; pts.push({ p: new THREE.Vector3(lean * t * t, h * t, lean * .2 * t * t), r: .2 * (1 - .2 * t) }); }
    b.L = 0;
    const bark = col(0x8a6a45);
    tube(b, pts, hi ? 6 : 4, t => (hi && (t * 14 % 1) < .22 ? bark.clone().multiplyScalar(.62) : bark.clone().multiplyScalar(.85 + .2 * t)), t => t * t * .4);
    const top = pts[segs].p;
    for (let i = 0; i < (hi ? 3 : 2); i++) { const c = top.clone().add(new THREE.Vector3(Math.cos(i * 2.1) * .2, -.22, Math.sin(i * 2.1) * .2)); blob(b, c, .16, 0, col(0x8a6a2a), col(0x4a3416), c, .4, R); }
    b.L = 1;
    const nf = hi ? 9 : 6;
    for (let i = 0; i < nf; i++) pinnate(b, top, i / nf * 6.28 + R() * .3, 2.7 + R() * .6, hi ? 5 : 2, hi ? 11 : 5, .5, .5, 1.25, col(0xd8dcc0), col(0xfff1d2), .45, 1);
    return b.geo();
  },
  acacia(R, hi) { // keo châu Phi: thân xiên tách cành, tán dẹt rộng
    const b = new B(), h = 3.6 + R() * .8, lx = (R() - .5) * .8;
    b.L = 0;
    const bark = col(0x6b5238), top = new THREE.Vector3(lx, h * .72, 0);
    tube(b, [{ p: new THREE.Vector3(0, 0, 0), r: .22 }, { p: new THREE.Vector3(lx * .5, h * .4, 0), r: .17 }, { p: top, r: .14 }], hi ? 6 : 4, t => bark.clone().multiplyScalar(.75 + .25 * t), t => t * .1);
    const ends = [];
    for (let i = 0; i < (hi ? 3 : 2); i++) { const a = i * 2.1 + R() * .5, e = new THREE.Vector3(lx + Math.cos(a) * 1.4, h + .2, Math.sin(a) * 1.4); ends.push(e); tube(b, [{ p: top, r: .12 }, { p: e, r: .05 }], hi ? 5 : 3, () => bark, t => .1 + t * .2); }
    b.L = 1;
    const cc = new THREE.Vector3(lx, h, 0);
    blob(b, new THREE.Vector3(lx, h + .6, 0), 2.7, hi ? 1 : 0, col(0xfff1d2), col(0x3a4650), cc, .3, R, .32);
    if (hi) ends.forEach(e => blob(b, e.clone().add(new THREE.Vector3(0, .5, 0)), 1.5, 1, col(0xfff1d2, 1.06), col(0x3a4650), cc, .3, R, .4));
    return b.geo();
  },
  baobab(R, hi) { // bao báp: thân hình chai to, cành ngắn chĩa lên, chỏm lá nhỏ
    const b = new B(), h = 4.8, pts = [];
    for (let k = 0; k <= (hi ? 5 : 2); k++) { const t = k / (hi ? 5 : 2); pts.push({ p: new THREE.Vector3(0, h * t, 0), r: 1.25 - .2 * t + .35 * Math.sin(Math.PI * t) * .4 - .5 * t ** 4 }); }
    b.L = 0;
    tube(b, pts, hi ? 12 : 7, (t, an) => col(0x9c8268).multiplyScalar(.75 + .2 * t + .1 * Math.sin(an * 9)), () => 0);
    const nb = hi ? 6 : 4, cc = new THREE.Vector3(0, h + 1, 0);
    const tips = [];
    for (let i = 0; i < nb; i++) { const a = i / nb * 6.28 + R() * .4, e = new THREE.Vector3(Math.cos(a) * 1.5, h + 1.1 + R() * .5, Math.sin(a) * 1.5); tips.push(e); tube(b, [{ p: new THREE.Vector3(Math.cos(a) * .4, h - .1, Math.sin(a) * .4), r: .2 }, { p: e, r: .06 }], hi ? 5 : 3, () => col(0x8a7058), t => t * .2); }
    b.L = 1;
    tips.forEach(e => blob(b, e.clone().add(new THREE.Vector3(0, .25, 0)), .65, hi ? 1 : 0, col(0xfff1d2), col(0x3a4650), cc, .3, R, .65));
    return b.geo();
  },
  grass(R, hi) { // bụi cỏ: lá dải mảnh, nhuộm theo màu cỏ của chương
    const b = new B(), n = hi ? 9 : 5;
    for (let i = 0; i < n; i++) { const a = i / n * 6.28 + R() * .5; blade(b, new THREE.Vector3(Math.cos(a) * .08, 0, Math.sin(a) * .08), a, .85 + R() * .5, .07, hi ? 3 : 1, 1.3 + R() * .5, .6 + R() * .4, col(0x8c8c80), col(0xfff3d2), 0, .9, R, 0, .2); }
    return b.geo();
  },
  stone(R, hi) { // đá trơn màu theo chương (nhuộm), có tuyết đọng nếu chương tuyết
    const b = new B(), ico = new THREE.IcosahedronGeometry(1, hi ? 2 : 1), pos = ico.attributes.position, map = new Map(), idx = [];
    const ph = [R() * 9, R() * 9, R() * 9];
    for (let k = 0; k < pos.count; k++) {
      const key = `${pos.getX(k).toFixed(3)},${pos.getY(k).toFixed(3)},${pos.getZ(k).toFixed(3)}`;
      if (!map.has(key)) {
        _v.fromBufferAttribute(pos, k);
        const nz = 1 + .2 * Math.sin(_v.x * 3 + ph[0]) * Math.sin(_v.z * 2.6 + ph[1]) + .1 * Math.sin(_v.y * 5 + ph[2]);
        const p = _v.clone().multiplyScalar(nz); p.y = p.y < 0 ? p.y * .3 : p.y * .75;
        const sn = SNOW && _v.y > .45, L0 = b.L; if (sn) b.L = 0;
        map.set(key, b.v(p, _v.clone(), rockAO(sn ? col(0xeef4ff) : col(0xffffff).multiplyScalar(.62 + .45 * (_v.y * .5 + .5) + .06 * Math.sin(_v.x * 7 + ph[2])), nz, p.y), 0));
        b.L = L0;
      }
      idx.push(map.get(key));
    }
    for (let k = 0; k < idx.length; k += 3) b.t(idx[k], idx[k + 1], idx[k + 2]);
    ico.dispose();
    const g = b.geo(); g.computeVertexNormals();
    return g;
  },
  oak(R, hi, v) { return MK.round(R, hi, v, { h: 2.6, tr: .5, cr: 2.1, n: 7 }); },
  maple(R, hi, v) { return MK.round(R, hi, v, { h: 2.7, tr: .32, cr: 1.75, n: 6 }); },
  mango(R, hi, v) { return MK.round(R, hi, v, { h: 2.2, tr: .32, cr: 1.8, n: 6, fruit: 0xf2b233, fs: 1.1, sy: .9 }); },
  fruit(R, hi, v) { return MK.round(R, hi, v, { h: 2.2, tr: .26, cr: 1.45, n: 5, fruit: [0xff8c1a, 0xe23b3b, 0xffd23f] }); },
  birchE(R, hi, v) { return MK.birch(R, hi, v); },
  pine(R, hi, v) { return MK.conifer(R, hi, v, { th: 1.6, t: 4, r: 1.75, H: 4.4 }); },
  spruce(R, hi, v) { return MK.conifer(R, hi, v, { th: .9, t: 5, r: 1.5, H: 4.8, bark: 0x4a3420 }); },
  redwood(R, hi, v) { return MK.conifer(R, hi, v, { th: 6.5, t: 4, r: 1.3, H: 4.2, tr: .5, bark: 0x8a4a2e }); },
};
/** Số dáng khác nhau mỗi loài (mỗi dáng có bản gần và bản xa). */
const NV = { bamboo: 3, banana: 3, areca: 3, banyan: 2, fern: 2, tuft: 2, rock: 3,
  round: 3, oak: 2, maple: 2, mango: 2, fruit: 3, birch: 2, birchE: 2, conifer: 3, pine: 2, spruce: 2, redwood: 2, cypress: 2, shroom: 2, palm: 3, acacia: 2, baobab: 2, grass: 2, stone: 3, mkTree: 3, mkPine: 2, mkRock: 3, mkTwist: 1 };
/** Khoảng cách hiện (m) theo loài [mức Cao, mức Thấp]; cây lớn thì xa tới sương mù. */
const VIS = { bamboo: [130, 80], banana: [95, 60], areca: [130, 80], banyan: [130, 85], fern: [55, 34], tuft: [42, 26], rock: [80, 50],
  round: [130, 85], oak: [130, 85], maple: [130, 85], mango: [120, 80], fruit: [110, 70], birch: [120, 75], birchE: [120, 75], conifer: [140, 90], pine: [140, 90],
  spruce: [140, 90], redwood: [150, 95], cypress: [120, 80], shroom: [110, 70], palm: [120, 80], acacia: [140, 90], baobab: [140, 90], grass: [42, 26], stone: [80, 50], mkTree: [130, 85], mkPine: [140, 90], mkRock: [80, 50], mkTwist: [130, 85] };
/** Loài có lá nhuộm theo màu riêng từng cây (màu tán của cây v1 hoặc màu chương truyền vào). */
const TINT = { round: 1, oak: 1, maple: 1, mango: 1, fruit: 1, birch: 1, birchE: 1, conifer: 1, pine: 1, spruce: 1, redwood: 1, cypress: 1, shroom: 1, palm: 1, acacia: 1, baobab: 1, grass: 1, stone: 1 };
/** Hiệu ứng theo chương: tia nắng xiên, bụi sáng bay (phấn hoa, đom đóm, tàn lửa, bụi cát, lấp lánh), bóng lá trên đất. */
const FXP = { def: { shafts: 1, motes: 'pollen', dapple: 1 }, 2: { motes: 'pollen', few: 1 }, 6: {}, 8: { motes: 'sparkle' }, 9: { motes: 'sparkle', few: 1 }, 10: { motes: 'ember' },
  17: { shafts: 1, motes: 'firefly', dapple: 1 }, 18: { motes: 'dust' }, 19: { motes: 'firefly' }, 20: {} };

/* ---------- vật liệu: gió, lá sáng hai mặt, nắng xuyên lá ---------- */
export const MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .82, metalness: 0, side: THREE.DoubleSide });
MAT.onBeforeCompile = sh => {
  sh.uniforms.uJT = uT;
  sh.vertexShader = sh.vertexShader
    .replace('#include <common>', '#include <common>\nattribute float flex;\nattribute float lm;\nvarying float vFlex;\nuniform float uJT;')
    .replace('#include <color_vertex>', `vColor = vec3(1.);
  #ifdef USE_COLOR
    vColor *= color;
  #endif
  #ifdef USE_BATCHING_COLOR
    vColor *= mix(vec3(1.), getBatchingColor(getIndirectIndex(gl_DrawID)), lm); // màu riêng từng cây chỉ nhuộm phần lá
  #endif`)
    .replace('#include <begin_vertex>', `#include <begin_vertex>
  {
    mat4 jm = modelMatrix;
  #ifdef USE_BATCHING
    jm = jm * batchingMatrix;
  #endif
  #ifdef USE_INSTANCING
    jm = jm * instanceMatrix;
  #endif
    vec3 ip = jm[3].xyz;
    float ph = dot(ip.xz, vec2(.131, .217));
    float gust = .55 + .45 * sin(uJT * .37 + ip.x * .021 + ip.z * .013);
    float sway = (sin(uJT * 1.3 + ph) * .7 + sin(uJT * 2.9 + ph * 1.7) * .3) * gust;
    vec3 wd = normalize(vec3(1., 0., .45));
    vec3 lw = normalize(transpose(mat3(jm)) * wd); // xoay ngược (tỉ lệ đều) để gió cùng một hướng cho mọi cây
    transformed += lw * flex * sway * .32;
    transformed.y += flex * flex * sin(uJT * 5.5 + dot(position, vec3(3.1, 1.7, 2.3)) + ph) * .045 * gust;
    vFlex = flex;
  }`);
  sh.fragmentShader = sh.fragmentShader
    .replace('#include <common>', '#include <common>\nvarying float vFlex;')
    .replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;', ''))
    .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
  #if NUM_DIR_LIGHTS > 0
  {
    float leaf = smoothstep(.05, .3, vFlex);
    float back = pow(max(dot(-normalize(vViewPosition), directionalLights[0].direction), 0.), 4.);
    totalEmissiveRadiance += diffuseColor.rgb * vec3(1., 1.08, .55) * directionalLights[0].color * (back * .55 + .06) * leaf;
  }
  #endif`);
};
MAT.customProgramCacheKey = () => 'jungle-v2';

/* ---------- cây và đá Quaternius Stylized Nature MegaKit (CC0), đã nướng sẵn ----------
   dino/3d/assets/megakit/megakit.json: mỗi mô hình gốc 1.6-4k tam giác đã giảm còn ~1.8k (bản gần) và ~0.5-0.7k (bản xa),
   màu lấy từ texture gốc rồi nướng thành màu đỉnh (không cần texture), đá giữ nguyên. Chỉ dùng ở chương bật cờ gob
   (enable(..., {mega: true})): loài v1 round/fruit/oak/maple/mango/birch -> mkTree, conifer/pine/spruce -> mkPine, stone -> mkRock. */
let MEGA = false, MD = null;
const MEGA_SRC = { mkTree: ['CommonTree_3', 'CommonTree_4', 'CommonTree_5'], mkPine: ['Pine_4', 'Pine_5'], mkRock: ['Rock_Medium_1', 'Rock_Medium_2', 'Rock_Medium_3'], mkTwist: ['TwistedTree_2'], mkBush: ['Bush_Common'] };
const REMAP = { round: 'mkTree', oak: 'mkTree', maple: 'mkTree', mango: 'mkTree', fruit: 'mkTree', birch: 'mkTree', birchE: 'mkTree', conifer: 'mkPine', pine: 'mkPine', spruce: 'mkPine', stone: 'mkRock', acacia: 'mkTree', palm: 'mkTwist', baobab: 'mkTwist' };
/** Tải megakit.json (gọi trước khi dựng đảo; lỗi mạng thì trả false và cây v1 giữ nguyên). */
export async function loadMega() {
  if (MD) return true;
  try { MD = await (await fetch(new URL('../../assets/megakit/megakit.json', import.meta.url))).json(); return true; }
  catch (e) { console.warn('megakit: không tải được, dùng cây v1', e); return false; }
}
const b64 = (str, T) => { const bin = atob(str), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return new T(u.buffer); };
function baked(kind, hi, v) {
  const src = MD[MEGA_SRC[kind][v % MEGA_SRC[kind].length]], d = hi ? src.hi : src.lo;
  const q = b64(d.p, Int16Array), c = b64(d.c, Uint8Array), ix = b64(d.i, Uint16Array), n = q.length / 3;
  const pos = new Float32Array(n * 3), colr = new Float32Array(n * 3), flex = new Float32Array(n), lm = new Float32Array(n);
  let H = 1; for (let i = 0; i < n; i++) H = Math.max(H, q[i * 3 + 1] / 2000);
  const k = new THREE.Color(), tree = kind !== 'mkRock';
  for (let i = 0; i < n; i++) {
    for (let a = 0; a < 3; a++) pos[i * 3 + a] = q[i * 3 + a] / 2000 * (tree ? 1 : 0.55);   // đá MegaKit to hơn đá cũ: thu về cỡ đá cũ (cao ~0.8)
    k.setRGB(c[i * 3] / 255, c[i * 3 + 1] / 255, c[i * 3 + 2] / 255, THREE.SRGBColorSpace);
    const leaf = !tree || k.g > k.r * 0.95, lift = !tree ? 1.75 : leaf ? (kind === 'mkTwist' ? 1.1 : 1.7) : 1.2;   // màu nướng từ texture tối hơn tông sáng của game
    if (!tree) { const m = (k.r + k.g + k.b) / 3; k.r = m + (k.r - m) * 0.5; k.g = m + (k.g - m) * 0.5; k.b = m + (k.b - m) * 0.5; }   // đá: bớt tương phản
    colr[i * 3] = k.r * lift; colr[i * 3 + 1] = k.g * lift; colr[i * 3 + 2] = k.b * lift;           // thân gỗ (nâu) giữ màu, lá nhận màu riêng từng cây
    lm[i] = leaf ? 1 : 0;
    flex[i] = tree && leaf ? Math.min(1, Math.max(0, (pos[i * 3 + 1] / H - .3) / .7)) * .5 : 0;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(colr, 3));
  g.setAttribute('flex', new THREE.BufferAttribute(flex, 1));
  g.setAttribute('lm', new THREE.BufferAttribute(lm, 1));
  g.setIndex(new THREE.BufferAttribute(ix, 1));
  const ng = g.toNonIndexed(); g.dispose();
  ng.computeVertexNormals();                            // mặt phẳng làm gốc
  // Pháp tuyến: lá/bụi bóng theo khối cầu quanh tâm tán (tròn, mềm như cây hoạt hình, không "giấy vụn"), thông theo hình nón,
  // đá giữ mặt phẳng nhưng lật về phía ngoài nếu mặt bị ngược (nguồn gây mảng sáng như thủng mặt).
  {
    const P = ng.attributes.position, N = ng.attributes.normal, LM = ng.attributes.lm, cnt = P.count;
    let cx = 0, cy = 0, cz = 0, c = 0;
    for (let i = 0; i < cnt; i++) if (!tree || LM.getX(i) > 0) { cx += P.getX(i); cy += P.getY(i); cz += P.getZ(i); c++; }
    cx /= c; cy /= c; cz /= c;
    const v = new THREE.Vector3(), f = new THREE.Vector3(), r = new THREE.Vector3();
    for (let i = 0; i < cnt; i++) {
      f.fromBufferAttribute(N, i); r.set(P.getX(i) - cx, P.getY(i) - cy, P.getZ(i) - cz);
      if (kind === 'mkRock') { if (f.dot(r) < 0) f.negate(); N.setXYZ(i, f.x, f.y, f.z); continue; }
      if (LM.getX(i) <= 0) { if (f.y < -0.2) { /* thân: giữ */ } N.setXYZ(i, f.x, f.y, f.z); continue; }
      if (kind === 'mkPine') v.set(r.x, 0.45 * Math.hypot(r.x, r.z), r.z); else v.copy(r);
      v.normalize().multiplyScalar(0.8).addScaledVector(f.dot(v) < 0 ? f.negate() : f, 0.2).normalize();
      N.setXYZ(i, v.x, v.y, v.z);
    }
    N.needsUpdate = true;
  }
  ng.computeBoundingSphere(); ng.computeBoundingBox();
  return ng;
}
let _bushMat = null;
/** Bụi MegaKit (Bush_Common) cho bụi quả của game: Mesh dùng vật liệu màu đỉnh riêng (game gộp tĩnh theo vật liệu). */
export function bushMesh(hi) {
  if (!MEGA) return null;
  _bushMat = _bushMat || new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .85, metalness: 0, side: THREE.DoubleSide });
  const m = new THREE.Mesh(baked('mkBush', !!hi, 0), _bushMat);
  m.castShadow = true; m.userData.shared = false;
  return m;
}
for (const kd of Object.keys(MEGA_SRC)) MK[kd] = (R, hi, v) => baked(kd, hi, v);

/* ---------- ghi cây lúc dựng đảo, dựng một BatchedMesh sau ---------- */
let LO = false, IDS = {}, CAP = 0, REC = [], on = false, SC = null, CAMS = null, FOC = null, REACH = null, DIM = {}, BM = null, HI = true, ST = null, acc = 0, CHN = 3, SNOW = false;
const hash = (x, z) => { const h = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453; return h - Math.floor(h); };

/** Loài cây v1 được thay (tên loài của game.js: FLORA chương 3/4/5/7 và dáng cây mặc định). */
export const KINDS = { bamboo: 1, banana: 1, areca: 1, banyan: 1, oak: 1, birchE: 1, cypress: 1, shroom: 1, acacia: 1, baobab: 1, mango: 1, maple: 1, pine: 1, spruce: 1, redwood: 1,
  round: 1, birch: 1, conifer: 1, fruit: 1, palm: 1 };

/** Bật cảnh cây cỏ tự vẽ. o: {ch: số chương (chọn hiệu ứng), snow: tuyết đọng trên lá và đá}. */
export function enable(v, o = {}) {
  on = !!v; MEGA = !!(o.mega && MD); REC = []; CHN = o.ch || 3; SNOW = !!o.snow; LO = o.hi === false;
  /* đảo mới (kể cả đổi chương tại chỗ, không tải lại trang): bỏ rừng của đảo trước, không thêm cây vào nó nữa */
  BM = null; IDS = {}; CAP = 0; ST = null; SC = null; FOC = null; DIM = {}; acc = 0; SH = null;
  return on;
}
export const isOn = () => on;
export const megaOn = () => MEGA;
/** Hiệu ứng của chương đang chơi: {shafts, motes, dapple, few}. Mức Thấp bỏ tia nắng và bóng lá lốm đốm (tốn sức vẽ trên máy yếu). */
export const fx = () => { const f = FXP[CHN] || FXP.def; return LO ? (f.motes ? { motes: f.motes, few: 1 } : {}) : f; };

/** Màu khối cao nhất trong nhóm v1 (màu tán), như kitSwap của game.js. */
function topHex(g) {
  g.updateMatrixWorld(true); let top = null, ty = -1e9;
  g.traverse(m => { if (m.isMesh && m.material && m.material.color) { m.getWorldPosition(_w); if (_w.y > ty) { ty = _w.y; top = m; } } });
  return top ? top.material.color.getHex() : 0x4aa043;
}

/**
 * Lấy chỗ đứng của một cây/đá v1 vừa dựng (chưa thêm vào scene) rồi bỏ phần hình của nó.
 * g: Group hoặc Mesh; kind: loài; s: tỉ lệ (cây v1 dựng con theo tỉ lệ s bên trong nhóm).
 */
export function take(g, kind, s = 1, tint = null, v = null) {
  if (MEGA && REMAP[kind]) { kind = REMAP[kind]; tint = null; }
  if (BM && !(IDS[kind] && REC.length < CAP)) return false; // dựng muộn mà hết chỗ: để v1 giữ hình
  g.updateMatrix();
  const m = g.matrix.clone().multiply(new THREE.Matrix4().makeScale(s, s, s));
  if (tint == null && TINT[kind]) tint = g.isMesh ? g.material.color.getHex() : topHex(g);
  REC.push({ m, kind, v: v != null ? v % NV[kind] : Math.floor(hash(g.position.x, g.position.z) * NV[kind]), x: g.position.x, z: g.position.z, tint });
  if (BM) place(REC[REC.length - 1]);
  g.traverse(o => { if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose(); });
  if (g.isGroup) [...g.children].forEach(c => g.remove(c));
  return true;
}

const SPARE = 64, _t = new THREE.Color();

/** Ghi thẳng một vị trí (dùng cho cây trang trí không có nhóm v1). */
export function put(kind, x, y, z, ry, s, tint = null) {
  if (MEGA && REMAP[kind]) { kind = REMAP[kind]; tint = null; }
  if (BM && !(IDS[kind] && REC.length < CAP)) return false;
  const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry), new THREE.Vector3(s, s, s));
  REC.push({ m, kind, v: Math.floor(hash(x, z) * NV[kind]), x, z, tint });
  if (BM) place(REC[REC.length - 1]);
  return true;
}

/* Đặt một bản ghi vào BatchedMesh (lúc dựng, hoặc muộn hơn khi chương còn trồng thêm cây). */
function place(r) {
  const id = BM.addInstance(IDS[r.kind][r.v][1]);
  BM.setMatrixAt(id, r.m);
  const h = hash(r.z * 1.7, r.x * .9), l = .86 + h * .26;
  _t.setRGB(l * (.96 + h * .08), l, l * (.92 + (1 - h) * .1));
  if (r.tint != null) _t.multiply(_c.set(r.tint));
  BM.setColorAt(id, _t);
  BM.setVisibleAt(id, false);
  r.id = id; r.g = IDS[r.kind][r.v];
}

/**
 * Dựng cả rừng: một BatchedMesh, tia nắng, phấn hoa.
 * o: {hi, cast, cams, sunDir, hAt, WR, avoid(x,z)}
 */
export function build(scene, o) {
  if (!on || !REC.length) return null;
  HI = !!o.hi; SC = scene; CAMS = o.cams; FOC = o.focus || null; REACH = o.reach || null; DIM = {};
  const ids = {}, geos = [];
  const kinds = [...new Set(REC.map(r => r.kind))];
  for (const k of kinds) {
    ids[k] = [];
    for (let v = 0; v < NV[k]; v++) {
      const seed = 101 + v * 977 + k.length * 31;
      const gh = MK[k](rng(seed), HI, v), gl = MK[k](rng(seed), false, v);
      ids[k].push([gh, gl]); geos.push(gh, gl);
      gh.computeBoundingBox(); const b = gh.boundingBox, d = DIM[k] || (DIM[k] = [0, 0]);
      d[0] = Math.max(d[0], b.max.y); d[1] = Math.max(d[1], Math.min(Math.max(-b.min.x, b.max.x), Math.max(-b.min.z, b.max.z)));
    }
  }
  const nv = geos.reduce((a, g) => a + g.attributes.position.count, 0);
  CAP = REC.length + SPARE;
  const bm = BM = new THREE.BatchedMesh(CAP, nv, 0, MAT);
  for (const k of kinds) ids[k] = ids[k].map(([gh, gl]) => [bm.addGeometry(gh), bm.addGeometry(gl)]);
  IDS = ids;
  ST = new Int8Array(CAP).fill(-1);
  REC.forEach(place);
  bm.perObjectFrustumCulled = true; bm.sortObjects = HI; bm.frustumCulled = false;
  bm.castShadow = !!o.cast; bm.receiveShadow = true; bm.name = 'jungle';
  scene.add(bm);
  geos.forEach(g => g.dispose()); // BatchedMesh đã chép dữ liệu
  const F = fx(); if (F.shafts) shafts(scene, o); if (F.motes) pollen(scene, o, F.motes, F.few);
  update(true);
  return bm;
}

/* ---------- tia nắng xiên qua tán rừng ---------- */
let SH = null;
function shafts(scene, o) {
  const n = HI ? 16 : 7, geo = new THREE.CylinderGeometry(.9, 2.6, 1, 14, 1, true); geo.translate(0, .5, 0);
  const mat = new THREE.ShaderMaterial({
    uniforms: { uT, uC: { value: new THREE.Color(1, .93, .7) }, uA: { value: HI ? .2 : .16 } },
    vertexShader: `varying float vH; varying float vF; varying float vD; varying float vP;
      void main(){ vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.); vH = position.y;
        vec3 n = normalize(mat3(modelMatrix * instanceMatrix) * normal); vec3 v = normalize(cameraPosition - wp.xyz);
        vF = abs(dot(n, v)); vD = length(cameraPosition - wp.xyz); vP = instanceMatrix[3].x * .1 + instanceMatrix[3].z * .07;
        gl_Position = projectionMatrix * viewMatrix * wp; }`,
    fragmentShader: `uniform float uT; uniform vec3 uC; uniform float uA; varying float vH; varying float vF; varying float vD; varying float vP;
      void main(){ float a = smoothstep(0., .3, vH) * smoothstep(1., .5, vH) * pow(vF, 2.2);
        a *= .7 + .3 * sin(uT * .5 + vP * 6.); a *= smoothstep(5., 16., vD) * (1. - smoothstep(70., 115., vD));
        gl_FragColor = vec4(uC, a * uA); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
  });
  const im = SH = new THREE.InstancedMesh(geo, mat, n), sd = (o.sunDir || new THREE.Vector3(.5, .8, .3)).clone().normalize();
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), sd), m = new THREE.Matrix4();
  let k = 0;
  for (let t = 0; t < 400 && k < n; t++) {
    const a = Math.random() * 6.28, d = 10 + Math.random() * (o.WR - 14), x = Math.cos(a) * d, z = Math.sin(a) * d;
    if (o.avoid && o.avoid(x, z)) continue;
    const H = 16 + Math.random() * 10, w = .8 + Math.random() * .8;
    im.setMatrixAt(k++, m.compose(new THREE.Vector3(x, o.hAt(x, z) - .5, z), q, new THREE.Vector3(w, H, w)));
  }
  im.count = k; im.frustumCulled = false; im.renderOrder = 5; im.userData.dyn = 1;
  scene.add(im);
}

/* ---------- bụi sáng bay lơ lửng: phấn hoa, đom đóm, tàn lửa, bụi cát, lấp lánh (chuyển động hoàn toàn trên GPU) ---------- */
const MOTE = { // màu, số hạt (Cao), cỡ, độ cao rải, tốc độ bay lên (tàn lửa), nhấp nháy
  pollen: { c: [1, .96, .62], n: 1400, sz: 1, hy: 6, up: 0, bl: 2.3, a: .85 },
  firefly: { c: [.78, 1, .42], n: 700, sz: 1.5, hy: 4, up: 0, bl: .9, a: 1 },
  ember: { c: [1, .55, .2], n: 900, sz: 1.2, hy: 14, up: .9, bl: 4, a: 1 },
  dust: { c: [1, .9, .72], n: 900, sz: 1.3, hy: 4, up: 0, bl: .6, a: .45 },
  sparkle: { c: [.85, .78, 1], n: 900, sz: .9, hy: 7, up: 0, bl: 5, a: 1 },
};
function pollen(scene, o, kind = 'pollen', few = false) {
  const M = MOTE[kind] || MOTE.pollen, n = Math.round(M.n * (HI ? 1 : .36) * (few ? .4 : 1)), p = new Float32Array(n * 3), s = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const a = Math.random() * 6.28, d = Math.sqrt(Math.random()) * o.WR, x = Math.cos(a) * d, z = Math.sin(a) * d;
    p[i * 3] = x; p[i * 3 + 1] = o.hAt(x, z) + .4 + Math.random() ** 1.6 * M.hy; p[i * 3 + 2] = z; s[i] = Math.random();
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aS', new THREE.BufferAttribute(s, 1));
  const mat = new THREE.ShaderMaterial({
    uniforms: { uT, uSz: { value: (HI ? 5 : 4) * M.sz * Math.min(2, devicePixelRatio || 1) }, uC: { value: new THREE.Vector3(...M.c) }, uUp: { value: M.up }, uH: { value: M.hy }, uBl: { value: M.bl }, uA: { value: M.a } },
    vertexShader: `attribute float aS; uniform float uT; uniform float uSz; uniform float uUp; uniform float uH; uniform float uBl; varying float vA;
      void main(){ vec3 p = position; p.x += sin(uT * .31 + aS * 20.) * 1.6; p.z += cos(uT * .27 + aS * 13.) * 1.6; p.y += sin(uT * .5 + aS * 7.) * .7;
        p.y += uUp > 0. ? mod(uT * uUp * (.6 + aS) + aS * uH, uH) - uH * .3 : 0.;
        vec4 mv = modelViewMatrix * vec4(p, 1.); float d = -mv.z;
        vA = (.55 + .45 * sin(uT * uBl + aS * 40.)) * smoothstep(1.5, 5., d) * (1. - smoothstep(30., 55., d));
        gl_PointSize = uSz * (.6 + aS * .8) * (12. / max(d, 1.)); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform vec3 uC; uniform float uA; varying float vA; void main(){ float d = length(gl_PointCoord - .5); float a = smoothstep(.5, .05, d) * vA;
        gl_FragColor = vec4(uC, a * uA); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
  });
  const pts = new THREE.Points(g, mat); pts.frustumCulled = false; pts.renderOrder = 6; pts.userData.dyn = 1; pts.name = 'motes-' + kind;
  scene.add(pts);
}

/* ---------- bóng lá lốm đốm trôi trên đất (gắn thêm vào vật liệu đất đã có microDetail) ---------- */
export function dapple(mat) {
  const prev = mat.onBeforeCompile, key = mat.customProgramCacheKey ? mat.customProgramCacheKey.bind(mat) : () => '';
  mat.onBeforeCompile = (sh, r) => {
    if (prev) prev(sh, r);
    if (!sh.fragmentShader.includes('vV2W')) return; // cần vân bề mặt của microDetail (toạ độ thế giới)
    sh.uniforms.uJT = uT;
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uJT;')
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
  { float dp = v2n(vec3(vV2W.xz * .12 + vec2(uJT * .045, uJT * .03), uJT * .06)) * .65 + v2n(vec3(vV2W.xz * .37, uJT * .13)) * .35;
    reflectedLight.directDiffuse *= mix(.62, 1.28, smoothstep(.42, .6, dp)); }`);
  };
  mat.customProgramCacheKey = () => key() + '|dapple';
  mat.needsUpdate = true;
  return mat;
}

/* ---------- mỗi khung hình ---------- */
const VC = {};
/** Ẩn cây nhỏ đứng sát máy quay (m) để lá không che kín màn hình khi máy quay đi thấp sau lưng khủng long */
const NEAR = { tuft: 2.6, fern: 3.2, banana: 3.2, bamboo: 2.8, areca: 2, grass: 2.2 };
function update(force) {
  if (!BM) return;
  const cs = (typeof CAMS === 'function' ? CAMS() : CAMS || []).map(c => c.position);
  if (!cs.length) return;
  /* Cây đứng chắn giữa máy quay và khủng long thì ẩn đi (máy quay giữ nguyên khoảng cách, không tự kéo gần lại) */
  let fo = null; try { fo = FOC ? FOC() : null; } catch (e) { fo = null; }
  const fogF = SC && SC.fog ? SC.fog.far : 125, lodD = HI ? 26 : 15, lodD2 = lodD * lodD;
  /* Máy quay lùi xa (zoom ra, nút toàn cảnh): cây cao vẫn hiện xa hơn theo độ lùi, bằng bản ít mặt (lodD không đổi).
     Cây nhỏ, cỏ, đá vẫn ẩn như cũ: nhìn từ xa chỉ còn vài điểm ảnh */
  let ex = 0; try { ex = REACH ? Math.max(0, +REACH() || 0) : 0; } catch (e) { ex = 0; }
  for (const k in VIS) { const d = Math.min(VIS[k][HI ? 0 : 1] + (ex && DIM[k] && DIM[k][0] > 2.5 ? ex : 0), fogF + 8); VC[k] = d * d; }
  for (let i = 0; i < REC.length; i++) {
    const r = REC[i];
    if (r.id == null) continue;
    let d2 = 1e12; for (const c of cs) { const dx = c.x - r.x, dz = c.z - r.z, q = dx * dx + dz * dz; if (q < d2) d2 = q; }
    const nr = NEAR[r.kind] || 0;
    let st = d2 > VC[r.kind] || d2 < nr * nr ? 0 : d2 < lodD2 ? 2 : 1;
    if (st && fo && d2 < 1600 && DIM[r.kind] && DIM[r.kind][0] > 1.2) st = blocks(r, cs, fo) ? 0 : st;
    if (st === ST[i] && !force) continue;
    if (!st) BM.setVisibleAt(r.id, false);
    else { BM.setVisibleAt(r.id, true); BM.setGeometryIdAt(r.id, r.g[st === 2 ? 0 : 1]); }
    ST[i] = st;
  }
}

function blocks(r, cs, fo) {
  const e = r.m.elements, sc = r.sc || (r.sc = Math.hypot(e[0], e[1], e[2])), D = DIM[r.kind], rad = D[1] * sc * .8 + .4, top = e[13] + D[0] * sc;
  for (let j = 0; j < cs.length; j++) {
    const c = cs[j], f = fo[j]; if (!f) continue;
    const ax = f.x - c.x, az = f.z - c.z, L2 = ax * ax + az * az; if (L2 < 1) continue;
    const t = ((r.x - c.x) * ax + (r.z - c.z) * az) / L2; if (t <= 0 || t >= .9) continue;
    const px = c.x + ax * t - r.x, pz = c.z + az * t - r.z;
    if (px * px + pz * pz < rad * rad && c.y + (f.y + 1 - c.y) * t < top) return true;
  }
  return false;
}

/** Gọi mỗi khung hình với thời gian (giây). */
export function tick(t) {
  uT.value = t;
  if (!BM) return;
  if (t - acc > .12 || t < acc) { acc = t; update(false); }
}

/** Chỗ đứng của mọi cây, đá đã ghi (sau build): x, z, bán kính tán/khối r, chiều cao h (m), loài. Dùng cho bóng chân (contact.js). */
export function feet() {
  const out = [];
  for (const r of REC) {
    const D = DIM[r.kind]; if (!D) continue;
    const e = r.m.elements, sc = Math.hypot(e[0], e[1], e[2]);
    out.push({ x: r.x, z: r.z, r: D[1] * sc, h: D[0] * sc, kind: r.kind });
  }
  return out;
}

/** Số liệu để test và báo cáo. */
export function stats() { const kinds = {}; for (const r of REC) kinds[r.kind] = (kinds[r.kind] || 0) + 1; return { kinds, instances: REC.length, shown: ST ? ST.reduce((a, s) => a + (s > 0), 0) : 0, near: ST ? ST.reduce((a, s) => a + (s === 2), 0) : 0 }; }
