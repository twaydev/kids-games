// kitdecor.js - đồ trang trí của v2 dựng từ bộ mẫu của skill 3dviz-pro-max (lib/skill/nature) rồi gộp lại.
// Bộ mẫu trả về Group gồm nhiều Mesh và InstancedMesh (mỗi cái là một draw call). Game cần hàng trăm cây,
// nên mỗi mẫu được "làm phẳng" một lần thành MỘT BufferGeometry có màu đỉnh, cache theo (loại, seed, màu),
// rồi mỗi cây trong game chỉ là một Mesh dùng chung geometry + KIT_MAT. mergeStatic của game sau đó
// gộp các cây cùng ô 48 m thành một draw call.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as treeRound from '../../lib/skill/nature/tree-round.js';
import * as treeConifer from '../../lib/skill/nature/tree-conifer.js';
import * as rockCluster from '../../lib/skill/nature/rock-cluster.js';
import { isOn as scenicOn, fluffCanopy, mossRock } from '../render/scenic.js';

/** Vật liệu dùng chung cho mọi đồ trang trí đã làm phẳng: màu nằm ở màu đỉnh. */
export const KIT_MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0 });

const _m = new THREE.Matrix4(), _c = new THREE.Color();

/** Một mảnh (mesh thường hoặc một instance) thành geometry không đánh chỉ số, toạ độ của gốc mẫu, có màu đỉnh. */
function piece(geo, matrix, color, flat) {
  const g = (geo.index ? geo.toNonIndexed() : geo.clone());
  for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
  g.applyMatrix4(matrix);
  if (flat || !g.attributes.normal) g.computeVertexNormals(); // không chỉ số -> pháp tuyến theo mặt (giữ vẻ "cắt mặt" của mẫu)
  const n = g.attributes.position.count, col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { col[i * 3] = color.r; col[i * 3 + 1] = color.g; col[i * 3 + 2] = color.b; }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}

/** Bản nhẹ cho mức Thấp: cùng dáng, ít mặt hơn (khối cầu bớt một bậc chia, ống/nón bớt cạnh). */
const _lite = new Map();
function liteGeo(geo) {
  if (_lite.has(geo)) return _lite.get(geo);
  const P = geo.parameters || {};
  let g = geo;
  // Ống/nón: bỏ hai mặt nắp (nhóm 1, 2), chỉ giữ thân (nhóm 0). Nắp nằm khuất trong thân cây/cành.
  if ((geo.type === 'CylinderGeometry' || geo.type === 'ConeGeometry') && geo.index && geo.groups.length > 1) {
    const g0 = geo.groups[0], ix = geo.index.array.slice(g0.start, g0.start + g0.count);
    const out = new THREE.BufferGeometry();
    for (const k of Object.keys(geo.attributes)) out.setAttribute(k, geo.attributes[k]);
    out.setIndex(new THREE.BufferAttribute(ix, 1));
    _lite.set(geo, out);
    return out;
  }
  if (geo.type === 'IcosahedronGeometry' && P.detail > 0) g = new THREE.IcosahedronGeometry(P.radius, P.detail - 1);
  else if (geo.type === 'ConeGeometry' && P.radialSegments > 5) g = new THREE.ConeGeometry(P.radius, P.height, 5, 1, P.openEnded);
  else if (geo.type === 'CylinderGeometry' && P.radialSegments > 5) g = new THREE.CylinderGeometry(P.radiusTop, P.radiusBottom, P.height, 5, 1, P.openEnded);
  // mẫu có thể đã dịch/xoay geometry sau khi tạo: chỉ thay khi khung bao vẫn khớp
  if (g !== geo) {
    geo.computeBoundingBox(); g.computeBoundingBox();
    const a = geo.boundingBox, b = g.boundingBox, d = a.min.distanceTo(b.min) + a.max.distanceTo(b.max), sz = a.max.distanceTo(a.min);
    if (d > sz * 0.25) { g.dispose(); g = geo; }
  }
  _lite.set(geo, g);
  return g;
}

/** Làm phẳng một Group của bộ mẫu thành một geometry có màu đỉnh. lite: dùng bản ít mặt (mức Thấp). */
export function flatten(group, lite = false) {
  group.updateMatrixWorld(true);
  const parts = [];
  group.traverse(o => {
    if (!o.isMesh) return;
    const mat = o.material, flat = !!mat.flatShading;
    if (o.isInstancedMesh) {
      const step = lite && o.count >= 40 ? 2 : 1; // mức Thấp: cành thông dày (72 cành) chỉ lấy một nửa
      for (let i = 0; i < o.count; i += step) {
        o.getMatrixAt(i, _m);
        _m.premultiply(o.matrixWorld);
        if (o.instanceColor) o.getColorAt(i, _c); else _c.set(1, 1, 1);
        _c.multiply(mat.color);
        parts.push(piece(lite ? liteGeo(o.geometry) : o.geometry, _m, _c.clone(), flat));
      }
    } else parts.push(piece(lite ? liteGeo(o.geometry) : o.geometry, o.matrixWorld, mat.color, flat));
  });
  const g = mergeGeometries(parts, false);
  parts.forEach(p => p.dispose());
  g.computeBoundingSphere();
  return g;
}

const cache = new Map();
const hex = c => '#' + new THREE.Color(c).getHexString();

/**
 * Geometry đã làm phẳng của một mẫu thiên nhiên. Cùng tham số thì dùng lại (cache), nên 200 cây chỉ dựng ~8 mẫu.
 * kind: 'round' (cây tán tròn), 'conifer' (cây thông), 'rocks' (cụm đá).
 * opts.lite: bản ít mặt cho mức chất lượng Thấp.
 * opts.color: màu lá / kim / đá theo bảng màu của chương; opts.seed: 1..4 cho vài dáng khác nhau.
 */
export function kitGeometry(kind, opts = {}) {
  const seed = opts.seed ?? 1, color = hex(opts.color ?? (kind === 'rocks' ? 0x8e8b84 : 0x6a9150));
  const key = kind + '|' + seed + '|' + color + '|' + (opts.count ?? '') + (opts.lite ? '|lite' : '');
  if (cache.has(key)) return cache.get(key);
  let built;
  if (kind === 'round') built = treeRound.create({ seed, leaf: color, height: opts.height ?? 3.4 });
  else if (kind === 'conifer') built = treeConifer.create({ seed, needle: color, height: opts.height ?? 4.2 });
  else built = rockCluster.create({ seed, rock: color, count: opts.count ?? (opts.lite ? 2 : 6) });
  const g = flatten(built.group, !!opts.lite);
  // khung cảnh tranh vẽ (scenic.js): tán cây xù mềm, đá có rêu. Chỉ đổi màu đỉnh và pháp tuyến, không thêm mặt
  if (scenicOn()) { if (kind === 'round') fluffCanopy(g, color); else if (kind === 'rocks') mossRock(g); }
  cache.set(key, g);
  return g;
}

/** Một Mesh sẵn sàng đặt vào cảnh (dùng chung geometry trong cache và KIT_MAT). */
export function kitMesh(kind, opts = {}) {
  const m = new THREE.Mesh(kitGeometry(kind, opts), KIT_MAT);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}
