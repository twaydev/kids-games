// island.js - đảo nhiệt đới cho bản thử: địa hình, nước, bầu trời, mây, núi lửa, cây cối.
// Cây tròn, cây thông, cụm đá lấy từ kit của 3dviz-pro-max; cây dừa và hoa là đồ tự dựng.
// Mọi thứ tĩnh được gộp bằng bakeStatic() để cả đảo chỉ tốn vài draw call.
import { THREE, materialFor, seeded, scatterInstances, part } from '../kits/kit-core.js';
import { create as treeRound } from '../kits/nature/tree-round.js';
import { create as treeConifer } from '../kits/nature/tree-conifer.js';
import { create as rocks } from '../kits/nature/rock-cluster.js';
import { bakeStatic } from './bake.js';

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
  const g = new THREE.PlaneGeometry(220, 220, 60, 60); g.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshStandardMaterial({ color: '#3cc6d6', roughness: 0.35, transparent: true, opacity: 0.88 });
  const uTime = { value: 0 };
  mat.onBeforeCompile = sh => {
    sh.uniforms.uTime = uTime;
    sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n transformed.y += sin(position.x*0.45+uTime*1.2)*0.05 + cos(position.z*0.5+uTime)*0.04;');
  };
  const m = new THREE.Mesh(g, mat); m.position.y = 0; m.receiveShadow = true;
  // viền bọt trắng quanh bờ
  const foam = new THREE.Mesh(new THREE.RingGeometry(R * 0.86, R * 0.93, 96, 1),
    new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.5, depthWrite: false }));
  foam.rotation.x = -Math.PI / 2; foam.scale.set(1, 1 / 1.15, 1); foam.position.y = 0.04;
  return { mesh: m, foam, uTime };
}

/** Bầu trời gradient theo style-cartoon: đỉnh #8fd3f4, chân trời #fdf6e3. */
function sky() {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color('#8fd3f4') }, bottom: { value: new THREE.Color('#fdf6e3') } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'uniform vec3 top; uniform vec3 bottom; varying vec3 vP; void main(){ float h = smoothstep(-0.05, 0.55, vP.y); gl_FragColor = vec4(mix(bottom, top, h), 1.); }',
  });
  return new THREE.Mesh(new THREE.SphereGeometry(300, 24, 12), mat);
}

function palm(random) {
  const g = new THREE.Group();
  const bark = materialFor('#b98a5a', { roughness: 0.85 }), ring = materialFor('#9c7046', { roughness: 0.9 });
  const leaf = materialFor('#4fb86a', { roughness: 0.8, flatShading: true });
  const nut = materialFor('#7a5232', { roughness: 0.7 });
  const H = 3 + random() * 1.2, bend = 0.25 + random() * 0.2, n = 7;
  let x = 0, y = 0;
  for (let i = 0; i < n; i++) {
    const t = i / n, h = H / n, a = bend * t * 1.6, r0 = 0.15 - t * 0.06, r1 = 0.15 - (t + 1 / n) * 0.06;
    g.add(part(new THREE.CylinderGeometry(r1, r0, h, 7), bark, [x + Math.sin(a) * h / 2, y + h / 2, 0], [0, 0, -a]));
    g.add(part(new THREE.CylinderGeometry(r1 * 1.15, r1 * 1.15, 0.06, 7), ring, [x + Math.sin(a) * h, y + h * Math.cos(a), 0], [0, 0, -a]));
    x += Math.sin(a) * h; y += h * Math.cos(a);
  }
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + random() * 0.3;
    const blade = new THREE.ConeGeometry(0.22, 1.45, 4); blade.scale(1, 1, 0.16);
    blade.translate(0, 0.72, 0);
    const m = part(blade, leaf, [x, y, 0]);
    m.rotation.set(0, a, 1.45 + random() * 0.35, 'YXZ');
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
  const w = water(); scene.add(w.mesh, w.foam);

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
  const flowers = [], cols = ['#ff6b6b', '#ffd166', '#ff9de2', '#ffffff', '#b99cff'];
  const nPatch = low ? 14 : 26;                          // hoa mọc thành khóm, không rải đều
  for (let i = 0; i < nPatch; i++) {
    const p = spot(0.3, 0.75, 10); if (!p) continue;
    const col = cols[i % cols.length], n = 6 + Math.floor(random() * 6);
    for (let k = 0; k < n; k++) {
      const x = p[0] + (random() - 0.5) * 1.2, z = p[2] + (random() - 0.5) * 1.2;
      flowers.push({ position: [x, heightAt(x, z) + 0.05, z], scale: 0.6 + random() * 0.5, hue: 0, color: col });
    }
  }
  const flowerGeo = new THREE.IcosahedronGeometry(0.08, 0);
  for (const col of cols) {
    const list = flowers.filter(f => f.color === col);
    const im = scatterInstances(flowerGeo, materialFor(col, { roughness: 0.7, flatShading: true }), list);
    im.castShadow = false; props.add(im);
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
      w.foam.material.opacity = 0.35 + Math.sin(t * 1.5) * 0.15;
      for (const c of clouds) { c.position.x += dt * 0.6; if (c.position.x > 60) c.position.x = -60; }
    },
  };
}
