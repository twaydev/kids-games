// detail.js - các chi tiết nhỏ làm cảnh "có hồn": lá dừa có lá chét, khóm cỏ đung đưa trong gió,
// bụi cây có quả, hoa có cuống và cánh, khói núi lửa. Mỗi loại là một geometry dùng chung
// (hoặc một InstancedMesh) nên thêm chi tiết mà không thêm nhiều draw call.
import * as THREE from 'three';
import { materialFor, part, seeded } from '../../lib/skill/kit-core.js';

/** Một tàu lá dừa: sống lá cong rủ xuống, hai hàng lá chét ngắn dần về phía ngọn. */
export function frondGeometry(length = 1.7, pairs = 14) {
  const pos = [];
  const spine = t => [length * t, 0.32 * length * t - 0.75 * length * t * t, 0];
  for (let i = 0; i < pairs; i++) {
    const t = 0.12 + (i / pairs) * 0.86, [x, y] = spine(t), [x2, y2] = spine(t + 0.05);
    const leafLen = length * 0.34 * Math.sin(Math.PI * Math.min(1, t * 1.05)) + 0.05;
    for (const s of [-1, 1]) {                       // lá chét: tam giác hẹp, rủ xuống và hướng ra ngọn
      const tx = x + leafLen * 0.45, ty = y - leafLen * 0.55, tz = s * leafLen * 0.75;
      pos.push(x, y, 0, x2, y2, 0, tx, ty, tz);
    }
  }
  for (let i = 0; i < 10; i++) {                    // sống lá
    const [a, b] = [spine(i / 10), spine((i + 1) / 10)];
    pos.push(a[0], a[1] + 0.02, 0, b[0], b[1] + 0.02, 0, b[0], b[1] - 0.03, 0.02);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

/** Khóm cỏ: 5 lá mỏng cong, gốc đậm ngọn sáng (vertex color). */
function tuftGeometry() {
  const pos = [], col = [], root = new THREE.Color('#4f9a45'), tip = new THREE.Color('#b8e57e');
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + i * 0.4, h = 0.16 + (i % 3) * 0.05, w = 0.025;
    const lean = 0.06 + (i % 2) * 0.04, ox = Math.cos(a) * 0.03, oz = Math.sin(a) * 0.03;
    const px = -Math.sin(a) * w, pz = Math.cos(a) * w;
    pos.push(ox - px, 0, oz - pz, ox + px, 0, oz + pz, ox + Math.cos(a) * lean, h, oz + Math.sin(a) * lean);
    col.push(root.r, root.g, root.b, root.r, root.g, root.b, tip.r, tip.g, tip.b);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

/** Cánh đồng cỏ: một InstancedMesh, gió làm ngọn cỏ lắc trong vertex shader. */
export function grassField(spots, uTime) {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide });
  mat.onBeforeCompile = sh => {
    sh.uniforms.uTime = uTime;
    sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace('#include <begin_vertex>',
      `#include <begin_vertex>
      #ifdef USE_INSTANCING
        float ph = instanceMatrix[3].x * 0.6 + instanceMatrix[3].z * 0.45;
        transformed.x += sin(uTime * 2.1 + ph) * position.y * 0.35;
        transformed.z += cos(uTime * 1.7 + ph) * position.y * 0.2;
      #endif`);
  };
  const im = new THREE.InstancedMesh(tuftGeometry(), mat, spots.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), c = new THREE.Color();
  spots.forEach(([x, y, z, s, r, hue], i) => {
    e.set(0, r, 0); q.setFromEuler(e);
    im.setMatrixAt(i, m.compose(new THREE.Vector3(x, y - 0.02, z), q, new THREE.Vector3(s, s * (0.8 + hue), s)));
    im.setColorAt(i, c.setHSL(0.27 + hue * 0.08, 0.5, 0.75 + hue * 0.2));
  });
  im.receiveShadow = true;
  return im;
}

/** Bụi cây tròn nhiều khối, vài quả mọng đỏ. */
export function bush(random, scale = 1) {
  const g = new THREE.Group();
  const leaf = materialFor(['#5aa84a', '#69b552', '#4f9b48'][Math.floor(random() * 3)], { roughness: 0.85, flatShading: true });
  const berry = materialFor('#e8484f', { roughness: 0.4 });
  for (let i = 0; i < 5; i++) {
    const r = (0.28 + random() * 0.18) * scale, a = random() * 6.28, d = (i ? 0.25 : 0) * scale;
    g.add(part(new THREE.IcosahedronGeometry(r, 1), leaf, [Math.cos(a) * d, r * 0.8, Math.sin(a) * d]));
  }
  for (let i = 0; i < 7; i++) {
    const a = random() * 6.28, h = (0.2 + random() * 0.4) * scale;
    g.add(part(new THREE.SphereGeometry(0.045 * scale, 8, 6), berry, [Math.cos(a) * 0.42 * scale, h, Math.sin(a) * 0.42 * scale]));
  }
  return g;
}

/** Hoa có cuống, 5 cánh và nhuỵ vàng. Trả về Group các mesh (sẽ được gộp). */
export function flower(color, random) {
  const g = new THREE.Group();
  const h = 0.14 + random() * 0.1;
  g.add(part(new THREE.CylinderGeometry(0.006, 0.008, h, 4, 1, true), materialFor('#4c9a3f', { roughness: 0.9 }), [0, h / 2, 0]));
  const petal = materialFor(color, { roughness: 0.6 }), centre = materialFor('#ffcf3a', { roughness: 0.5 });
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const p = part(new THREE.IcosahedronGeometry(0.035, 0), petal, [Math.cos(a) * 0.04, h, Math.sin(a) * 0.04]);
    p.scale.set(1, 0.35, 0.7); p.rotation.y = -a; p.castShadow = false; g.add(p);
  }
  const c = part(new THREE.IcosahedronGeometry(0.022, 0), centre, [0, h + 0.01, 0]); c.castShadow = false; g.add(c);
  g.children.forEach(m => { m.castShadow = false; });
  return g;
}

/** Khói núi lửa: vài cụm khói bay lên, to dần, nhạt dần rồi quay lại miệng núi. */
export function smoke(scene, at, count = 5) {
  const random = seeded(77), puffs = [];
  const geo = new THREE.IcosahedronGeometry(1, 1);
  for (let i = 0; i < count; i++) {
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: '#d9d4d0', roughness: 1, transparent: true, opacity: 0.7, flatShading: true, depthWrite: false }));
    m.userData.t = i / count; m.userData.drift = random() - 0.5;
    scene.add(m); puffs.push(m);
  }
  return dt => {
    for (const m of puffs) {
      const u = (m.userData.t = (m.userData.t + dt * 0.06) % 1);
      m.position.set(at[0] + u * 5 + m.userData.drift * 2, at[1] + u * 9, at[2] + m.userData.drift * 2);
      m.scale.setScalar(0.8 + u * 2.6);
      m.material.opacity = 0.75 * (1 - u) * Math.min(1, u * 6);
    }
  };
}
