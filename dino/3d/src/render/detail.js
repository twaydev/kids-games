// detail.js - chi tiết bề mặt cho v2 mà không tốn thêm draw call.
// - microDetail: vân nhiễu theo toạ độ thế giới (2 tầng: mảng lớn + hạt nhỏ) nhân vào màu, và làm lệch pháp tuyến
//   nhẹ ở mức Cao. Dùng chung cho mặt đất và cảnh tĩnh đã gộp, nên không có vân lặp ô và không cần UV.
// - waterMat: nước có sóng (normal map sinh bằng canvas, trượt theo 2 hướng) và màu đậm dần theo góc nhìn.
// - tick(t): cập nhật thời gian cho nước. Gọi mỗi khung hình.
import * as THREE from 'three';

const uTime = { value: 0 };

// Nhiễu giá trị 3D rẻ (hash + nội suy), đủ cho vân bề mặt phong cách cartoon.
const NOISE = /* glsl */`
float v2h(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float v2n(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
  return mix(mix(mix(v2h(i),v2h(i+vec3(1,0,0)),f.x),mix(v2h(i+vec3(0,1,0)),v2h(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(v2h(i+vec3(0,0,1)),v2h(i+vec3(1,0,1)),f.x),mix(v2h(i+vec3(0,1,1)),v2h(i+vec3(1,1,1)),f.x),f.y),f.z);}
`;

/**
 * Thêm vân bề mặt theo toạ độ thế giới vào một MeshStandardMaterial.
 * @param {THREE.MeshStandardMaterial} mat
 * @param {{macro?:number, micro?:number, scale?:number, bump?:number}} o
 *   macro: độ đậm mảng lớn (0..1), micro: độ đậm hạt nhỏ, scale: số hạt mỗi mét, bump: độ lệch pháp tuyến (0 = tắt)
 */
export function microDetail(mat, o = {}) {
  const macro = o.macro ?? 0.12, micro = o.micro ?? 0.1, scale = o.scale ?? 2.2, bump = o.bump ?? 0;
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh, r) => {
    if (prev) prev(sh, r);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vV2W;')
      .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
  { vec4 v2p=vec4(transformed,1.);
  #ifdef USE_INSTANCING
    v2p=instanceMatrix*v2p;
  #endif
    vV2W=(modelMatrix*v2p).xyz; }`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vV2W;\n' + NOISE)
      .replace('#include <color_fragment>', `#include <color_fragment>
  float v2m=v2n(vV2W*.13)*.65+v2n(vV2W*.41)*.35;
  float v2g=v2n(vV2W*${scale.toFixed(3)});
  diffuseColor.rgb*=1.+(v2m-.5)*${(macro * 2).toFixed(3)}+(v2g-.5)*${(micro * 2).toFixed(3)};`);
    if (bump > 0) sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
  { float e=${(0.5 / scale).toFixed(4)}; vec3 p=vV2W*${scale.toFixed(3)};
    float c0=v2n(p), cx=v2n(p+vec3(e*${scale.toFixed(3)},0.,0.)), cz=v2n(p+vec3(0.,0.,e*${scale.toFixed(3)}));
    vec3 g=vec3(cx-c0,0.,cz-c0)*${bump.toFixed(3)};
    normal=normalize(normal-(viewMatrix*vec4(g,0.)).xyz); }`);
  };
  mat.customProgramCacheKey = () => 'v2md' + macro + micro + scale + bump;
  mat.needsUpdate = true;
  return mat;
}

let WATER_N = null;
/** Normal map sóng nước, sinh một lần (canvas 256, lặp liền mạch). */
function waterNormals() {
  if (WATER_N) return WATER_N;
  const S = 256, h = new Float32Array(S * S);
  // Tổng vài sóng sin theo hướng nguyên để lặp liền mạch
  const W = [[1, 2, .5], [3, -1, .3], [-2, 3, .25], [5, 4, .12], [-6, 1, .1], [7, -5, .07]];
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    let v = 0; for (const [a, b, k] of W) v += k * Math.sin(2 * Math.PI * (a * x + b * y) / S + a * 1.7);
    h[y * S + x] = v;
  }
  const cv = document.createElement('canvas'); cv.width = cv.height = S;
  const cx = cv.getContext('2d'), im = cx.createImageData(S, S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const dx = h[y * S + (x + 1) % S] - h[y * S + (x + S - 1) % S], dy = h[((y + 1) % S) * S + x] - h[((y + S - 1) % S) * S + x];
    const n = new THREE.Vector3(-dx * 2.2, -dy * 2.2, 1).normalize(), i = (y * S + x) * 4;
    im.data[i] = (n.x * .5 + .5) * 255; im.data[i + 1] = (n.y * .5 + .5) * 255; im.data[i + 2] = (n.z * .5 + .5) * 255; im.data[i + 3] = 255;
  }
  cx.putImageData(im, 0, 0);
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.NoColorSpace;
  return (WATER_N = t);
}

const WATERS = [];
/**
 * Nước có sóng: dùng lại vật liệu nước của v1 (màu, độ trong) và thêm normal map trượt + màu đậm ở giữa, nhạt ở mép
 * theo góc nhìn. size: kích thước mặt nước (m) để đặt mật độ sóng.
 */
export function waterMat(mat, size = 14, o = {}) {
  const n = waterNormals().clone(); n.needsUpdate = true;
  const rep = size / (o.tile ?? 5);
  n.repeat.set(rep, rep);
  mat.normalMap = n; mat.normalScale = new THREE.Vector2(o.strength ?? .55, o.strength ?? .55);
  mat.roughness = Math.min(mat.roughness, .12);
  const deep = new THREE.Color(o.deep ?? 0x0f5e8c);
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh, r) => {
    if (prev) prev(sh, r);
    sh.uniforms.uV2T = uTime; sh.uniforms.uV2Rep = { value: rep }; sh.uniforms.uDeep = { value: deep };
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uV2T; uniform float uV2Rep; uniform vec3 uDeep;')
      // 2 lớp sóng trượt ngược nhau: mặt nước không bao giờ đứng yên
      .replace('#include <normal_fragment_maps>', `
  { vec2 uv=vNormalMapUv;
    vec3 a=texture2D(normalMap,uv+vec2(uV2T*.018,uV2T*.011)).xyz*2.-1.;
    vec3 b=texture2D(normalMap,uv*1.7+vec2(-uV2T*.013,uV2T*.021)).xyz*2.-1.;
    vec3 mapN=normalize(vec3((a.xy+b.xy)*normalScale,a.z*b.z));
    normal=normalize(tbn*mapN); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
  { float f=clamp(dot(normalize(vViewPosition),vec3(0.,0.,1.)),0.,1.); diffuseColor.rgb=mix(diffuseColor.rgb,uDeep,f*.45); }`);
  };
  mat.customProgramCacheKey = () => 'v2water' + rep;
  mat.needsUpdate = true;
  WATERS.push(mat); if (WATERS.length > 24) WATERS.shift(); // đổi chương tại chỗ: không giữ mãi nước của các đảo cũ
  return mat;
}

/** Gọi mỗi khung hình với thời gian (giây). */
export function tick(t) { uTime.value = t; }
