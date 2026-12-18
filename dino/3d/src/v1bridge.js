// v1bridge.js - các module 3D mà game ở /dino/ (dino/game.js, logic gốc của v1) dùng qua window.V2.
// play/game.js là script thường (không phải module) nên không import được; play/index.html nạp file này
// rồi gán vào window.V2 trước khi chạy game.js.
import * as THREE from 'three';
import { LOOK } from './render/look.js';
import { compactRig, farLod } from './render/bake.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { dinoSkin } from './dinos/skin.js';
import { microDetail, waterMat, tick } from './render/detail.js';
import { KIT_MAT, kitGeometry, kitMesh } from './world/kitdecor.js';
import { bevelledBox } from '../lib/skill/kit-core.js';
import { crystalGeo, crystalCluster, frondGeo, mergeGroup } from './world/chapterdecor.js';
import { usePack, packGeometry, packName } from './world/packdecor.js';

// đồ trang trí từ bộ mẫu skill có vân bề mặt như cảnh tĩnh khác
microDetail(KIT_MAT, { macro: 0.1, micro: 0.1, scale: 3.5 });

/** Vật liệu da khủng long phong cách v2: vảy lục giác + bump, nền trắng nhân với màu của v1.
 *  Màu vẫn nằm ở material.color nên hiệu ứng mệt (xám dần) và đổi màu của v1 vẫn chạy như cũ. */
function skinMat(color, part = 'hide', seed = 3) {
  const t = part === 'belly' ? dinoSkin('#ffffff', { pattern: 'plates', seed: seed + 1 })
                             : dinoSkin('#ffffff', { pattern: 'scales', seed });
  return new THREE.MeshStandardMaterial({ color, map: t.map, bumpMap: t.bumpMap, bumpScale: 1.2,
    roughness: part === 'belly' ? 0.85 : 0.78, metalness: 0 });
}

/** Gộp các mesh con (cùng vật liệu trơn) vào chính mesh cha bằng màu đỉnh: 1 draw call, vẫn giữ nguyên
 *  đối tượng cha (game v1 còn giữ tham chiếu để lắc, ẩn hiện). Dùng cho trứng có đốm. */
function bakeInto(parent) {
  const parts = [parent, ...parent.children.filter(c => c.isMesh && !c.children.length)];
  const geos = parts.map(m => {
    const g = (m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone());
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    if (m !== parent) { m.updateMatrix(); g.applyMatrix4(m.matrix); }
    const n = g.attributes.position.count, col = new Float32Array(n * 3), c = m.material.color;
    for (let i = 0; i < n; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return g;
  });
  const merged = mergeGeometries(geos, false);
  if (!merged) return parent;
  parts.slice(1).forEach(m => parent.remove(m));
  parent.geometry = merged;
  parent.material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: parent.material.roughness, metalness: 0 });
  return parent;
}

/** Các chương đã đổi sang hình v2. Thử chương khác: ?v2ch=2,3 hoặc ?v2ch=all (chỉ để phát triển). */
// Mọi chương trong dino/chapters.js đều dùng hình v2 (chương mới làm thẳng bằng v2).
const CH_DONE = Object.keys(globalThis.DINO_CHAPTERS || { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0, 8: 0, 9: 0, 10: 0 }).map(Number);
function chList() {
  try {
    const q = new URLSearchParams(location.search).get('v2ch');
    if (q === 'all') return CH_DONE;
    if (q) return q.split(',').map(Number).filter(Boolean);
  } catch (e) {}
  return CH_DONE;
}

/** THỬ NGHIỆM bộ asset có sẵn: chương -> bộ (dino/3d/src/world/packdecor.js). ?pack=none tắt, ?pack=tên-bộ bật cho mọi chương
 *  (để chụp so sánh trước/sau trên cùng một chương). */
const PACK_CH = { 1: 'kaykit-forest' };
function packFor(ch) {
  try { const q = new URLSearchParams(location.search).get('pack'); if (q) return q === 'none' ? null : q; } catch (e) {}
  return PACK_CH[ch] || null;
}
/** game.js gọi một lần khi biết chương: bật bộ asset của chương đó (nếu có), trả về tên bộ. */
function setChapter(ch) { return usePack(packFor(ch)); }

export const V2 = { LOOK, skinMat, compactRig, farLod, bakeInto, microDetail, waterMat, tick, KIT_MAT, kitGeometry, kitMesh, bevelledBox, crystalGeo, crystalCluster, frondGeo, mergeGroup, setChapter, packGeometry, packName, ch: chList() };
