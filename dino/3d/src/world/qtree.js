// qtree.js - cây Quaternius (bộ Stylized Nature, CC0) cho khung cảnh tranh vẽ (scenic.js): cây tán tròn CommonTree_4
// và cây thân xoắn tán rộng TwistedTree_3. Mẫu đã được nướng sẵn thành mảng số trong assets/qt-*.js
// (tools/bake-quaternius.py), nên không cần GLTFLoader.
// - Thân cây: Mesh màu đỉnh dùng KIT_MAT, đặt vào group của cây như cây cũ, nên mergeStatic của game vẫn gộp theo ô 48 m
//   (không thêm draw call).
// - Tán lá: các tấm lá có ảnh trong suốt (ảnh lá trắng), gom thành InstancedMesh theo ô 48 m; mỗi cây tô một màu lá
//   (xanh hay cam thu) bằng màu instance. Ô ở xa bị cullStatic ẩn như các khối tĩnh khác.
// Chỉ một phần số cây được thay (chọn theo vị trí, không dùng rnd() của game để đảo vẫn giống hệt người chơi khác).
import * as THREE from 'three';
import { COMMONTREE_4 } from '../../assets/qt-commontree4.js';
import { TWISTEDTREE_3 } from '../../assets/qt-twistedtree3.js';
import { KIT_MAT } from './kitdecor.js';

const b64 = (s, T) => { const bin = atob(s), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return new T(u.buffer); };

// h: chiều cao (theo tỉ lệ sc của cây cũ) mà mẫu được co về. Cây xoắn cao và tán rộng hơn cây tán tròn một chút.
const MODELS = {
  common: { M: COMMONTREE_4, png: 'leaves-normaltree.png', h: 3.7 },
  twisted: { M: TWISTEDTREE_3, png: 'leaves-twistedtree.png', h: 4.4 },
};

function geos(md) {
  if (md.bark) return md;
  const M = md.M;
  const bark = md.bark = new THREE.BufferGeometry();
  bark.setAttribute('position', new THREE.BufferAttribute(b64(M.bark.pos, Float32Array), 3));
  bark.setAttribute('normal', new THREE.BufferAttribute(b64(M.bark.nor, Float32Array), 3));
  bark.setAttribute('color', new THREE.BufferAttribute(b64(M.bark.col, Float32Array), 3));
  bark.setIndex(new THREE.BufferAttribute(b64(M.bark.idx, Uint16Array), 1));
  bark.computeBoundingSphere();
  const leaf = md.leaf = new THREE.BufferGeometry();
  leaf.setAttribute('position', new THREE.BufferAttribute(b64(M.leaf.pos, Float32Array), 3));
  leaf.setAttribute('normal', new THREE.BufferAttribute(b64(M.leaf.nor, Float32Array), 3));
  leaf.setAttribute('uv', new THREE.BufferAttribute(b64(M.leaf.uv, Float32Array), 2));
  const sh = b64(M.leaf.shade, Float32Array), col = new Float32Array(sh.length * 3);
  for (let i = 0; i < sh.length; i++) col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = sh[i];
  leaf.setAttribute('color', new THREE.BufferAttribute(col, 3));
  leaf.setIndex(new THREE.BufferAttribute(b64(M.leaf.idx, Uint16Array), 1));
  leaf.computeBoundingSphere();
  const tex = new THREE.TextureLoader().load('/dino/3d/assets/qt/' + md.png);
  tex.colorSpace = THREE.SRGBColorSpace; tex.flipY = false; tex.anisotropy = 2; // UV của glTF: gốc ở góc trên
  const mat = md.mat = new THREE.MeshStandardMaterial({ map: tex, alphaTest: 0.45, side: THREE.DoubleSide, vertexColors: true, roughness: 0.8, metalness: 0 });
  // Tấm lá hai mặt: three lật pháp tuyến ở mặt sau, làm tán lốm đốm sáng tối. Pháp tuyến đã được nắn hướng ra ngoài tán
  // khi nướng, nên bỏ bước lật để cả tán sáng như một khối tròn.
  mat.onBeforeCompile = sh2 => {
    sh2.fragmentShader = sh2.fragmentShader.replace('#include <normal_fragment_begin>',
      THREE.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;', ''));
  };
  mat.customProgramCacheKey = () => 'qtleaf';
  md.pending = [];
  return md;
}

const hash = (x, z, a, b) => { const h = Math.sin(x * a + z * b) * 43758.5453; return h - Math.floor(h); };
/** Cây Quaternius nào ở vị trí này ('common', 'twisted'), hay null để giữ cây cũ. share: tỉ lệ cây tán tròn được thay. */
export function pick(x, z, share) {
  if (hash(x, z, 12.9898, 78.233) >= share) return null;
  return hash(x, z, 39.3467, 11.135) < 0.3 ? 'twisted' : 'common';
}

const _m = new THREE.Matrix4(), _s = new THREE.Matrix4();

/** Trồng một cây vào group g (đã đặt vị trí, xoay). sc: tỉ lệ của mẫu cây cũ; color: màu lá (hex); kind: kết quả pick(). */
export function plant(g, sc, color, kind = 'common') {
  const md = geos(MODELS[kind] || MODELS.common), pending = md.pending;
  const k = sc * md.h / md.M.height;
  const m = new THREE.Mesh(md.bark, KIT_MAT); m.scale.setScalar(k); m.castShadow = true; m.receiveShadow = true; g.add(m);
  g.updateMatrixWorld(true);
  pending.push({ mat: _m.copy(g.matrixWorld).multiply(_s.makeScale(k, k, k)).clone(), color: new THREE.Color(color) });
}

/** Sau mergeStatic: gom tán lá theo ô 48 m thành InstancedMesh, thêm vào cảnh và danh sách ô tĩnh (STC) của game. */
export function build(scene, STC, opts = {}) {
  let n = 0;
  for (const md of Object.values(MODELS)) if (md.pending) n += buildOne(md, scene, STC, opts);
  return n;
}

function buildOne({ leaf, mat, pending }, scene, STC, { cast = false }) {
  if (!pending.length) return 0;
  const cells = new Map(), p = new THREE.Vector3();
  for (const t of pending) {
    p.setFromMatrixPosition(t.mat);
    const key = Math.floor((p.x + 200) / 48) + ',' + Math.floor((p.z + 200) / 48);
    if (!cells.has(key)) cells.set(key, []);
    cells.get(key).push(t);
  }
  cells.forEach(list => {
    const im = new THREE.InstancedMesh(leaf, mat, list.length);
    list.forEach((t, i) => { im.setMatrixAt(i, t.mat); im.setColorAt(i, t.color); });
    im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true;
    im.computeBoundingSphere(); im.castShadow = cast; im.receiveShadow = true;
    scene.add(im); STC.push(im);
  });
  const n = pending.length; pending.length = 0;
  return n;
}
