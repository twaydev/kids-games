// outline.js - nét viền hoạt hình quanh khủng long, KHÔNG thêm draw call.
// Kỹ thuật "vỏ lộn ngược" (inverted hull) nhưng gộp ngay vào hình của từng khối:
//  - mỗi khối đủ to được nhân đôi hình, bản sao lật chiều mặt (chỉ thấy mặt sau) và mang cờ ol = 1;
//  - shader đẩy bản sao ra ngoài theo pháp tuyến mượt, tính trên màn hình (nét dày đều tính bằng điểm ảnh,
//    mỏng dần khi con vật ở xa), rồi tô màu tối cùng tông với khối đó thay cho ánh sáng.
// Vì vỏ nằm chung geometry và chung vật liệu với khối gốc, compactRig gộp như cũ: số draw call giữ nguyên,
// chỉ số tam giác của khủng long tăng (khối nhỏ như mắt, đốm, móng không có viền).
// Game gọi outline(nhóm khủng long) sau farLod, trước compactRig; setSize(w, h) khi đổi cỡ màn hình.
import * as THREE from 'three';

// uOlS: độ dày nét (đơn vị NDC theo x, y); uOlF: khoảng cách (m) bắt đầu mỏng dần
const U = { uOlS: { value: new THREE.Vector2(.005, .005) }, uOlF: { value: 16 } };
let PX = 1.4;

/** Cỡ vùng vẽ (điểm ảnh CSS) để nét dày đúng PX điểm ảnh. px: độ dày mong muốn. */
export function setSize(w, h, px = PX) { PX = px; U.uOlS.value.set(2 * px / Math.max(1, w), 2 * px / Math.max(1, h)); }

/** Gắn shader viền vào một vật liệu (dùng chung được: khối không có cờ ol vẫn vẽ như cũ). */
export function patch(mat) {
  if (mat.userData.olPatched) return mat;
  mat.userData.olPatched = 1; mat.userData.ol = 1;
  const prev = mat.onBeforeCompile, key = mat.customProgramCacheKey ? mat.customProgramCacheKey.bind(mat) : () => '';
  mat.onBeforeCompile = (sh, r) => {
    if (prev) prev(sh, r);
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float ol;\nuniform vec2 uOlS;\nuniform float uOlF;\nvarying float vOl;')
      .replace('#include <project_vertex>', `#include <project_vertex>
  vOl = ol;
  // vỏ ở xa (nét đã mỏng gần như không thấy): đẩy ra ngoài vùng vẽ để máy bỏ luôn, không tốn công tô
  if (ol > .5 && gl_Position.w > uOlF * 2.5) gl_Position = vec4(0., 0., 2., 1.);
  else if (ol > .5) {
    vec3 on = normalMatrix * objectNormal; float ln = length(on);
    vec2 cd = (projectionMatrix * vec4(on / max(ln, 1e-4), 0.)).xy;
    float l = length(cd);
    if (ln > 1e-4 && l > 1e-4 && gl_Position.w > .05) gl_Position.xy += cd / l * uOlS * gl_Position.w * min(1., uOlF / max(gl_Position.w, 1.));
  }`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vOl;')
      // nét màu sẫm cùng tông với khối (không đen tuyền, nhạt vừa phải), không nhận ánh sáng
      .replace('#include <opaque_fragment>', `#include <opaque_fragment>
  if (vOl > .5) gl_FragColor.rgb = diffuseColor.rgb * .42 + vec3(.035, .024, .018);`);
  };
  mat.customProgramCacheKey = () => key() + '|ol';
  mat.needsUpdate = true;
  return mat;
}

/** Vật liệu bóng đổ cho khối có viền: bỏ hẳn phần vỏ (vỏ không cần đổ bóng, vẽ thêm vào bản đồ bóng rất tốn). */
export const DEPTH = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
DEPTH.onBeforeCompile = sh => {
  sh.vertexShader = sh.vertexShader
    .replace('#include <common>', '#include <common>\nattribute float ol;')
    .replace('#include <project_vertex>', '#include <project_vertex>\n  if (ol > .5) gl_Position = vec4(0., 0., 2., 1.);');
};
DEPTH.customProgramCacheKey = () => 'ol-depth';

const OLM = new WeakMap();
/** Bản vật liệu có viền của một vật liệu gốc. Dùng chung màu (Color) với vật liệu gốc nên game đổi màu
 *  (khủng long mệt xám dần, đổi màu da) vẫn thấy ngay. */
function olMat(src) {
  if (src.userData.olPatched) return src;
  let m = OLM.get(src);
  if (!m) {
    m = src.clone(); m.color = src.color; if (src.emissive) m.emissive = src.emissive;
    patch(m); OLM.set(src, m);
  }
  return m;
}

const GEO = new WeakMap();
/** Geometry kèm vỏ: bản gốc (ol = 0) + bản sao lật mặt, pháp tuyến mượt (ol = 1). hull = false: chỉ thêm cờ 0.
 *  Giữ nguyên kiểu có chỉ số (index) nếu bản gốc có: không nhân số đỉnh phải xử lý lên (máy vẽ bằng CPU rất nhạy chỗ này). */
function withHull(geo, hull) {
  const c = GEO.get(geo); if (c && c[hull ? 1 : 0]) return c[hull ? 1 : 0];
  const g = geo.clone();
  if (!g.attributes.normal) g.computeVertexNormals();
  const n = g.attributes.position.count;
  let out;
  if (!hull) {
    out = g; out.setAttribute('ol', new THREE.BufferAttribute(new Float32Array(n), 1));
  } else {
    // pháp tuyến mượt: gom các đỉnh trùng vị trí (khối góc cạnh không bị hở nét ở cạnh sắc)
    const P = g.attributes.position.array, N = g.attributes.normal.array, acc = new Map(), sm = new Float32Array(n * 3);
    const key = i => `${P[i * 3].toFixed(3)},${P[i * 3 + 1].toFixed(3)},${P[i * 3 + 2].toFixed(3)}`;
    for (let i = 0; i < n; i++) { const k = key(i), a = acc.get(k) || [0, 0, 0]; a[0] += N[i * 3]; a[1] += N[i * 3 + 1]; a[2] += N[i * 3 + 2]; acc.set(k, a); }
    for (let i = 0; i < n; i++) {
      const a = acc.get(key(i)), l = Math.hypot(a[0], a[1], a[2]);
      // pháp tuyến triệt nhau (mặt mỏng hai lớp): dùng pháp tuyến gốc, không để vector 0 (NaN trong shader)
      if (l < .15) { const m = Math.hypot(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]); if (m > 1e-6) { sm[i * 3] = N[i * 3] / m; sm[i * 3 + 1] = N[i * 3 + 1] / m; sm[i * 3 + 2] = N[i * 3 + 2] / m; } else sm[i * 3 + 1] = 1; }
      else { sm[i * 3] = a[0] / l; sm[i * 3 + 1] = a[1] / l; sm[i * 3 + 2] = a[2] / l; }
    }
    out = new THREE.BufferGeometry();
    // đỉnh: bản gốc rồi bản sao (bản sao dùng pháp tuyến mượt)
    for (const name of Object.keys(g.attributes)) {
      const a = g.attributes[name], s = a.itemSize, src = a.array, dst = new src.constructor(n * 2 * s);
      dst.set(src, 0); dst.set(name === 'normal' ? sm : src.subarray(0, n * s), n * s);
      out.setAttribute(name, new THREE.BufferAttribute(dst, s, a.normalized));
    }
    // mặt: bản sao đảo thứ tự đỉnh 2 và 3 của mỗi tam giác (lật mặt)
    const I = g.index ? g.index.array : null, m = I ? I.length : n, idx = new (n * 2 > 65535 ? Uint32Array : Uint16Array)(m * 2);
    for (let t = 0; t < m; t += 3) {
      const a = I ? I[t] : t, b = I ? I[t + 1] : t + 1, d = I ? I[t + 2] : t + 2;
      idx[t] = a; idx[t + 1] = b; idx[t + 2] = d;
      idx[m + t] = a + n; idx[m + t + 1] = d + n; idx[m + t + 2] = b + n;
    }
    out.setIndex(new THREE.BufferAttribute(idx, 1));
    const ol = new Float32Array(n * 2); ol.fill(1, n);
    out.setAttribute('ol', new THREE.BufferAttribute(ol, 1));
    g.dispose();
  }
  out.computeBoundingSphere(); out.computeBoundingBox();
  GEO.set(geo, Object.assign(c || [], { [hull ? 1 : 0]: out }));
  return out;
}

const _s = new THREE.Vector3(), _r = new THREE.Vector3();
/**
 * Thêm viền cho mọi khối đặc trong root (khủng long). o.min: bán kính tối thiểu (m, tính theo tỉ lệ của root)
 * để có viền; khối nhỏ hơn (mắt, đốm, răng, móng) và khối không đổ bóng (đốm dán, má hồng) chỉ đổi vật liệu.
 * o.skip: mesh không đụng tới (bản LOD xa).
 */
export function outline(root, o = {}) {
  const min = o.min ?? .2, skip = o.skip || null;
  root.updateMatrixWorld(true); root.getWorldScale(_r);
  const rs = Math.max(1e-6, (_r.x + _r.y + _r.z) / 3);
  root.traverse(m => {
    if (!m.isMesh || m.isInstancedMesh || m === skip || Array.isArray(m.material)) return;
    const mt = m.material;
    if (!mt || mt.transparent || !mt.isMeshStandardMaterial || !m.geometry.attributes.position) return;
    if (m.geometry.attributes.ol) { m.material = olMat(mt); m.customDepthMaterial = DEPTH; return; } // đã có vỏ (gọi lại sau khi đổi vật liệu)
    if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere();
    m.getWorldScale(_s);
    const rad = m.geometry.boundingSphere.radius * Math.min(_s.x, _s.y, _s.z) / rs;
    // vật liệu hai mặt (cánh màng, lá) không có viền: vỏ sẽ phủ kín cả mặt trước
    const hull = m.castShadow !== false && !m.userData.noOl && rad >= min && mt.side === THREE.FrontSide;
    m.geometry = withHull(m.geometry, hull);
    m.material = olMat(mt);
    m.customDepthMaterial = DEPTH;
  });
  return root;
}
