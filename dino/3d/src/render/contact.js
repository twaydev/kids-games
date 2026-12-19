// contact.js - bóng tiếp xúc nướng sẵn (contact shadow / AO mặt đất) cho cả đảo, không thêm draw call.
// Lúc dựng đảo, ghi chỗ đứng của cây, đá, nhà vào MỘT ảnh canvas phủ cả đảo:
//  - kênh đỏ  = bóng sát chân (gốc cây, chân đá, chân tường): đậm, hẹp, dùng ở cả hai mức;
//  - kênh xanh lá = bóng tán cây (vùng dưới tán): rộng, nhạt; mức Thấp không có shadow map nên cần nó nhiều hơn.
// Đất và cỏ đọc ảnh này theo toạ độ thế giới (một lần đọc texture mỗi điểm ảnh), tối pha tím xanh thay vì xám đen.
// Game gọi: begin(bán kính đảo, hi) trước khi dựng, foot()/objects() khi đặt vật, apply(vật liệu) cho đất và cỏ.
import * as THREE from 'three';

const U = { uCM: { value: null }, uCMX: { value: new THREE.Vector4(0, 0, 1, 1) }, uCMK: { value: new THREE.Vector2(1, 1) } };
let CV = null, CX = null, TEX = null, HALF = 1, S = 512, SPR = null, dirty = false;
const _b = new THREE.Box3(), _s = new THREE.Vector3(), _c = new THREE.Vector3();

/** Vệt mờ tròn (trắng ở giữa, trong suốt ở rìa) tô vào một kênh màu: [r,g,b] là màu khi tô đậm nhất. */
function sprite(rgb) {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32), s = rgb.join(',');
  r.addColorStop(0, `rgba(${s},1)`); r.addColorStop(.35, `rgba(${s},.7)`); r.addColorStop(.7, `rgba(${s},.22)`); r.addColorStop(1, `rgba(${s},0)`);
  g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  return c;
}

/**
 * Bắt đầu ảnh bóng cho một đảo mới (cũng dùng khi đổi chương tại chỗ).
 * wr: bán kính đảo (m); o.hi: mức Cao (đã có shadow map thật nên bóng tán nhẹ hơn).
 */
export function begin(wr, o = {}) {
  HALF = wr + 14; S = wr > 120 ? 1024 : 512;
  if (!CV) { CV = document.createElement('canvas'); SPR = { foot: sprite([0, 255, 255]), shade: sprite([255, 0, 255]), small: sprite([255, 255, 0]) }; }
  if (CV.width !== S) { CV.width = CV.height = S; if (TEX) { TEX.dispose(); TEX = null; } }
  CX = CV.getContext('2d');
  CX.globalAlpha = 1; CX.globalCompositeOperation = 'source-over'; CX.fillStyle = '#fff'; CX.fillRect(0, 0, S, S);
  if (!TEX) {
    TEX = new THREE.CanvasTexture(CV);
    TEX.colorSpace = THREE.NoColorSpace; TEX.generateMipmaps = false; TEX.minFilter = TEX.magFilter = THREE.LinearFilter;
    TEX.wrapS = TEX.wrapT = THREE.ClampToEdgeWrapping;
  }
  U.uCM.value = TEX;
  U.uCMX.value.set(HALF, HALF, 1 / (2 * HALF), 0);
  // [độ đậm bóng chân, độ đậm bóng tán]; kênh lam (vật nhỏ) mờ dần từ 30 tới 44 m
  U.uCMK.value.set(1, o.hi ? .45 : 1);
  dirty = true;
}

const px = v => (v + HALF) / (2 * HALF) * S;

/**
 * Ghi một chỗ đứng. r: bán kính bóng chân (m); k: độ đậm (0..1); shade: bán kính tán (m, 0 = không có tán);
 * sk: độ đậm bóng tán. small: vật nhỏ (đá, bụi) mà máy ẩn khi ở xa: ghi vào kênh lam, bóng mờ dần theo khoảng cách
 * để không còn vệt tối ở chỗ vật đã ẩn.
 */
export function foot(x, z, r, k = .7, shade = 0, sk = .4, small = false) {
  if (!CX) return;
  if (shade > 0) {
    const d = shade * 2 / (2 * HALF) * S; CX.globalAlpha = Math.min(1, sk);
    CX.drawImage(SPR.shade, px(x) - d / 2, px(z) - d / 2, d, d);
  }
  const d = Math.max(2, r * 2 / (2 * HALF) * S); CX.globalAlpha = Math.min(1, k);
  CX.drawImage(small ? SPR.small : SPR.foot, px(x) - d / 2, px(z) - d / 2, d, d);
  dirty = true;
}

/**
 * Ghi chỗ đứng của các vật tĩnh (nhà, đá, hàng rào...) theo khung bao. hAt(x,z): độ cao mặt đất.
 * Bỏ qua vật nằm bẹt (đường, thảm), vật lơ lửng và vật quá to (đồi, mặt nước).
 */
export function objects(list, hAt) {
  if (!CX) return;
  for (const o of list) {
    if (!o.visible) continue;
    // chỉ tính khối đang hiện (vật ẩn chờ hiện sau như rương, dấu vết thì không có bóng)
    _b.makeEmpty();
    o.traverseVisible(m => { if (m.isMesh && m.geometry && m.geometry.attributes.position && !(m.material && m.material.transparent && m.material.opacity < .5)) _b.expandByObject(m, false); });
    if (_b.isEmpty()) continue;
    _b.getSize(_s); _b.getCenter(_c);
    const w = Math.max(_s.x, _s.z);
    if (_s.y < .3 || w > 30 || w < .15) continue;
    if (_b.min.y - hAt(_c.x, _c.z) > .6) continue;
    const r = Math.min(w * .5 + .35, 6), tall = Math.min(1, _s.y / 2.5);
    // vật cao và to (nhà, tảng đá lớn) có bóng sát chân rộng hơn; vật cao hẳn có thêm vùng tối nhẹ quanh chân
    foot(_c.x, _c.z, r * (1 + .25 * tall), .45 + .3 * tall, _s.y > 3 ? r * 1.6 : 0, .25);
  }
}

/** Đẩy ảnh lên GPU nếu có thay đổi (gọi sau mỗi đợt ghi). */
export function flush() { if (dirty && TEX) { TEX.needsUpdate = true; dirty = false; } }

/**
 * Gắn bóng vào một MeshStandardMaterial.
 * o.inst: vật dựng bằng InstancedMesh (cỏ): mỗi lá lấy bóng tại gốc của nó (cả lá tối đều, không bị cắt ngang).
 * o.grass: lá cỏ dưới tán mất nắng nhiều hơn đất một chút (lá đứng, hứng nắng nhiều).
 */
export function apply(mat, o = {}) {
  const prev = mat.onBeforeCompile, key = mat.customProgramCacheKey ? mat.customProgramCacheKey.bind(mat) : () => '';
  mat.onBeforeCompile = (sh, r) => {
    if (prev) prev(sh, r);
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nuniform vec4 uCMX;\nvarying vec2 vCMuv;')
      .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
  { vec4 cp = vec4(${o.inst ? '0., 0., 0.' : 'transformed'}, 1.);
  #ifdef USE_INSTANCING
    cp = instanceMatrix * cp;
  #endif
    cp = modelMatrix * cp; vCMuv = (cp.xz + uCMX.xy) * uCMX.z; }`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D uCM;\nuniform vec2 uCMK;\nvarying vec2 vCMuv;')
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
  { vec3 cm = texture2D(uCM, vCMuv).rgb;
    float far = smoothstep(30., 44., length(vViewPosition));
    float ft = mix(1., cm.r * mix(cm.b, 1., far), uCMK.x), sd = mix(1., cm.g, uCMK.y);
    float ao = ft * sd;
    // ánh sáng trời (gián tiếp) tối pha tím xanh; nắng trực tiếp bị tán che nhiều, chân vật che ít hơn
    reflectedLight.indirectDiffuse *= mix(vec3(.5, .5, .68), vec3(1.), ao);
    reflectedLight.directDiffuse *= mix(${o.grass ? '.32' : '.38'}, 1., sd) * mix(.55, 1., ft); }`);
  };
  mat.customProgramCacheKey = () => key() + '|cm' + (o.inst ? 'i' : '') + (o.grass ? 'g' : '');
  mat.needsUpdate = true;
  return mat;
}
