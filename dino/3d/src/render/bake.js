// bake.js - gộp mọi mesh tĩnh (kể cả InstancedMesh của kit) thành vài mesh lớn theo nhóm vật liệu.
// Lý do: kit của 3dviz-pro-max dựng mỗi cây/đá từ 15-25 mesh. Trên điện thoại mỗi mesh là một
// draw call, nên cả đảo phải gộp lại trước khi vẽ. Màu của vật liệu và instanceColor được "nướng"
// vào vertex color, nên một nhóm chỉ cần một vật liệu chung.
import * as THREE from 'three';
import { patch } from './outline.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const tmpColor = new THREE.Color();
const tmpMatrix = new THREE.Matrix4();
const instMatrix = new THREE.Matrix4();

/** Một geometry chỉ còn position/normal/color, đã đưa về toạ độ thế giới. */
function flatten(geometry, matrix, color) {
  let g = geometry.index ? geometry.toNonIndexed() : geometry.clone();
  for (const name of Object.keys(g.attributes)) {
    if (name !== 'position' && name !== 'normal') g.deleteAttribute(name);
  }
  if (!g.attributes.normal) g.computeVertexNormals();
  g.applyMatrix4(matrix);
  const n = g.attributes.position.count, colors = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { colors[i * 3] = color.r; colors[i * 3 + 1] = color.g; colors[i * 3 + 2] = color.b; }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return g;
}

/** Gộp toàn bộ mesh dưới `root` thành tối đa vài mesh (nhóm theo flatShading + castShadow).
 *  Trả về Group mới; `root` bị bỏ đi. */
export function bakeStatic(root) {
  root.updateMatrixWorld(true);
  const buckets = new Map();
  const push = (key, g, meta) => {
    if (!buckets.has(key)) buckets.set(key, { list: [], meta });
    buckets.get(key).list.push(g);
  };
  root.traverse(node => {
    if (!node.isMesh || !node.visible) return;
    const m = node.material;
    const meta = { flat: !!m.flatShading, shadow: node.castShadow, rough: m.roughness ?? 0.8, side: m.side };
    const key = `${meta.flat}|${meta.shadow}|${meta.side}`;
    if (node.isInstancedMesh) {
      for (let i = 0; i < node.count; i++) {
        node.getMatrixAt(i, instMatrix);
        tmpMatrix.multiplyMatrices(node.matrixWorld, instMatrix);
        if (node.instanceColor) node.getColorAt(i, tmpColor); else tmpColor.copy(m.color);
        tmpColor.multiply(m.color);
        push(key, flatten(node.geometry, tmpMatrix, tmpColor), meta);
      }
    } else {
      push(key, flatten(node.geometry, node.matrixWorld, m.color), meta);
    }
  });
  const out = new THREE.Group();
  out.name = 'baked-static';
  for (const { list, meta } of buckets.values()) {
    const merged = mergeGeometries(list, false);
    list.forEach(g => g.dispose());
    const mesh = new THREE.Mesh(merged, new THREE.MeshStandardMaterial({
      vertexColors: true, roughness: 0.82, metalness: 0, flatShading: meta.flat, side: meta.side }));
    mesh.castShadow = meta.shadow; mesh.receiveShadow = true;
    mesh.matrixAutoUpdate = false;
    out.add(mesh);
  }
  return out;
}

/** Gộp các mesh con trực tiếp của mỗi Group theo vật liệu (dùng cho khủng long: phần cứng
 *  của cùng một khớp không cử động với nhau, nên gộp được mà vẫn giữ nguyên rig). */
// vật liệu trơn gộp chung một vật liệu màu đỉnh (nhám 0.75): khác biệt độ nhám nhỏ không thấy ở con vật nhỏ
const plainKey = m => m.isMeshStandardMaterial && !m.map && !m.transparent && !m.vertexColors && m.side === THREE.FrontSide &&
  (!m.emissiveIntensity || m.emissive.getHex() === 0) && m.metalness <= 0.2 ? (m.userData.ol ? 'vco' : 'vc') : null;
const vcMats = new Map();
// mesh đã gộp từ lần trước (vật liệu màu đỉnh dùng chung): với again:true vẫn gộp tiếp được với mesh trơn của cùng khớp
const vcKey = m => { for (const [k, v] of vcMats) if (v === m) return k; return null; };

/** colors: true = vật liệu trơn khác màu cũng gộp chung (màu ghi vào màu đỉnh), dùng cho con vật nhỏ số lượng lớn.
 *  again: true = mesh đã gộp trước đó cũng nhập tiếp (chỉ dùng cho rig nhỏ như bé khủng long; gộp cả khối lớn thì mất khả năng cắt theo khung nhìn). */
export function compactRig(root, { colors = false, again = false } = {}) {
  const groups = [];
  root.traverse(n => { if (!n.isMesh) groups.push(n); });
  for (const g of groups) {
    const byMat = new Map();
    for (const c of g.children) {
      if (!c.isMesh || c.isInstancedMesh || (c.material.transparent && !c.userData.mergeT) || c.userData.keep) continue;   // keep: mesh còn được cử động riêng; mergeT: mesh trong suốt dùng chung một vật liệu (màu đỉnh) vẫn gộp (khối băng chương 6)
      const key = (colors && (plainKey(c.material) || (again && vcKey(c.material)))) || c.material;
      if (!byMat.has(key)) byMat.set(key, []);
      byMat.get(key).push(c);
    }
    for (const [key, list] of byMat) {
      if (list.length < 2) continue;
      const vc = typeof key === 'string';
      let mat = key;
      if (vc) {
        if (!vcMats.has(key)) {
          const vm = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, metalness: 0 });
          vcMats.set(key, key === 'vco' ? patch(vm) : vm); } // 'vco': khối có viền (outline.js)
        mat = vcMats.get(key);
      }
      const geos = list.map(m => { m.updateMatrix(); const x = m.geometry.clone().applyMatrix4(m.matrix);
        for (const k of Object.keys(x.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'ol' && !(k === 'color' && m.material.vertexColors) && (vc || k !== 'uv')) x.deleteAttribute(k);
        if (vc && !m.material.vertexColors) { const n = x.attributes.position.count, col = new Float32Array(n * 3), c = m.material.color; // mesh đã gộp: giữ màu đỉnh sẵn có
          for (let i = 0; i < n; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
          x.setAttribute('color', new THREE.BufferAttribute(col, 3)); }
        return x; });
      // khối đùn (ngôi sao) không có index: trộn lẫn thì bỏ index của tất cả để gộp được
      const mixed = geos.some(x => x.index) && geos.some(x => !x.index);
      const merged = mergeGeometries(mixed ? geos.map(x => x.index ? x.toNonIndexed() : x) : geos, false);
      if (!merged) continue;
      list.forEach(m => g.remove(m));
      const mesh = new THREE.Mesh(merged, mat);
      mesh.castShadow = true;
      if (list[0].customDepthMaterial) mesh.customDepthMaterial = list[0].customDepthMaterial; // khối có viền: bóng đổ bỏ phần vỏ
      g.add(mesh);
    }
  }
  return root;
}

const lodMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, metalness: 0 });

/** Bản ít mặt của một geometry dựng sẵn (cầu, ống, nón, khối 20 mặt, xuyến) cho LOD xa. Nếu geometry đã bị dịch/
 *  biến dạng sau khi tạo (khung bao không còn khớp) thì giữ nguyên bản gốc. Cache theo geometry. */
const _low = new WeakMap();
function lowGeo(geo) {
  if (_low.has(geo)) return _low.get(geo);
  const P = geo.parameters || {}, t = geo.type;
  let g = null;
  if (t === 'SphereGeometry') g = new THREE.SphereGeometry(P.radius, Math.max(6, Math.round(P.widthSegments / 3)), Math.max(4, Math.round(P.heightSegments / 3)), P.phiStart, P.phiLength, P.thetaStart, P.thetaLength);
  else if (t === 'CylinderGeometry' && P.radialSegments > 6) g = new THREE.CylinderGeometry(P.radiusTop, P.radiusBottom, P.height, 6, 1, P.openEnded);
  else if (t === 'ConeGeometry' && P.radialSegments > 6) g = new THREE.ConeGeometry(P.radius, P.height, 6, 1, P.openEnded);
  else if (t === 'IcosahedronGeometry' && P.detail > 0) g = new THREE.IcosahedronGeometry(P.radius, 0);
  else if (t === 'TorusGeometry') g = new THREE.TorusGeometry(P.radius, P.tube, Math.max(4, Math.round(P.radialSegments / 2)), Math.max(6, Math.round(P.tubularSegments / 3)), P.arc);
  else if (t === 'CapsuleGeometry') g = new THREE.CapsuleGeometry(P.radius, P.height ?? P.length, 2, 6);
  if (g) {
    geo.computeBoundingBox(); g.computeBoundingBox();
    const a = geo.boundingBox, b = g.boundingBox, sz = a.max.distanceTo(a.min) || 1;
    if (a.min.distanceTo(b.min) + a.max.distanceTo(b.max) > sz * 0.15) { g.dispose(); g = null; }
  }
  _low.set(geo, g || geo);
  return g || geo;
}

/** LOD xa cho con vật có rig: chụp tư thế hiện tại thành MỘT mesh màu đỉnh (1 draw call thay vì vài chục).
 *  Các con của root (mesh đặc và group khớp) chuyển vào nhóm `hi`; mesh trong suốt (bóng tròn), sprite (bảng tên)
 *  ở lại root nên luôn hiện. Đổi qua lại bằng hi.visible / lo.visible.
 *  skin: màu thay cho vật liệu có texture (da vảy), vì texture không mang sang màu đỉnh. */
export function farLod(root, { skin } = {}) {
  root.updateMatrixWorld(true);
  const inv = root.matrixWorld.clone().invert(), parts = [], _mm = new THREE.Matrix4(), sk = skin != null ? new THREE.Color(skin) : null;
  root.traverse(o => {
    if (!o.isMesh || o.isInstancedMesh) return;
    for (let n = o; n && n !== root; n = n.parent) if (!n.visible) return;
    const m = o.material;
    if (Array.isArray(m) || m.transparent) return;
    const src = lowGeo(o.geometry);
    let g = src.index ? src.toNonIndexed() : src.clone();
    const hasC = m.vertexColors && g.attributes.color; // geometry đã gộp (compactRig) giữ màu đỉnh
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && !(hasC && k === 'color')) g.deleteAttribute(k);
    if (!g.attributes.normal) g.computeVertexNormals();
    g.applyMatrix4(_mm.multiplyMatrices(inv, o.matrixWorld));
    const c = m.map && sk ? sk : m.color, n = g.attributes.position.count;
    if (hasC) { const a = g.attributes.color; for (let i = 0; i < n; i++) a.setXYZ(i, a.getX(i) * c.r, a.getY(i) * c.g, a.getZ(i) * c.b); }
    else { const col = new Float32Array(n * 3); for (let i = 0; i < n; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; } g.setAttribute('color', new THREE.BufferAttribute(col, 3)); }
    parts.push(g);
  });
  const hi = new THREE.Group();
  [...root.children].forEach(c => { if ((c.isMesh && c.material.transparent) || c.isSprite) return; hi.add(c); });
  root.add(hi);
  const lo = new THREE.Mesh(parts.length ? mergeGeometries(parts, false) : new THREE.BufferGeometry(), lodMat);
  lo.visible = false;
  root.add(lo);
  return { root, hi, lo };
}
