// v1bridge.js - các module 3D của v2 mà game v1 chạy trong dino2/play/ dùng (qua window.V2).
// play/game.js là script thường (không phải module) nên không import được; play/index.html nạp file này
// rồi gán vào window.V2 trước khi chạy game.js.
import * as THREE from 'three';
import { LOOK } from './render/look.js';
import { compactRig } from './render/bake.js';
import { dinoSkin } from './dinos/skin.js';

/** Vật liệu da khủng long phong cách v2: vảy lục giác + bump, nền trắng nhân với màu của v1.
 *  Màu vẫn nằm ở material.color nên hiệu ứng mệt (xám dần) và đổi màu của v1 vẫn chạy như cũ. */
function skinMat(color, part = 'hide', seed = 3) {
  const t = part === 'belly' ? dinoSkin('#ffffff', { pattern: 'plates', seed: seed + 1 })
                             : dinoSkin('#ffffff', { pattern: 'scales', seed });
  return new THREE.MeshStandardMaterial({ color, map: t.map, bumpMap: t.bumpMap, bumpScale: 1.2,
    roughness: part === 'belly' ? 0.85 : 0.78, metalness: 0 });
}

export const V2 = { LOOK, skinMat, compactRig, ch: [1] };
