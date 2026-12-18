// packdecor.js - THỬ NGHIỆM: cây, đá, bụi lấy từ bộ asset có sẵn thay cho mẫu của skill, mỗi chương một bộ.
// Bộ asset đã được "nướng" sẵn bằng dino/3d/tools/bake-pack.py thành module JS (dino/3d/assets/*.js): geometry có màu
// đỉnh, không ảnh, nên vẫn dùng chung KIT_MAT và vẫn gộp được bằng mergeStatic như đồ trang trí cũ.
// Bật cho chương nào: PACK_CH trong v1bridge.js. So sánh trước/sau trên cùng chương: ?pack=none hoặc ?pack=kaykit-forest.
import * as THREE from 'three';
import kaykitForest from '../../assets/kaykit-forest.js';

const PACKS = { 'kaykit-forest': kaykitForest };
let active = null;
const cache = new Map();

/** Chọn bộ asset cho chương đang chơi (null: dùng mẫu của skill như cũ). */
export function usePack(name) { active = PACKS[name] || null; return active ? active.name : null; }
export function packName() { return active ? active.name : null; }

const bytes = s => Uint8Array.from(atob(s), ch => ch.charCodeAt(0));
const _c = new THREE.Color();

function build(pack, i) {
  const key = pack.name + '|' + i;
  if (cache.has(key)) return cache.get(key);
  const G = pack.geos[i];
  const pos = new Float32Array(bytes(G.p).buffer), n8 = new Int8Array(bytes(G.n).buffer), c8 = bytes(G.c), idx = new Uint16Array(bytes(G.i).buffer);
  // pháp tuyến và màu phải là Float32: mergeStatic của game chép thẳng mảng này vào khối gộp
  const nor = new Float32Array(n8.length), col = new Float32Array(c8.length);
  for (let k = 0; k < n8.length; k++) nor[k] = n8[k] / 127;
  for (let k = 0; k < c8.length; k += 3) { // màu trong ảnh là sRGB, màu đỉnh của three.js là tuyến tính
    _c.setRGB(c8[k] / 255, c8[k + 1] / 255, c8[k + 2] / 255, THREE.SRGBColorSpace);
    col[k] = _c.r; col[k + 1] = _c.g; col[k + 2] = _c.b;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  g.computeBoundingSphere();
  cache.set(key, g);
  return g;
}

/** Geometry của bộ đang bật cho loại 'round' | 'conifer' | 'rocks' | 'bush', hoặc null nếu không bật bộ nào.
 *  opts.seed 1..4 chọn biến thể, opts.lite dùng bản cho mức Thấp (nếu bộ có). */
export function packGeometry(kind, opts = {}) {
  if (!active) return null;
  const list = (opts.lite && active.kinds[kind + '_lite']) || active.kinds[kind];
  if (!list || !list.length) return null;
  return build(active, list[((opts.seed ?? 1) - 1) % list.length]);
}
