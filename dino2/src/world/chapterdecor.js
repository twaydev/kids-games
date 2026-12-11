// chapterdecor.js - hình riêng của từng chương ở v2 (dùng qua window.V2 trong play/game.js).
// Theo object-craft của skill: vật có cạnh vát, có "chân" chạm đất, có lớp chi tiết thứ hai nhìn được ở cự ly gần,
// nhưng vẫn gộp về ít draw call (mỗi hàm trả về MỘT geometry, hoặc gộp cả nhóm thành một mesh).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const clean = g => {
  const n = g.index ? g.toNonIndexed() : g;
  for (const k of Object.keys(n.attributes)) if (k !== 'position' && k !== 'normal') n.deleteAttribute(k);
  return n;
};

/** Viên pha lê: thân lục giác + chóp nhọn, tổng chiều cao h, tâm ở giữa (giống ConeGeometry của v1, để
 *  chiều cao các viên, thứ mà câu hỏi so sánh, giữ nguyên). */
export function crystalGeo(r, h) {
  const body = new THREE.CylinderGeometry(r * 0.92, r, h * 0.74, 6);
  body.translate(0, -h * 0.13, 0);
  const tip = new THREE.ConeGeometry(r * 0.92, h * 0.26, 6);
  tip.translate(0, h * 0.37, 0);
  const g = mergeGeometries([clean(body), clean(tip)], false);
  g.computeVertexNormals(); // không chỉ số: mỗi mặt phẳng một màu sáng, ra vẻ mặt cắt pha lê
  return g;
}

/** Lá dừa: dải cong xuống, gấp chữ V dọc sống lá, mép răng cưa (lá chét). Gốc ở (0,0,0), mọc theo +X.
 *  seg: số đốt dọc lá (mức Thấp dùng ít hơn). */
export function frondGeo(len, width, seg = 8) {
  const pos = [], idx = [];
  for (let i = 0; i <= seg; i++) {
    const t = i / seg, x = t * len, droop = -t * t * len * 0.55;
    const w = width * Math.sin(Math.PI * Math.min(1, t * 1.15 + 0.08)) * (i % 2 ? 1 : 0.72); // răng cưa
    pos.push(x, droop, 0, x, droop - w * 0.25, -w, x, droop - w * 0.25, w); // sống lá + 2 mép (gấp chữ V)
    if (i) {
      const a = (i - 1) * 3, b = i * 3;
      idx.push(a, b, a + 1, b, b + 1, a + 1, a, a + 2, b, b, a + 2, b + 2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Gộp mọi mesh con của một Group thành một mesh duy nhất trong Group đó. Nếu material dùng màu đỉnh thì
 *  màu của từng mesh được ghi vào màu đỉnh, nên các mesh khác màu vẫn gộp được. */
export function mergeGroup(group, material) {
  group.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(group.matrixWorld).invert(), parts = [];
  group.traverse(o => {
    if (!o.isMesh) return;
    const g = clean(o.geometry.clone());
    g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
    if (material.vertexColors) { // vật liệu màu đỉnh: giữ màu riêng của từng mesh (vd. 6 dải cầu vồng)
      const c = o.material.color, n = g.attributes.position.count, col = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
      g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    }
    parts.push(g);
  });
  if (!parts.length) return group;
  [...group.children].forEach(c => group.remove(c));
  const m = new THREE.Mesh(mergeGeometries(parts, false), material);
  m.castShadow = false; m.receiveShadow = true;
  group.add(m);
  return group;
}

/** Cụm pha lê mọc ở nền hang: 1 viên lớn + 2 viên nhỏ nghiêng ra, gộp làm một geometry (chiều cao ~ h). */
export function crystalCluster(h = 1) {
  const parts = [];
  for (const [r, hh, ax, az, dx, dz] of [[0.26, h, 0, 0, 0, 0], [0.17, h * 0.6, 0.45, 0.1, 0.28, 0.05], [0.14, h * 0.45, -0.2, -0.5, -0.12, -0.26]]) {
    const g = crystalGeo(r, hh);
    g.translate(0, hh / 2, 0);
    g.rotateX(az); g.rotateZ(-ax);
    g.translate(dx, 0, dz);
    parts.push(g);
  }
  const g = mergeGeometries(parts, false);
  g.translate(0, -h / 2, 0); // tâm giữa như Octahedron cũ
  return g;
}
