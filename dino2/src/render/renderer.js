// renderer.js - renderer, cảnh, ánh sáng (rig mặt trời của skill), IBL và hai mức chất lượng.
import * as THREE from 'three';
import { createSunRig } from '../../lib/skill/lighting-sun.js';
import { LOOK, BUDGET } from './look.js';

export function createStage(container) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = LOOK.toneMapping.exposure;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(LOOK.fog.color, LOOK.fog.density);
  const camera = new THREE.PerspectiveCamera(LOOK.camera.fovDeg, 1, 0.1, 700);
  const { key, fill, rim } = LOOK.lights;
  const sun = createSunRig(scene, {
    color: key.color, intensity: key.intensity, elevationDeg: key.elevationDeg, azimuthDeg: key.azimuthDeg,
    rimColor: rim.color, rimIntensity: rim.intensity, rimElevationDeg: rim.elevationDeg, rimAzimuthDeg: rim.azimuthDeg,
    skyColor: fill.sky, groundColor: fill.ground, fillIntensity: fill.intensity,
    shadowExtent: 16, mapSize: 2048, distance: 40,
  });

  /** IBL từ bầu trời: gọi sau khi đảo (có mesh tên 'sky') đã dựng. Tính một lần. */
  function bakeEnvironment() {
    const pmrem = new THREE.PMREMGenerator(renderer);
    const env = new THREE.Scene();
    const sky = scene.getObjectByName('sky');
    if (sky) env.add(sky.clone());
    const ground = new THREE.Mesh(new THREE.CircleGeometry(200, 16), new THREE.MeshBasicMaterial({ color: '#7fbf62' }));
    ground.rotation.x = -Math.PI / 2; ground.position.y = -2; env.add(ground);
    scene.environment = pmrem.fromScene(env, 0.04, 0.1, 1000).texture;
    scene.environmentIntensity = LOOK.environmentIntensity;
    pmrem.dispose();
  }

  function resize() {
    const w = container.clientWidth, h = container.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  addEventListener('resize', resize);

  let quality = 'high';
  function setQuality(q, { blobShadows = [] } = {}) {
    quality = q;
    const b = BUDGET[q];
    renderer.setPixelRatio(Math.min(devicePixelRatio, b.dpr));
    renderer.shadowMap.enabled = b.shadows;
    sun.key.castShadow = b.shadows;
    blobShadows.forEach(s => { s.visible = !b.shadows; });   // mức Thấp: bóng tròn giả dưới chân
    scene.traverse(o => { if (o.material) o.material.needsUpdate = true; });
    resize();
  }

  return { renderer, scene, camera, sun, bakeEnvironment, resize, setQuality, get quality() { return quality; } };
}
