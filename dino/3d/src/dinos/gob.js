// gob.js - khủng long Gobkit (CC0) thay cho khủng long dựng bằng hình cầu của makeDino ở những chương bật cờ `gob`.
// Nguồn: Gobkit Free Dinosaur Pack, giấy phép CC0 1.0 (3d/assets/gobkit/LICENSE-Gobkit-CC0.txt).
// Mỗi con là MỘT SkinnedMesh 500-1000 tam giác, chung một atlas màu, nên 1 draw call, không cần gộp mesh/farLod/outline.
// Hình trả về có cùng "hợp đồng" với makeDino (g, b, head, tail, lids, jaw, fts, arms, neck, back, MC, MB, base, tagY...)
// để mũ, đồ đeo, buff và thẻ tên ở game.js/buff.js chạy tiếp mà không phải sửa. Phần nào không có thật thì là Object3D rỗng.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';

/** Loại của game -> file Gobkit. Gói không có Cổ dài/Parasaurolophus nên mượn Plesiosaurus (cổ dài) và Carnotaurus. */
export const FILES = {
  rex: 'Trex', tri: 'Triceratops', long: 'Plesiosaurus', steg: 'Stegosaurus', anky: 'Ankylosaurus',
  raptor: 'Oviraptor', spino: 'Spinosaurus', pachy: 'Pachycephalosaurus', para: 'Carnotaurus', ptero: 'Pterodactylus',
};
/** Một bản dài ~9 đơn vị, cao ~5.5; nhân 0.75 để to gần bằng Bạo chúa dựng tay. */
const SCALE = 0.75;
/** Một clip 24 FPS chia 4 đoạn (README của gói): idle 0-29, attack 30-59, dead 60-89, walk 90-119. */
const RANGES = { idle: [0, 29], attack: [30, 59], walk: [90, 119] };

const cache = {};   // loại -> { scene, clips }
let loadP = null;

export const gob = {
  on: false,
  has: k => !!cache[k],
  /** Tải cả 10 file (~1.1 MB). Lỗi mạng thì để on=false, game tự dùng khủng long dựng tay. */
  load() {
    if (loadP) return loadP;
    const L = new GLTFLoader(), base = new URL('../../assets/gobkit/', import.meta.url).href;
    const files = [...new Set(Object.values(FILES))];
    loadP = Promise.all(files.map(f => L.loadAsync(base + f + '.glb').then(g => [f, g]))).then(res => {
      const by = Object.fromEntries(res);
      for (const [kind, f] of Object.entries(FILES)) {
        const g = by[f];
        const clip = g.animations[0];
        const clips = {};
        for (const [n, [a, b]] of Object.entries(RANGES)) clips[n] = THREE.AnimationUtils.subclip(clip, n, a, b + 1, 24);
        cache[kind] = { scene: g.scene, clips };
      }
      gob.on = true;
      return true;
    }).catch(e => { console.warn('gob: không tải được khủng long Gobkit, dùng hình dựng tay', e); gob.on = false; return false });
    return loadP;
  },
  make,
  step,
  get GLASS() { return GLASS },
};

/** Màu da: gốc của atlas cho màu mặc định (xanh lá), màu khác thì pha 28% vào trắng rồi nhân với atlas. */
function tintOf(col, def) {
  const c = new THREE.Color(1, 1, 1);
  if (col != null && !(def != null && new THREE.Color(col).equals(new THREE.Color(def)))) c.lerp(new THREE.Color(col), 0.28);
  return c;
}

function make(col, tag, kind, def) {
  const src = cache[kind];
  const g = new THREE.Group(), b = new THREE.Group();
  g.add(b);
  const model = clone(src.scene);
  model.scale.setScalar(SCALE);
  const mats = [];
  model.traverse(o => {
    if (o.isMesh) {
      o.castShadow = true;
      o.material = o.material.clone(); o.material.roughness = 0.85; o.material.metalness = 0;
      o.material.emissive = new THREE.Color(0xffffff); o.material.emissiveMap = o.material.map; o.material.emissiveIntensity = 0.22;
      if (tag) o.material.name = tag;
      mats.push(o.material);
    }
  });
  b.add(model);
  const tint = tintOf(col, def);
  mats.forEach(m => m.color.copy(tint));
  const mixer = new THREE.AnimationMixer(model);
  const act = {};
  for (const n of Object.keys(RANGES)) { act[n] = mixer.clipAction(src.clips[n]); act[n].setEffectiveWeight(0); act[n].play() }
  act.idle.setEffectiveWeight(1);
  act.idle.time = Math.random() * 1.2;   // các con không đứng đồng bộ
  // hộp bao của skin: tính một lần ở tư thế idle rồi nới 1.6 lần để đi/há miệng không bị cắt; con ngoài màn hình thì không tốn draw call
  mixer.update(0); model.updateMatrixWorld(true);
  model.traverse(o => { if (o.isSkinnedMesh) { o.skeleton.update(); o.computeBoundingSphere(); o.boundingSphere.radius *= 1.6; o.frustumCulled = true } });

  // đối tượng rỗng cho phần game.js/buff.js còn chạm vào
  const dummy = (parent, x = 0, y = 0, z = 0) => { const o = new THREE.Object3D(); o.position.set(x, y, z); (parent || b).add(o); return o };
  const H = 5.5 * SCALE, bone = {};
  model.traverse(o => { if (o.isBone) bone[o.name] = o });
  const head = dummy(b, 0, H * 0.72, 1.0);       // vị trí đầu cập nhật theo xương Head mỗi khung (xem step)
  head.scale.setScalar(HEAD_SCALE);
  const jaw = dummy(head), body = dummy(b, 0, H * 0.45, 0);
  const lids = [dummy(head), dummy(head)];
  const hips = [dummy(b, -.5, H * .3, 0), dummy(b, .5, H * .3, 0)];
  const fts = [dummy(b, -.5, 0, .3), dummy(b, .5, 0, .3)];
  const arms = [dummy(b, -.45, H * .45, .85), dummy(b, .45, H * .45, .85)];
  const tail = [dummy(b, 0, H * .35, -1.6)];
  const MC = mats[0], MB = { color: new THREE.Color() };

  return {
    g, b, t: b, body, hips, tail, head, jaw, lids, fts, arms, MC, MB, kind, gob: { mixer, act, bone, model, cur: 'idle' },
    neck: { y: H * 0.72, z: 0.95, rx: 0.65 }, back: { y: H * 0.62, z: -0.3 }, tagY: H + 1.15,
    legPh: [0, Math.PI], base: [tint.clone(), new THREE.Color(1, 1, 1)],
    ph: 0, chomp: 0, roar: 0, lastS: 1, seed: Math.random() * 9, look: 0, blink: 2, tired: 0, happy: 0, wink: 0,
  };
}

const _v = new THREE.Vector3();
/** Mũ/kính của game vẽ theo đầu nhỏ của khủng long dựng tay: đẩy mốc đầu lên và ra trước, phóng to cho vừa đầu Gobkit. */
/** Chỗ kính râm trong toạ độ đầu giả (đã nhân HEAD_SCALE), chỉnh theo ảnh chụp. */
export const GLASS = [0, 0.15, 0.9];
const HEAD_UP = 0.9, HEAD_FWD = 0.9, HEAD_SCALE = 2.1;
/** Thay animDino cho khủng long Gobkit: chọn đoạn idle/walk/attack theo tốc độ, giữ nhịp bước chân và đồng hồ chớp mắt/nhai của game. */
function step(d, spd, dt, onStep) {
  const G = d.gob, t = performance.now() / 1000;
  d.ph += dt * (2 + spd * 1.6);
  const k = Math.min(1, spd / 3), s = Math.sin(d.ph);
  let want = k > 0.08 ? 'walk' : 'idle';
  if (d.chomp > 0) { d.chomp -= dt; want = 'attack' }
  else if (d.roar > 0) { d.roar -= dt; want = 'attack' }
  if (want !== G.cur) {
    const a = G.act[want], o = G.act[G.cur];
    a.reset().play(); a.setEffectiveWeight(1); o.crossFadeTo(a, 0.18, false); G.cur = want;
  }
  // mệt: chậm lại; chạy nhanh: bước nhanh theo tốc độ
  G.mixer.update(dt * (want === 'walk' ? 0.7 + spd * 0.35 : 1) * (1 - d.tired * 0.35));
  d.b.position.y = -d.tired * 0.12 - (d.xy || 0) + (k < 0.2 ? Math.abs(Math.sin(t * 4.5 + d.seed)) * 0.1 * d.happy : 0);
  // đầu giả bám theo xương Head để mũ đội đúng chỗ khi khủng long cúi/ngẩng
  const hb = G.bone.Head;
  if (hb) { hb.getWorldPosition(_v); d.b.worldToLocal(_v); d.head.position.set(0, Math.max(_v.y, 0) + HEAD_UP * SCALE, _v.z + HEAD_FWD * SCALE) }
  d.blink -= dt; if (d.blink < 0) d.blink = 2.5 + Math.random() * 3;
  if (d.wink > 0) d.wink -= dt;
  const sg = s > 0 ? 1 : -1;
  if (sg !== d.lastS) { d.lastS = sg; if (k > 0.25 && onStep) onStep(sg > 0 ? 0 : 1, k) }
}
