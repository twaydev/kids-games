// qtree.js - cây tán tròn Quaternius (CommonTree_4, bộ Stylized Nature, CC0) cho khung cảnh tranh vẽ (scenic.js).
// Mẫu đã được nướng sẵn thành mảng số trong assets/qt-commontree4.js (tools/bake-quaternius.py), nên không cần GLTFLoader.
// - Thân cây: Mesh màu đỉnh dùng KIT_MAT, đặt vào group của cây như cây cũ, nên mergeStatic của game vẫn gộp theo ô 48 m
//   (không thêm draw call).
// - Tán lá: các tấm lá có ảnh trong suốt (ảnh lá trắng), gom thành InstancedMesh theo ô 48 m; mỗi cây tô một màu lá
//   (xanh hay cam thu) bằng màu instance. Ô ở xa bị cullStatic ẩn như các khối tĩnh khác.
// Chỉ một phần số cây được thay (chọn theo vị trí, không dùng rnd() của game để đảo vẫn giống hệt người chơi khác).
import * as THREE from 'three';
import { COMMONTREE_4 as M } from '../../assets/qt-commontree4.js';
import { KIT_MAT } from './kitdecor.js';

const b64 = (s, T) => { const bin = atob(s), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return new T(u.buffer); };

let bark = null, leaf = null, leafMat = null;
function geos() {
  if (bark) return;
  bark = new THREE.BufferGeometry();
  bark.setAttribute('position', new THREE.BufferAttribute(b64(M.bark.pos, Float32Array), 3));
  bark.setAttribute('normal', new THREE.BufferAttribute(b64(M.bark.nor, Float32Array), 3));
  bark.setAttribute('color', new THREE.BufferAttribute(b64(M.bark.col, Float32Array), 3));
  bark.setIndex(new THREE.BufferAttribute(b64(M.bark.idx, Uint16Array), 1));
  bark.computeBoundingSphere();
  leaf = new THREE.BufferGeometry();
  leaf.setAttribute('position', new THREE.BufferAttribute(b64(M.leaf.pos, Float32Array), 3));
  leaf.setAttribute('normal', new THREE.BufferAttribute(b64(M.leaf.nor, Float32Array), 3));
  leaf.setAttribute('uv', new THREE.BufferAttribute(b64(M.leaf.uv, Float32Array), 2));
  const sh = b64(M.leaf.shade, Float32Array), col = new Float32Array(sh.length * 3);
  for (let i = 0; i < sh.length; i++) col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = sh[i];
  leaf.setAttribute('color', new THREE.BufferAttribute(col, 3));
  leaf.setIndex(new THREE.BufferAttribute(b64(M.leaf.idx, Uint16Array), 1));
  leaf.computeBoundingSphere();
  const tex = new THREE.TextureLoader().load('/dino/3d/assets/qt/leaves-normaltree.png');
  tex.colorSpace = THREE.SRGBColorSpace; tex.flipY = false; tex.anisotropy = 2; // UV của glTF: gốc ở góc trên
  leafMat = new THREE.MeshStandardMaterial({ map: tex, alphaTest: 0.45, side: THREE.DoubleSide, vertexColors: true, roughness: 0.8, metalness: 0 });
  // Tấm lá hai mặt: three lật pháp tuyến ở mặt sau, làm tán lốm đốm sáng tối. Pháp tuyến đã được nắn hướng ra ngoài tán
  // khi nướng, nên bỏ bước lật để cả tán sáng như một khối tròn.
  leafMat.onBeforeCompile = s => {
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>',
      THREE.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;', ''));
  };
  leafMat.customProgramCacheKey = () => 'qtleaf';
}

/** Có dùng cây Quaternius ở vị trí này không. share: tỉ lệ cây tán tròn được thay. */
export function pick(x, z, share) {
  const h = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453;
  return h - Math.floor(h) < share;
}

const pending = [];
const _m = new THREE.Matrix4(), _s = new THREE.Matrix4();

/** Trồng một cây vào group g (đã đặt vị trí, xoay). sc: tỉ lệ của mẫu cây cũ; color: màu lá (hex). */
export function plant(g, sc, color) {
  geos();
  const k = sc * 3.7 / M.height;
  const m = new THREE.Mesh(bark, KIT_MAT); m.scale.setScalar(k); m.castShadow = true; m.receiveShadow = true; g.add(m);
  g.updateMatrixWorld(true);
  pending.push({ mat: _m.copy(g.matrixWorld).multiply(_s.makeScale(k, k, k)).clone(), color: new THREE.Color(color) });
}

/** Sau mergeStatic: gom tán lá theo ô 48 m thành InstancedMesh, thêm vào cảnh và danh sách ô tĩnh (STC) của game. */
export function build(scene, STC, { cast = false } = {}) {
  if (!pending.length) return 0;
  const cells = new Map(), p = new THREE.Vector3();
  for (const t of pending) {
    p.setFromMatrixPosition(t.mat);
    const key = Math.floor((p.x + 200) / 48) + ',' + Math.floor((p.z + 200) / 48);
    if (!cells.has(key)) cells.set(key, []);
    cells.get(key).push(t);
  }
  cells.forEach(list => {
    const im = new THREE.InstancedMesh(leaf, leafMat, list.length);
    list.forEach((t, i) => { im.setMatrixAt(i, t.mat); im.setColorAt(i, t.color); });
    im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true;
    im.computeBoundingSphere(); im.castShadow = cast; im.receiveShadow = true;
    scene.add(im); STC.push(im);
  });
  const n = pending.length; pending.length = 0;
  return n;
}
