// main.js - bản thử 3D v2: three 0.180 qua import map, không bước build.
// Nhìn theo knowledge.style-cartoon (3dviz-pro-max): ACES, exposure 1.1, key:fill ~2.5:1,
// một rim trắng, sương nhẹ. Hai mức chất lượng: 'low' cho điện thoại, 'high' cho máy tính.
import * as THREE from 'three';
import { createSunRig } from '../rigs/lighting-sun.js';
import { createCameraRig } from '../rigs/camera-orbit-follow.js';
import { buildIsland, heightAt } from './island.js';
import { makeRex, makeLongneck, setDinoDetail } from './dino.js';

const params = new URLSearchParams(location.search);
const coarse = matchMedia('(pointer: coarse)').matches;
let quality = params.get('q') || (coarse ? 'low' : 'high');     // ?q=low|high để ép mức

const view = document.getElementById('view');
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
view.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2('#e8f4fb', 0.008);
const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 700);

// Ánh sáng: rig mặt trời của skill, số liệu từ style-cartoon (cao 50°, phương vị 320°).
const sun = createSunRig(scene, {
  color: '#fff6e0', intensity: 3.2, elevationDeg: 50, azimuthDeg: 320,
  rimColor: '#ffffff', rimIntensity: 0.5, rimElevationDeg: 25, rimAzimuthDeg: 140,
  skyColor: '#cfe9ff', groundColor: '#6b5a4a', fillIntensity: 1.1,
  shadowExtent: 16, mapSize: 2048, distance: 40,
});

const island = buildIsland(scene, { low: quality === 'low' });

// Ánh sáng môi trường (IBL) từ chính bầu trời, như runtime các demo của skill
// (environmentIntensity 0.2-0.42): vật liệu có sắc trời ở mặt khuất, đỡ phẳng. Tính một lần lúc mở.
{
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.add(scene.getObjectByName('sky').clone());
  const ground = new THREE.Mesh(new THREE.CircleGeometry(200, 16), new THREE.MeshBasicMaterial({ color: '#7fbf62' }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = -2; envScene.add(ground);
  scene.environment = pmrem.fromScene(envScene, 0.04, 0.1, 1000).texture;
  scene.environmentIntensity = 0.4;
  pmrem.dispose();
}

setDinoDetail(quality === 'low');
const dinos = [
  makeRex({ ground: heightAt }),
  makeRex({ hide: '#ff9f68', belly: '#fff0c2', accent: '#7b6cf6', mark: '#e0683a', seed: 5, ground: heightAt }),
  makeLongneck({ ground: heightAt }),
];
dinos[0].setRoute([[-3, 2], [2, 3.5], [4, -1], [0, -3.5], [-4, -1]]);
dinos[1].setRoute([[3, 1], [-1, 4], [-4.5, 1.5], [-2, -2.5], [2.5, -2.5]]);
dinos[2].setRoute([[0, -4.8], [4.2, -3], [5, 1.5], [1.5, 4.8], [-3.8, 3.6], [-5, -0.5], [-3, -4.4]]);
dinos.forEach(d => scene.add(d.group));

const cam = createCameraRig({
  camera, canvas: renderer.domElement,
  limits: { minPolarDeg: 35, maxPolarDeg: 82, minDist: 4, maxDist: 30 },
  views: {
    home: { position: [0, 9, 19], target: [0, 0.8, 0] },
    close: { position: [3, 2.2, 6], target: [0, 1, 0] },
  },
});
cam.setView('home');

function applyQuality(q) {
  quality = q;
  const high = q === 'high';
  renderer.setPixelRatio(high ? Math.min(devicePixelRatio, 2) : 1);
  renderer.shadowMap.enabled = high;
  sun.key.castShadow = high;
  dinos.forEach(d => { d.shadow.visible = !high; });   // mức thấp: bóng tròn giả thay shadow map
  scene.traverse(o => { if (o.material) o.material.needsUpdate = true; });
  document.querySelectorAll('[data-q]').forEach(b => b.classList.toggle('on', b.dataset.q === q));
  resize();
}

function resize() {
  const w = view.clientWidth, h = view.clientHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h; camera.updateProjectionMatrix();
}
addEventListener('resize', resize);

// --- giao diện -----------------------------------------------------------------------------
const $ = s => document.querySelector(s);
$('#happy').onclick = () => dinos.forEach((d, i) => setTimeout(() => d.react('happy'), i * 120));
$('#sad').onclick = () => dinos.forEach(d => d.react('sad'));
$('#home').onclick = () => cam.reset();
let followIdx = -1;
$('#follow').onclick = () => {
  followIdx = (followIdx + 1) % dinos.length;
  const d = dinos[followIdx];
  cam.focus(d.group.position.toArray().map((v, i) => v + (i === 1 ? 1 : 0)), 6, [0.4, 0.45, 1],
            () => [d.group.position.x, d.group.position.y + 1, d.group.position.z]);
};
document.querySelectorAll('[data-q]').forEach(b => { b.onclick = () => applyQuality(b.dataset.q); });

// --- vòng lặp + số đo ------------------------------------------------------------------------
const stats = { fps: 0, calls: 0, triangles: 0, quality, frames: 0 };
let last = performance.now(), acc = 0, count = 0, autoChecked = params.has('q');
const hud = $('#stats');

function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  const t = now / 1000;
  dinos.forEach(d => d.animate(dt));
  // tách nhau ra khi đi chéo đường (khủng long không đi xuyên nhau)
  for (let i = 0; i < dinos.length; i++) for (let j = i + 1; j < dinos.length; j++) {
    const a = dinos[i].state.position, b = dinos[j].state.position, min = 1.4;
    const dx = b[0] - a[0], dz = b[2] - a[2], dist = Math.hypot(dx, dz);
    if (dist > 0.001 && dist < min) {
      const push = (min - dist) / 2, ux = dx / dist, uz = dz / dist;
      a[0] -= ux * push; a[2] -= uz * push; b[0] += ux * push; b[2] += uz * push;
    }
  }
  island.update(dt, t);
  cam.update(dt);
  renderer.render(scene, camera);
  stats.calls = renderer.info.render.calls; stats.triangles = renderer.info.render.triangles;
  stats.frames++; stats.quality = quality;
  acc += dt; count++;
  if (acc >= 1) {
    stats.fps = Math.round(count / acc); acc = 0; count = 0;
    hud.textContent = `${stats.fps} FPS · ${stats.calls} draw call · ${(stats.triangles / 1000).toFixed(0)}k tam giác · ${quality === 'high' ? 'Cao' : 'Thấp'}`;
    // tự hạ chất lượng nếu máy không giữ nổi 40 FPS sau 3 giây đầu
    if (!autoChecked && t > 3) { autoChecked = true; if (stats.fps < 40 && quality === 'high') applyQuality('low'); }
  }
}

applyQuality(quality);
requestAnimationFrame(loop);
$('#loading').remove();

// Hook cho test E2E (giống cách game hiện tại dùng window.__*)
window.__lab = {
  ready: true,
  stats: () => ({ ...stats }),
  react: kind => dinos.forEach(d => d.react(kind)),
  setQuality: applyQuality,
  look: (i, dist = 2.4) => { const d = dinos[i]; cam.focus([d.group.position.x, d.group.position.y + 1, d.group.position.z], dist, [0.5, 0.25, 1], () => [d.group.position.x, d.group.position.y + 1, d.group.position.z]); },
  pause: on => { dinos.forEach(d => { d.state.moving = !on; }); },
  dinos: () => dinos.map(d => ({ x: d.group.position.x, y: d.group.position.y, z: d.group.position.z, busy: d.busy })),
};
