// island.js - đảo nhiệt đới cho bản thử: địa hình, nước, bầu trời, mây, núi lửa, cây cối.
// Cây tròn, cây thông, cụm đá lấy từ kit của 3dviz-pro-max; cây dừa và hoa là đồ tự dựng.
// Mọi thứ tĩnh được gộp bằng bakeStatic() để cả đảo chỉ tốn vài draw call.
import { THREE, materialFor, seeded, scatterInstances, part } from '../../lib/skill/kit-core.js';
import { create as treeRound } from '../../lib/skill/nature/tree-round.js';
import { create as treeConifer } from '../../lib/skill/nature/tree-conifer.js';
import { create as rocks } from '../../lib/skill/nature/rock-cluster.js';
import { bakeStatic } from '../render/bake.js';
import { frondGeometry, grassField, bush, flower, smoke } from './detail.js';

export const R = 15;                      // bán kính đảo (m)
const PLATEAU = 0.55;                     // độ cao bãi cỏ giữa đảo

function smooth(a, b, x) { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }
function noise(x, z) {
  return Math.sin(x * 0.35 + 1.3) * Math.cos(z * 0.31 - 0.4) * 0.5 +
         Math.sin(x * 0.9 - z * 0.7) * 0.18 + Math.cos(x * 1.7 + z * 1.3) * 0.06;
}

/** Độ cao mặt đất tại (x, z): bãi cỏ phẳng ở giữa, đồi ở rìa sau, bờ cát dốc xuống nước. */
export function heightAt(x, z) {
  const d = Math.hypot(x, z * 1.15) / R;
  const shore = 1 - smooth(0.78, 1.05, d);                 // 1 trên đảo, 0 ngoài biển
  const hills = Math.max(0, noise(x, z)) * 1.6 * smooth(0.35, 0.7, d) * (1 - smooth(0.8, 0.95, d));
  return -0.9 + (PLATEAU + 0.9) * shore + hills * shore + noise(x * 2, z * 2) * 0.04;
}

function terrain(lowQuality) {
  const seg = lowQuality ? 70 : 110;
  const g = new THREE.PlaneGeometry(R * 2.6, R * 2.6, seg, seg);
  g.rotateX(-Math.PI / 2);
  const pos = g.attributes.position, colors = new Float32Array(pos.count * 3);
  const sand = new THREE.Color('#f4d58d'), wet = new THREE.Color('#d9b26a'),
        grass = new THREE.Color('#8fd16a'), hill = new THREE.Color('#5fae58'), c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i), y = heightAt(x, z);
    pos.setY(i, y);
    if (y < 0.05) c.copy(wet); else if (y < 0.32) c.copy(sand);
    else c.copy(grass).lerp(hill, smooth(0.6, 1.5, y));
    const v = noise(x * 1.7 + 3, z * 1.9 - 1);         // mảng cỏ đậm nhạt, cát gợn
    c.offsetHSL(y < 0.32 ? 0 : v * 0.02, 0, v * (y < 0.32 ? 0.03 : 0.06));
    colors.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }));
  m.receiveShadow = true;
  return m;
}

/** Nước: một mặt phẳng, sóng nhẹ trong vertex shader (rẻ, không cần texture). */
function water() {
  const g = new THREE.PlaneGeometry(220, 220, 90, 90); g.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.3, transparent: true, opacity: 0.9 });
  const uTime = { value: 0 };
  // nước nông xanh ngọc sát bờ, xa ra thì sâu dần; hai vòng bọt sóng vỗ vào bờ
  mat.onBeforeCompile = sh => {
    sh.uniforms.uTime = uTime; sh.uniforms.uR = { value: R };
    sh.vertexShader = 'uniform float uTime;\nvarying vec3 vW;\n' + sh.vertexShader.replace('#include <begin_vertex>',
      `#include <begin_vertex>
      transformed.y += sin(position.x*0.45+uTime*1.2)*0.05 + cos(position.z*0.5+uTime)*0.04;
      vW = (modelMatrix * vec4(transformed, 1.0)).xyz;`);
    sh.fragmentShader = 'uniform float uTime;\nuniform float uR;\nvarying vec3 vW;\n' + sh.fragmentShader.replace('#include <color_fragment>',
      `#include <color_fragment>
      float d = length(vec2(vW.x, vW.z * 1.15)) / uR;
      vec3 shallow = vec3(0.30, 0.86, 0.80), deep = vec3(0.05, 0.42, 0.66);
      diffuseColor.rgb = mix(shallow, deep, smoothstep(0.92, 1.7, d));
      float ang = atan(vW.z, vW.x);
      float w1 = 0.935 + 0.012 * sin(uTime * 1.4 + ang * 7.0);
      float w2 = 0.985 + 0.05 * fract(uTime * 0.12) + 0.01 * sin(ang * 11.0 - uTime);
      float foam = smoothstep(0.018, 0.0, abs(d - w1)) + 0.6 * (1.0 - fract(uTime * 0.12)) * smoothstep(0.012, 0.0, abs(d - w2));
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0), clamp(foam, 0.0, 1.0) * 0.9);`);
  };
  const m = new THREE.Mesh(g, mat); m.receiveShadow = true;
  return { mesh: m, uTime };
}

/** Bầu trời gradient theo style-cartoon: đỉnh #8fd3f4, chân trời #fdf6e3. */
function sky() {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color('#8fd3f4') }, bottom: { value: new THREE.Color('#fdf6e3') } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'uniform vec3 top; uniform vec3 bottom; varying vec3 vP; void main(){ float h = smoothstep(-0.05, 0.55, vP.y); gl_FragColor = vec4(mix(bottom, top, h), 1.); }',
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(300, 24, 12), mat); m.name = 'sky';
  return m;
}

const FROND = frondGeometry();
const LEAF = new THREE.MeshStandardMaterial({ color: '#4fb86a', roughness: 0.8, side: THREE.DoubleSide });
function palm(random) {
  const g = new THREE.Group();
  const bark = materialFor('#b98a5a', { roughness: 0.85 }), ring = materialFor('#9c7046', { roughness: 0.9 });
  const leaf = LEAF;
  const nut = materialFor('#7a5232', { roughness: 0.7 });
  const H = 3 + random() * 1.2, bend = 0.25 + random() * 0.2, n = 7;
  let x = 0, y = 0;
  for (let i = 0; i < n; i++) {
    const t = i / n, h = H / n, a = bend * t * 1.6, r0 = 0.15 - t * 0.06, r1 = 0.15 - (t + 1 / n) * 0.06;
    g.add(part(new THREE.CylinderGeometry(r1, r0, h, 7), bark, [x + Math.sin(a) * h / 2, y + h / 2, 0], [0, 0, -a]));
    g.add(part(new THREE.CylinderGeometry(r1 * 1.15, r1 * 1.15, 0.06, 7), ring, [x + Math.sin(a) * h, y + h * Math.cos(a), 0], [0, 0, -a]));
    x += Math.sin(a) * h; y += h * Math.cos(a);
  }
  for (let i = 0; i < 8; i++) {                      // tàu lá có lá chét, rủ xuống quanh ngọn
    const a = (i / 8) * Math.PI * 2 + random() * 0.3;
    const m = part(FROND, leaf, [x, y, 0]);
    m.rotation.set(0, a, 0.15 + random() * 0.35, 'YXZ'); m.scale.setScalar(0.85 + random() * 0.3);
    g.add(m);
  }
  for (let i = 0; i < 3; i++) g.add(part(new THREE.SphereGeometry(0.11, 8, 6), nut, [x + Math.cos(i * 2.1) * 0.14, y - 0.12, Math.sin(i * 2.1) * 0.14]));
  return g;
}

function volcano() {
  const g = new THREE.Group();
  const cone = new THREE.CylinderGeometry(2.6, 9, 9, 14, 3, true); cone.translate(0, 4.5, 0);
  g.add(part(cone, materialFor('#8a6f63', { roughness: 0.95, flatShading: true })));
  g.position.set(-14, -1, -34);
  return g;
}

function cloud(random) {
  const g = new THREE.Group(), white = materialFor('#ffffff', { roughness: 0.95 });
  for (let i = 0; i < 5; i++) {
    const s = 1.2 + random() * 1.4;
    const m = part(new THREE.IcosahedronGeometry(s, 1), white, [i * 1.5 - 3, (random() - 0.3) * 0.8, random() - 0.5]);
    m.castShadow = false; g.add(m);
  }
  return g;
}

/** Dựng cả đảo. `low` = điện thoại yếu: ít cây hơn, lưới thô hơn. */
export function buildIsland(scene, { low = false } = {}) {
  const random = seeded(7);
  scene.add(sky());
  scene.add(terrain(low));
  const w = water(); scene.add(w.mesh);

  const props = new THREE.Group();
  const spot = (minD, maxD, tries = 40) => {           // chỗ trống, tránh lối đi giữa đảo
    for (let t = 0; t < tries; t++) {
      const a = random() * Math.PI * 2, d = R * (minD + random() * (maxD - minD));
      const x = Math.cos(a) * d, z = Math.sin(a) * d / 1.15;
      if (Math.hypot(x, z) > 5.5 && heightAt(x, z) > 0.35) return [x, heightAt(x, z), z];
    }
    return null;
  };
  const place = (obj, p, s = 1) => { obj.position.set(...p); obj.rotation.y = random() * 6.28; obj.scale.setScalar(s); props.add(obj); };
  const nPalm = low ? 7 : 12, nRound = low ? 5 : 9, nPine = low ? 3 : 6, nRock = low ? 4 : 7;
  for (let i = 0; i < nPalm; i++) { const p = spot(0.62, 0.8); if (p) place(palm(random), p); }
  for (let i = 0; i < nRound; i++) {
    const p = spot(0.4, 0.75);
    if (p) place(treeRound({ seed: 11 + i, height: 2.8 + random(), leaf: ['#6cc24a', '#86cf5a', '#5fb84f'][i % 3] }).group, p);
  }
  for (let i = 0; i < nPine; i++) { const p = spot(0.45, 0.7); if (p && p[1] > 0.9) place(treeConifer({ seed: 31 + i, height: 3.6 }).group, p); }
  for (let i = 0; i < nRock; i++) { const p = spot(0.4, 0.85); if (p) place(rocks({ seed: 51 + i, count: 5, rock: '#a39a8f' }).group, p, 0.8); }

  // hoa: một trường instanced, màu rực (60-85% bão hoà cho điểm nhấn)
  const cols = ['#ff6b6b', '#ffd166', '#ff9de2', '#ffffff', '#b99cff'];
  const nPatch = low ? 12 : 24;                          // hoa mọc thành khóm, có cuống và cánh
  for (let i = 0; i < nPatch; i++) {
    const p = spot(0.3, 0.75, 10); if (!p) continue;
    const col = cols[i % cols.length], n = 5 + Math.floor(random() * 4);
    for (let k = 0; k < n; k++) {
      const x = p[0] + (random() - 0.5) * 1.1, z = p[2] + (random() - 0.5) * 1.1;
      const f = flower(col, random); f.position.set(x, heightAt(x, z), z); f.rotation.y = random() * 6.28; props.add(f);
    }
  }
  for (let i = 0; i < (low ? 6 : 12); i++) { const p = spot(0.35, 0.8); if (p) place(bush(random, 0.8 + random() * 0.5), p); }
  // đá ven bờ: cụm đá kit đặt trên mép cát
  for (let i = 0; i < (low ? 4 : 8); i++) {
    const a = random() * Math.PI * 2, d = R * (0.84 + random() * 0.05);
    const x = Math.cos(a) * d, z = Math.sin(a) * d / 1.15;
    place(rocks({ seed: 71 + i, count: 4, rock: '#9d958b' }).group, [x, heightAt(x, z), z], 0.6 + random() * 0.4);
  }
  props.add(volcano());
  scene.add(props);
  props.updateMatrixWorld(true);
  const baked = bakeStatic(props);
  scene.remove(props);
  scene.add(baked);
  // lava phát sáng không gộp được với vật liệu khác: giữ riêng
  const lava = new THREE.Mesh(new THREE.CylinderGeometry(2.45, 2.6, 0.4, 14),
    materialFor('#ff7a3d', { roughness: 0.6, emissive: '#ff5a1f', emissiveIntensity: 0.9 }));
  lava.position.set(-14, 8.0, -34); scene.add(lava);

  // cỏ: một InstancedMesh, ngọn cỏ lay trong gió
  const tufts = [];
  for (let i = 0; tufts.length < (low ? 700 : 2400) && i < 20000; i++) {
    const x = (random() - 0.5) * R * 2, z = (random() - 0.5) * R * 2 / 1.15, y = heightAt(x, z);
    if (y > 0.42) tufts.push([x, y, z, 0.8 + random() * 0.7, random() * 6.28, random() - 0.5]);
  }
  scene.add(grassField(tufts, w.uTime));
  const puffSmoke = smoke(scene, [-14, 8.3, -34], low ? 3 : 6);

  const clouds = [];
  for (let i = 0; i < (low ? 3 : 5); i++) {
    const c = bakeStatic(cloud(random));
    c.position.set(-40 + i * 20 + random() * 8, 14 + random() * 5, -30 - random() * 20);
    c.children.forEach(m => { m.castShadow = false; });
    scene.add(c); clouds.push(c);
  }

  return {
    update(dt, t) {
      w.uTime.value = t;
      puffSmoke(dt);
      for (const c of clouds) { c.position.x += dt * 0.6; if (c.position.x > 60) c.position.x = -60; }
    },
  };
}
