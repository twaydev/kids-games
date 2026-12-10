// main.js - Đảo Khủng Long v2: khởi động cảnh 3D và vòng chơi đầu tiên.
// Chạm vào một chú khủng long -> nó dừng lại, camera lại gần, hiện câu hỏi tiếng Anh.
// Đúng: khủng long nhảy mừng, được 1 sao. Sai: khủng long cúi đầu, hiện đáp án đúng.
import * as THREE from 'three';
import { createCameraRig } from '../lib/skill/camera-orbit-follow.js';
import { createStage } from './render/renderer.js';
import { buildIsland, heightAt } from './world/island.js';
import { makeRex, makeLongneck, setDinoDetail } from './dinos/dino.js';
import { createQuestionDeck, LEVELS } from './game/questions.js';

const $ = s => document.querySelector(s);
const params = new URLSearchParams(location.search);
const coarse = matchMedia('(pointer: coarse)').matches;
const startQuality = params.get('q') || (coarse ? 'low' : 'high');   // ?q=low|high để ép mức

const stage = createStage($('#view'));
const { renderer, scene, camera } = stage;
const island = buildIsland(scene, { low: startQuality === 'low' });
stage.bakeEnvironment();

setDinoDetail(startQuality === 'low');
const dinos = [
  makeRex({ ground: heightAt }),
  makeRex({ hide: '#ff9f68', belly: '#fff0c2', accent: '#7b6cf6', mark: '#e0683a', seed: 5, ground: heightAt }),
  makeLongneck({ ground: heightAt }),
];
dinos[0].setRoute([[-3, 2], [2, 3.5], [4, -1], [0, -3.5], [-4, -1]]);
dinos[1].setRoute([[3, 1], [-1, 4], [-4.5, 1.5], [-2, -2.5], [2.5, -2.5]]);
dinos[2].setRoute([[0, -4.8], [4.2, -3], [5, 1.5], [1.5, 4.8], [-3.8, 3.6], [-5, -0.5], [-3, -4.4]]);
dinos.forEach((d, i) => { d.group.userData.dino = i; scene.add(d.group); });

const cam = createCameraRig({
  camera, canvas: renderer.domElement,
  limits: { minPolarDeg: 35, maxPolarDeg: 82, minDist: 3, maxDist: 30 },
  views: { home: { position: [0, 9, 19], target: [0, 0.8, 0] } },
});
cam.setView('home');

function applyQuality(q) {
  stage.setQuality(q, { blobShadows: dinos.map(d => d.shadow) });
  document.querySelectorAll('[data-q]').forEach(b => b.classList.toggle('on', b.dataset.q === q));
}

// --- vòng chơi -----------------------------------------------------------------------------
const save = (() => { try { return JSON.parse(localStorage.getItem('dino2') || '{}'); } catch { return {}; } })();
const game = { level: LEVELS.includes(save.level) ? save.level : 'starters', stars: save.stars | 0, quiz: null };
let deck = createQuestionDeck(game.level);
const persist = () => { try { localStorage.setItem('dino2', JSON.stringify({ level: game.level, stars: game.stars })); } catch {} };

function say(text) {
  try {
    if (!('speechSynthesis' in window)) return;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text); u.lang = 'en-GB'; u.rate = 0.9;
    speechSynthesis.speak(u);
  } catch {}
}

function renderStars() { $('#stars').textContent = game.stars; }

function openQuiz(index) {
  if (game.quiz) return;
  const d = dinos[index], q = deck.next();
  game.quiz = { dino: index, q, done: false };
  d.state.moving = false;
  const p = d.group.position;
  cam.focus([p.x, p.y + 1, p.z], 4.2, [0.55, 0.35, 1], () => [d.group.position.x, d.group.position.y + 1, d.group.position.z]);
  $('#qKind').textContent = q.kind === 'vocab' ? 'Đây là con gì / cái gì?' : 'Chọn từ đúng điền vào chỗ trống';
  $('#qText').textContent = q.prompt;
  const box = $('#qChoices'); box.textContent = '';
  q.choices.forEach((c, i) => {
    const b = document.createElement('button'); b.textContent = c; b.dataset.i = i;
    b.onclick = () => answer(i); box.appendChild(b);
  });
  $('#quiz').hidden = false; $('#hint').hidden = true;
  say(q.say);
}

function answer(i) {
  const z = game.quiz; if (!z || z.done) return;
  z.done = true;
  const pick = z.q.choices[i], ok = pick === z.q.answer, d = dinos[z.dino];
  document.querySelectorAll('#qChoices button').forEach(b => {
    if (b.textContent === z.q.answer) b.classList.add('right');
    else if (+b.dataset.i === i) b.classList.add('wrong');
    b.disabled = true;
  });
  d.react(ok ? 'happy' : 'sad');
  if (ok) { game.stars++; renderStars(); persist(); }
  say(ok ? 'Well done!' : z.q.answer);
  setTimeout(closeQuiz, ok ? 1300 : 2200);
}

function closeQuiz() {
  if (!game.quiz) return;
  dinos[game.quiz.dino].state.moving = true;
  game.quiz = null;
  $('#quiz').hidden = true; $('#hint').hidden = false;
  cam.reset();
}

function setLevel(level) {
  game.level = level; deck = createQuestionDeck(level); persist();
  document.querySelectorAll('[data-level]').forEach(b => b.classList.toggle('on', b.dataset.level === level));
}

// chạm vào khủng long: raycast lên các group khủng long
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
let down = null;
renderer.domElement.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; });
renderer.domElement.addEventListener('pointerup', e => {
  if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 8) return;   // kéo xoay camera thì bỏ qua
  const r = renderer.domElement.getBoundingClientRect();
  ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const hit = ray.intersectObjects(dinos.map(d => d.group), true)[0];
  if (!hit) return;
  let o = hit.object; while (o && o.userData.dino === undefined) o = o.parent;
  if (o) openQuiz(o.userData.dino);
});

$('#qClose').onclick = closeQuiz;
document.querySelectorAll('[data-q]').forEach(b => { b.onclick = () => applyQuality(b.dataset.q); });
document.querySelectorAll('[data-level]').forEach(b => { b.onclick = () => setLevel(b.dataset.level); });

// --- vòng lặp + số đo ------------------------------------------------------------------------
const stats = { fps: 0, calls: 0, triangles: 0, quality: startQuality, frames: 0 };
let last = performance.now(), acc = 0, count = 0, autoChecked = params.has('q');
const debug = params.has('debug');
if (debug) $('#stats').hidden = false;

function separate() {   // khủng long không đi xuyên nhau khi đường đi cắt nhau
  for (let i = 0; i < dinos.length; i++) for (let j = i + 1; j < dinos.length; j++) {
    const a = dinos[i].state.position, b = dinos[j].state.position, min = 1.4;
    const dx = b[0] - a[0], dz = b[2] - a[2], dist = Math.hypot(dx, dz);
    if (dist > 0.001 && dist < min) {
      const push = (min - dist) / 2, ux = dx / dist, uz = dz / dist;
      a[0] -= ux * push; a[2] -= uz * push; b[0] += ux * push; b[2] += uz * push;
    }
  }
}

function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  dinos.forEach(d => d.animate(dt));
  separate();
  island.update(dt, now / 1000);
  cam.update(dt);
  renderer.render(scene, camera);
  stats.calls = renderer.info.render.calls; stats.triangles = renderer.info.render.triangles;
  stats.frames++; stats.quality = stage.quality;
  acc += dt; count++;
  if (acc >= 1) {
    stats.fps = Math.round(count / acc); acc = 0; count = 0;
    if (debug) $('#stats').textContent = `${stats.fps} FPS · ${stats.calls} draw call · ${(stats.triangles / 1000).toFixed(0)}k tam giác`;
    // tự hạ chất lượng nếu máy không giữ nổi 40 FPS sau 3 giây đầu
    if (!autoChecked && now > 3000) { autoChecked = true; if (stats.fps < 40 && stage.quality === 'high') applyQuality('low'); }
  }
}

applyQuality(startQuality);
setLevel(game.level);
renderStars();
requestAnimationFrame(loop);
$('#loading').remove();

// Hook cho test E2E và công cụ chụp ảnh (tools/capture.mjs)
window.__v2 = {
  ready: true,
  stats: () => ({ ...stats }),
  game: () => ({ level: game.level, stars: game.stars, quiz: game.quiz && { dino: game.quiz.dino, answer: game.quiz.q.answer, choices: game.quiz.q.choices, done: game.quiz.done } }),
  openQuiz, answer,
  react: kind => dinos.forEach(d => d.react(kind)),
  setQuality: applyQuality,
  look: (i, dist = 2.4) => { const d = dinos[i]; cam.focus([d.group.position.x, d.group.position.y + 1, d.group.position.z], dist, [0.5, 0.25, 1], () => [d.group.position.x, d.group.position.y + 1, d.group.position.z]); },
  home: () => cam.reset(),
  pause: on => { dinos.forEach(d => { d.state.moving = !on; }); },
  dinos: () => dinos.map(d => ({ x: d.group.position.x, y: d.group.position.y, z: d.group.position.z, busy: d.busy })),
  screen: i => { const v = dinos[i].group.position.clone(); v.y += 0.9; v.project(camera); const r = renderer.domElement.getBoundingClientRect(); return [r.left + (v.x + 1) / 2 * r.width, r.top + (1 - v.y) / 2 * r.height]; },
};
