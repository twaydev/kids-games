// scenic.js - khung cảnh kiểu tranh vẽ tay (ảnh mẫu Tung gửi 18/12): trời xanh có mây, nắng vàng ấm, xa mờ xanh,
// tán cây xù mềm (cây xanh xen cây lá cam), đá xám xanh có rêu, đường đất, nấm và hoa gần máy, góc máy thấp hơn.
// Chỉ bật ở chương 1. Xem bản cũ để so: thêm ?look=old vào địa chỉ.
// Không thêm draw call cho cây, đá, trời (chỉ đổi màu đỉnh, pháp tuyến, shader); nấm thêm một InstancedMesh mỗi ô 32 m.
import * as THREE from 'three';

const OLD = (() => { try { return new URLSearchParams(location.search).get('look') === 'old'; } catch (e) { return false; } })();
let on = false;

/** Mọi con số "nhìn" của khung cảnh này ở một chỗ (màu viết theo sRGB như trên màn hình). */
export const SCENE = {
  sky: { zenith: '#4f9de0', mid: '#a4d4f2', horizon: '#e9f4f4' },
  fog: '#d4eaf4',
  exposure: 1.15,
  sun: { color: '#ffe2a6', intensity: 3.7, elevationDeg: 40, azimuthDeg: 320 },
  fill: { sky: '#c4e2ff', ground: '#7d6b3c', intensity: 1.2 },
  environmentIntensity: 0.45,
  ground: { a: '#a6cc52', b: '#6f9c36', path: '#c9a66b' },
  grass: { hue: 0.2, hueJitter: 0.07, sat: 0.62, light: 0.33, lightJitter: 0.15 },
  flowers: [0xff8a6b, 0xffa63d, 0xffd84a, 0xfff3e0, 0xff9cb3],
  leafGreen: ['#86bd3c', '#9bc944', '#72ad35', '#8fc24a'],
  leafAutumn: ['#f08a2c', '#e8652b', '#f6a83a', '#ee7a2e'],
  autumnShare: 0.34,
  rock: '#8d968c', moss: '#86a557',
  pitch: { high: 0.4, low: 0.66 }, // góc máy (rad); bản cũ .5 / .88
};

/** Gọi một lần sau khi biết chương: bật khung cảnh mới cho chương 1 (trừ khi có ?look=old). */
export function enable(yes) { on = !!yes && !OLD; return on; }
export function isOn() { return on; }

// ---------- Bầu trời: dải màu + mây bông + vệt mây mỏng + quầng nắng ----------
export const SKY_FRAG = /* glsl */`
uniform vec3 top,mid,bot,sunD;uniform float uT;varying vec3 vP;
float sh(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float sn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(sh(i),sh(i+vec2(1,0)),f.x),mix(sh(i+vec2(0,1)),sh(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*sn(p);p=p*2.03+vec2(1.7,9.2);a*=.5;}return s;}
void main(){vec3 d=normalize(vP);float h=d.y;
  vec3 c=h>0.?mix(mid,top,pow(h,.6)):mix(mid,bot,min(1.,-h*5.));
  if(h>0.){vec2 uv=d.xz/(h+.12),w=vec2(uT*.006,uT*.002);
    float n=fb(uv*.85+w),n2=fb(uv*.85+w+vec2(.05,.05));
    float cov=smoothstep(.5,.76,n)*smoothstep(.0,.16,h)*(1.-.55*smoothstep(.5,.95,h));
    vec3 cc=mix(vec3(.6,.68,.84),vec3(1.,.985,.95),clamp((n-n2)*7.+.65,0.,1.));
    c=mix(c,cc,cov*.95);
    vec2 sw=mat2(.8,-.6,.6,.8)*uv;float s=fb(vec2(sw.x*.3,sw.y*2.6)+w*1.6);
    c=mix(c,vec3(1.),smoothstep(.56,.84,s)*smoothstep(.12,.45,h)*(1.-cov)*.5);}
  float sd=max(dot(d,sunD),0.);c+=vec3(1.,.88,.66)*(pow(sd,5.)*.16+pow(sd,70.)*.4);
  gl_FragColor=vec4(c,1.);
  #include <colorspace_fragment>
}`;

/** Đổi shader bầu trời của game sang trời có mây. uT: đồng hồ dùng chung với cỏ (mây trôi chậm). */
export function sky(mesh, sunDir, uT) {
  const m = mesh.material, U = m.uniforms;
  U.top.value.set(SCENE.sky.zenith); U.mid.value.set(SCENE.sky.mid); U.bot.value.set(SCENE.sky.horizon);
  U.sunD = { value: sunDir.clone().normalize() };
  U.uT = uT || { value: 0 };
  m.fragmentShader = SKY_FRAG;
  m.needsUpdate = true;
}

// ---------- Màu theo vị trí (không dùng rnd() của game, để vị trí mọi thứ vẫn y như cũ) ----------
const hash = (x, z, k = 0) => { const s = Math.sin(x * 12.9898 + z * 78.233 + k * 37.719) * 43758.5453; return s - Math.floor(s); };

/** Màu lá cho cây tán tròn ở (x, z): phần lớn xanh vàng, khoảng 1/3 lá cam mùa thu. */
export function leaf(x, z) {
  const h = hash(x, z, 1), L = h < SCENE.autumnShare ? SCENE.leafAutumn : SCENE.leafGreen;
  return new THREE.Color(L[Math.floor(hash(x, z, 2) * L.length)]).getHex();
}

/** Màu đất: xanh vàng ấm, có vệt đường đất uốn lượn. c: THREE.Color sẽ bị ghi đè. */
const GA = new THREE.Color(SCENE.ground.a), GB = new THREE.Color(SCENE.ground.b), GP = new THREE.Color(SCENE.ground.path);
/** Độ "đường đất" tại (x, z): 1 ở giữa lối mòn, 0 ngoài lối. Dùng cho màu đất và để lát đá trên lối. */
export function pathAt(x, z) {
  const p = Math.abs(Math.sin(x * 0.045 + Math.sin(z * 0.037) * 2.4 + Math.cos(x * 0.02) * 1.3));
  const q = Math.abs(Math.sin(z * 0.05 + Math.sin(x * 0.031) * 2.1));
  return Math.max(1 - Math.min(1, p / 0.07), 1 - Math.min(1, q / 0.05)) * (Math.hypot(x, z) > 7 ? 1 : 0);
}

export function ground(c, x, z, jitter) {
  c.copy(GA).lerp(GB, Math.min(1, Math.max(0, 0.5 + 0.5 * Math.sin(x * 0.21 + Math.cos(z * 0.17) * 2) * Math.cos(z * 0.19) + jitter)));
  const t = pathAt(x, z);
  if (t > 0) c.lerp(GP, t * t * (3 - 2 * t) * 0.85);
  return c;
}

// ---------- Tán cây xù: pháp tuyến hướng ra ngoài tâm tán (ánh sáng mềm như một khối bông), màu đậm trong, sáng ngọn ----------
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _n = new THREE.Vector3(), _col = new THREE.Color();
const BARK = new THREE.Color('#7a6149');
export function fluffCanopy(geo, leafHex) {
  const P = geo.attributes.position, N = geo.attributes.normal, C = geo.attributes.color;
  if (!P || !N || !C) return geo;
  const L = new THREE.Color(leafHex), isLeaf = new Uint8Array(P.count);
  let cnt = 0, minY = 1e9, maxY = -1e9; const ctr = new THREE.Vector3();
  for (let i = 0; i < P.count; i++) {
    _col.fromBufferAttribute(C, i);
    const dl = Math.abs(_col.r - L.r) + Math.abs(_col.g - L.g) + Math.abs(_col.b - L.b);
    const db = Math.abs(_col.r - BARK.r) + Math.abs(_col.g - BARK.g) + Math.abs(_col.b - BARK.b);
    if (dl < db) { isLeaf[i] = 1; cnt++; ctr.x += P.getX(i); ctr.y += P.getY(i); ctr.z += P.getZ(i); minY = Math.min(minY, P.getY(i)); maxY = Math.max(maxY, P.getY(i)); }
  }
  if (!cnt) return geo;
  ctr.divideScalar(cnt); ctr.y -= (maxY - minY) * 0.12; // tâm hơi thấp: mặt trên đón nắng nhiều hơn
  let R = 0;
  for (let i = 0; i < P.count; i++) if (isLeaf[i]) R = Math.max(R, _a.fromBufferAttribute(P, i).distanceTo(ctr));
  const H = Math.max(1e-3, maxY - minY);
  for (let i = 0; i < P.count; i++) {
    if (!isLeaf[i]) continue;
    _a.fromBufferAttribute(P, i); _n.fromBufferAttribute(N, i);
    _b.copy(_a).sub(ctr).normalize();
    _n.lerp(_b, 0.78).normalize(); N.setXYZ(i, _n.x, _n.y, _n.z);
    const t = (_a.y - minY) / H, r = _a.distanceTo(ctr) / (R || 1);
    _col.fromBufferAttribute(C, i).multiplyScalar((0.66 + 0.5 * Math.pow(t, 0.8)) * (0.78 + 0.22 * r));
    _col.r *= 1 + 0.06 * t; _col.b *= 1 - 0.12 * t; // ngọn ngả vàng nắng
    C.setXYZ(i, _col.r, _col.g, _col.b);
  }
  N.needsUpdate = true; C.needsUpdate = true;
  return geo;
}

// ---------- Đá: xám xanh, mặt hướng lên có rêu, chân đá đậm hơn ----------
const MOSS = new THREE.Color(SCENE.moss);
export function mossRock(geo) {
  const P = geo.attributes.position, N = geo.attributes.normal, C = geo.attributes.color;
  if (!P || !N || !C) return geo;
  let minY = 1e9, maxY = -1e9;
  for (let i = 0; i < P.count; i++) { const y = P.getY(i); minY = Math.min(minY, y); maxY = Math.max(maxY, y); }
  const H = Math.max(1e-3, maxY - minY);
  for (let i = 0; i < P.count; i++) {
    _col.fromBufferAttribute(C, i);
    const up = N.getY(i), t = (P.getY(i) - minY) / H;
    _col.multiplyScalar(0.72 + 0.38 * t);
    if (up > 0.5) _col.lerp(MOSS, Math.min(1, (up - 0.5) / 0.4) * 0.5 * (0.4 + 0.6 * t));
    C.setXYZ(i, _col.r, _col.g, _col.b);
  }
  C.needsUpdate = true;
  return geo;
}

// ---------- Nấm: hai cây nấm mũ cam trong một geometry (màu đỉnh), đặt bằng InstancedMesh theo ô ----------
export function mushroomGeo(lite) {
  const parts = [], add = (g, hex) => {
    g = g.index ? g.toNonIndexed() : g;
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3)); parts.push(g);
  };
  const seg = lite ? 5 : 7, ring = lite ? 2 : 3;
  for (const [x, z, s, cap] of [[0, 0, 1, '#f2a33a'], [0.2, 0.12, 0.7, '#f7c15a']]) {
    const st = new THREE.CylinderGeometry(0.04 * s, 0.06 * s, 0.24 * s, lite ? 4 : 5, 1, true); st.translate(x, 0.12 * s, z); add(st, '#f4e9d2');
    const cp = new THREE.SphereGeometry(0.17 * s, seg, ring, 0, Math.PI * 2, 0, Math.PI / 2); cp.scale(1, 0.55, 1); cp.translate(x, 0.22 * s, z); add(cp, cap);
  }
  let n = 0; parts.forEach(g => n += g.attributes.position.count);
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3); let o = 0;
  parts.forEach(g => { pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); col.set(g.attributes.color.array, o * 3); o += g.attributes.position.count; });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}
export const MUSH_MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0 });

// ---------- Viền tối nhẹ quanh khung hình (CSS, không tốn GPU) ----------
export function vignette(canvas) {
  if (!canvas || !canvas.parentNode || document.getElementById('v2vig')) return;
  const d = document.createElement('div'); d.id = 'v2vig';
  d.style.cssText = 'position:fixed;inset:0;pointer-events:none;background:radial-gradient(ellipse at 50% 45%,rgba(0,0,0,0) 58%,rgba(40,30,10,.26) 100%)';
  canvas.parentNode.insertBefore(d, canvas.nextSibling);
}
