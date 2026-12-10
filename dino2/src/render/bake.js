// bake.js - gộp mọi mesh tĩnh (kể cả InstancedMesh của kit) thành vài mesh lớn theo nhóm vật liệu.
// Lý do: kit của 3dviz-pro-max dựng mỗi cây/đá từ 15-25 mesh. Trên điện thoại mỗi mesh là một
// draw call, nên cả đảo phải gộp lại trước khi vẽ. Màu của vật liệu và instanceColor được "nướng"
// vào vertex color, nên một nhóm chỉ cần một vật liệu chung.
import * as THREE from 'three';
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
  (!m.emissiveIntensity || m.emissive.getHex() === 0) && m.metalness <= 0.2 ? 'vc' : null;
const vcMats = new Map();

/** colors: true = vật liệu trơn khác màu cũng gộp chung (màu ghi vào màu đỉnh), dùng cho con vật nhỏ số lượng lớn. */
export function compactRig(root, { colors = false } = {}) {
  const groups = [];
  root.traverse(n => { if (!n.isMesh) groups.push(n); });
  for (const g of groups) {
    const byMat = new Map();
    for (const c of g.children) {
      if (!c.isMesh || c.isInstancedMesh || c.material.transparent || c.userData.keep) continue;   // keep: mesh còn được cử động riêng
      const key = (colors && plainKey(c.material)) || c.material;
      if (!byMat.has(key)) byMat.set(key, []);
      byMat.get(key).push(c);
    }
    for (const [key, list] of byMat) {
      if (list.length < 2) continue;
      const vc = typeof key === 'string';
      let mat = key;
      if (vc) {
        if (!vcMats.has(key)) {
          vcMats.set(key, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, metalness: 0 })); }
        mat = vcMats.get(key);
      }
      const geos = list.map(m => { m.updateMatrix(); const x = m.geometry.clone().applyMatrix4(m.matrix);
        for (const k of Object.keys(x.attributes)) if (k !== 'position' && k !== 'normal' && (vc || k !== 'uv')) x.deleteAttribute(k);
        if (vc) { const n = x.attributes.position.count, col = new Float32Array(n * 3), c = m.material.color;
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
      g.add(mesh);
    }
  }
  return root;
}
