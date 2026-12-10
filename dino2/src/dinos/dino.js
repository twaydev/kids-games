// dino.js - khủng long phong cách hoạt hình cho bản thử v2.
// Theo knowledge.style-cartoon của 3dviz-pro-max: đầu to 1.4-1.8 lần, mắt tối đa 3 mảng màu,
// kim loại 0, độ nhám 0.7-0.85, riêng mắt bóng 0.5. Dáng đi dùng kit-walk của skill:
// footCycle (chân đặt xuống không trượt), twoBoneIk (đùi + cẳng), routeStep (đi theo tuyến,
// pha bước tính theo quãng đường chứ không theo đồng hồ).
import { THREE, materialFor, footCycle, twoBoneIk, routeStep } from '../../lib/skill/kit-core.js';
import { compactRig } from '../render/bake.js';
import { dinoSkin } from './skin.js';

let SEG = 1;                                   // mức Thấp: khối cầu ít mặt hơn
export function setDinoDetail(low) { SEG = low ? 0.55 : 1; }
const S = (r, w = 24, h = 18) => new THREE.SphereGeometry(r, Math.max(6, Math.round(w * SEG)), Math.max(4, Math.round(h * SEG)));
const C = (top, bottom, len, radial = 16) => new THREE.CylinderGeometry(top, bottom, len, radial, 1);
const K = (r, len, radial = 8) => new THREE.ConeGeometry(r, len, radial);

function mesh(geometry, material, parent, pos = [0, 0, 0], scale = null, rot = null) {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(...pos);
  if (scale) m.scale.set(...scale);
  if (rot) m.rotation.set(...rot);
  m.castShadow = true;
  parent.add(m);
  return m;
}

function skin(colors) {
  const hideTex = dinoSkin(colors.hide, { pattern: colors.pattern, mark: colors.mark, seed: colors.seed });
  const bellyTex = dinoSkin(colors.belly, { pattern: 'plates', seed: colors.seed + 1 });
  const textured = (t, rough) => new THREE.MeshStandardMaterial({ color: '#ffffff', map: t.map,
    bumpMap: t.bumpMap, bumpScale: 1.2, roughness: rough, metalness: 0 });
  return {
    hide: textured(hideTex, 0.78),
    belly: textured(bellyTex, 0.85),
    claw: materialFor('#fff6e2', { roughness: 0.45 }),
    accent: materialFor(colors.accent, { roughness: 0.7 }),
    dark: materialFor('#35284a', { roughness: 0.8 }),
    eyeWhite: materialFor('#fffdf5', { roughness: 0.5 }),
    pupil: materialFor('#1d1626', { roughness: 0.5 }),
    spark: materialFor('#ffffff', { roughness: 0.5, emissive: '#ffffff', emissiveIntensity: 0.6 }),
    blush: materialFor('#ff9db0', { roughness: 0.85 }),
  };
}

/** Mắt hoạt hình: lòng trắng, con ngươi, chấm sáng (đúng 3 mảng giá trị). */
function eyes(head, m, { x, y, z, r }) {
  const lids = [];
  for (const s of [-1, 1]) {
    const g = new THREE.Group(); g.position.set(s * x, y, z); head.add(g);
    mesh(S(r, 16, 12), m.eyeWhite, g);
    mesh(S(r * 0.6, 12, 10), m.pupil, g, [s * r * 0.1, r * 0.05, r * 0.52]);
    mesh(S(r * 0.2, 8, 6), m.spark, g, [s * r * 0.25, r * 0.32, r * 0.88]);
    const lid = new THREE.Group(); g.add(lid);                 // mí trên: tạo biểu cảm vui/buồn
    const shell = mesh(new THREE.SphereGeometry(r * 1.1, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.3), m.hide, lid);
    shell.rotation.x = -0.2; lid.userData.side = s; g.userData.lid = lid;
    mesh(S(r * 0.55, 10, 8), m.blush, head, [s * (x + r * 0.35), y - r * 1.25, z - r * 0.1], [1, 0.45, 0.6]);
    lids.push(g);
  }
  return lids;
}

/** Đuôi là chuỗi đốt; mỗi đốt lắc chậm hơn đốt trước (chuyển động phụ trễ 2-3 khung). */
function tail(parent, m, { segs, r0, len, pos, lift }) {
  const chain = [];
  let host = parent, r = r0;
  for (let i = 0; i < segs; i++) {
    const g = new THREE.Group();
    if (i === 0) { g.position.set(...pos); g.rotation.x = lift; } else g.position.y = len;
    host.add(g);
    const r1 = r * 0.72;
    mesh(C(r1, r, len, 16), m.hide, g, [0, len / 2, 0]);
    mesh(K(r * 0.35, r * 0.7, 6), m.accent, g, [0, len / 2, r * 0.85], null, [0.5, 0, 0]);   // gai đuôi
    chain.push(g); host = g; r = r1;
  }
  return chain;
}

function blobShadow(radius) {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const ctx = c.getContext('2d'), grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 31);
  grad.addColorStop(0, 'rgba(40,30,60,0.45)'); grad.addColorStop(1, 'rgba(40,30,60,0)');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(radius * 2, radius * 2),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));
  plane.rotation.x = -Math.PI / 2; plane.position.y = 0.03; plane.renderOrder = 1;
  return plane;
}

/** Phản ứng khi bé trả lời: 'happy' = nhún lấy đà rồi nhảy, 'sad' = cúi đầu. */
function reaction(kind) {
  return { kind, t: 0, dur: kind === 'happy' ? 0.9 : 1.4 };
}

function base({ legs, hipY, thigh, shin, strideM, duty, lift, offsets, bends, speed }) {
  const group = new THREE.Group(), rig = new THREE.Group(), body = new THREE.Group();
  group.add(rig); rig.add(body);
  const state = { phase: 0.3, time: 0, position: [0, 0, 0], heading: 0, distance: 0, waypoint: 0,
                  speed, route: null, loop: true, moving: true };
  return { group, rig, body, state, legs, hipY, thigh, shin, strideM, duty, lift, offsets, bends };
}

function finish(d, { neckRest, tailChain, lids, head, neck, arms = [] }) {
  compactRig(d.rig);                                     // ~60 mesh -> ~25: ít draw call hơn
  const shadow = blobShadow(d.shadowR);
  d.group.add(shadow);
  let act = null, blink = 2 + Math.random() * 2;
  const footY = 0.05;

  function pose(dt) {
    const s = d.state, beat = 2 * Math.PI * s.phase;
    const moving = s.moving && !act;
    const bob = moving ? 0.025 * Math.cos(4 * Math.PI * s.phase) : 0;
    const breathe = 1 + Math.sin(s.time * 2.6) * 0.015;
    d.body.position.y = bob; d.body.scale.set(breathe, 1 / breathe, breathe);
    d.legs.forEach((leg, i) => {
      const [dz, lift] = moving ? footCycle(s.phase + d.offsets[i], d.strideM * d.duty, d.duty, d.lift) : [0, 0];
      const [hip, knee] = twoBoneIk(dz, footY + lift - d.hipY - bob - d.rig.position.y * 0,
                                    d.thigh, d.shin, d.bends[i]);
      leg.hip.rotation.x = hip; leg.knee.rotation.x = knee;
      leg.foot.rotation.x = -(hip + knee);
    });
    const wag = moving ? 0.35 : 0.15;
    tailChain.forEach((g, i) => { g.rotation.y = Math.sin(beat * 0.5 + s.time * (moving ? 0 : 1.4) - i * 0.55) * wag * (0.5 + i * 0.25); });
    arms.forEach((a, i) => { a.rotation.x = -0.6 + Math.sin(beat + i * Math.PI) * 0.35; });
    neck.rotation.x = neckRest + (moving ? Math.sin(beat * 2) * 0.04 : Math.sin(s.time * 1.3) * 0.05);
    d.rig.position.y = 0; d.rig.scale.set(1, 1, 1); head.rotation.set(0, 0, 0);

    if (act) {
      act.t += dt;
      const p = Math.min(1, act.t / act.dur);
      if (act.kind === 'happy') {
        if (p < 0.2) {                                   // lấy đà: nén xuống
          const k = p / 0.2; d.rig.scale.set(1 + 0.12 * k, 1 - 0.16 * k, 1 + 0.12 * k);
        } else {                                         // bật lên, giãn ra, rồi rơi xuống
          const k = (p - 0.2) / 0.8, h = Math.sin(Math.PI * k);
          d.rig.position.y = 0.55 * h * d.jump;
          const st = 1 + 0.1 * Math.sin(Math.PI * Math.min(1, k * 2));
          d.rig.scale.set(1 / Math.sqrt(st), st, 1 / Math.sqrt(st));
          d.group.rotation.y = s.heading + k * Math.PI * 2;
          neck.rotation.x = neckRest - 0.35 * h;
          tailChain.forEach((g, i) => { g.rotation.y = Math.sin(s.time * 18 - i) * 0.5; });
        }
      } else {
        const k = Math.sin(Math.PI * p);
        neck.rotation.x = neckRest + 0.55 * k; head.rotation.z = 0.25 * k * Math.sin(s.time * 3);
        tailChain.forEach(g => { g.rotation.x = (g === tailChain[0] ? tailChain[0].userData.lift : 0) - 0.25 * k; });
      }
      if (p >= 1) { act = null; d.group.rotation.y = s.heading; if (tailChain[0]) tailChain[0].rotation.x = tailChain[0].userData.lift; }
    } else {
      d.group.rotation.y = s.heading;
    }
    const sh = 1 - Math.min(0.5, d.rig.position.y);
    shadow.scale.set(sh, sh, sh); shadow.material.opacity = sh;

    blink -= dt;                                          // chớp mắt: hoạt hình sống hơn
    const closed = blink < 0 && blink > -0.12;
    lids.forEach(l => { l.scale.y = closed ? 0.12 : 1; });
    const mood = act ? Math.sin(Math.PI * Math.min(1, act.t / act.dur)) : 0;   // mí mắt theo cảm xúc
    lids.forEach(l => { const lid = l.userData.lid, sd = lid.userData.side;
      lid.rotation.set(act?.kind === 'happy' ? 0.45 * mood : 0.3 * mood, 0, act?.kind === 'sad' ? -sd * 0.45 * mood : 0); });
    if (blink <= -0.12) blink = 2 + Math.random() * 3;
    d.group.position.set(s.position[0], d.ground(s.position[0], s.position[2]), s.position[2]);
  }

  return {
    group: d.group, state: d.state, shadow,
    setRoute(points) {
      d.state.route = points.map(p => [p[0], p[1]]);
      d.state.position = [points[0][0], 0, points[0][1]]; d.state.waypoint = 1;
      d.state.heading = Math.atan2(points[1][0] - points[0][0], points[1][1] - points[0][1]);
    },
    react(kind) { act = reaction(kind); },
    get busy() { return !!act; },
    animate(dt) {
      if (!(dt > 0)) return false;
      if (act) d.state.time += dt;
      else routeStep(d.state, dt, { strideM: d.strideM, yawRateRad: 1.6, arrival: 0.3 });
      pose(dt);
      return true;
    },
  };
}

function leg(parent, m, { x, y, z, thigh, shin, rTop, rKnee, rFoot, toes }) {
  const hip = new THREE.Group(), knee = new THREE.Group(), foot = new THREE.Group();
  hip.position.set(x, y, z); knee.position.y = -thigh; foot.position.y = -shin;
  parent.add(hip); hip.add(knee); knee.add(foot);
  // Như demo Moonwood Stag của skill: chi là khối elip nối hai khớp (bắp đùi phình), không phải ống trụ,
  // thêm một khối cơ hông che chỗ nối với thân.
  mesh(S(1), m.hide, hip, [0, -thigh * 0.1, 0], [rTop * 1.35, rTop * 1.5, rTop * 1.45]);
  mesh(S(1), m.hide, hip, [0, -thigh * 0.5, 0.01], [rTop * 0.95, thigh * 0.6, rTop * 1.05]);
  mesh(S(rKnee * 1.05, 16, 12), m.hide, knee);
  mesh(S(1), m.hide, knee, [0, -shin * 0.5, 0], [rKnee * 0.85, shin * 0.58, rKnee * 0.9]);
  mesh(S(rFoot * 1.05, 14, 10), m.hide, foot);
  mesh(S(rFoot * 1.25, 12, 8), m.hide, foot, [0, -0.01, rFoot * 0.5], [1, 0.55, 1.35]);
  for (let i = 0; i < toes; i++) {                                           // móng màu sáng
    const a = (i - (toes - 1) / 2) * 0.45;
    mesh(K(rFoot * 0.28, rFoot * 0.7, 8), m.claw, foot, [Math.sin(a) * rFoot, -0.02, rFoot * 1.75 * Math.cos(a)], null, [Math.PI / 2 - 0.2, 0, 0]);
  }
  return { hip, knee, foot };
}

/** Khủng long bạo chúa con: đi hai chân, đầu to, tay ngắn, gai lưng. */
export function makeRex({ hide = '#5fbf6a', belly = '#ffe7a3', accent = '#ff8a5b', mark = '#3f9a55', seed = 3, ground = () => 0 } = {}) {
  const m = skin({ hide, belly, accent, mark, seed, pattern: 'stripes' });
  const HIP = 0.6, TH = 0.32, SH = 0.3;
  const d = base({ hipY: HIP, thigh: TH, shin: SH, strideM: 0.55, duty: 0.6, lift: 0.12,
                   offsets: [0, 0.5], bends: [-1, -1], speed: 0.75 });
  d.ground = ground; d.shadowR = 0.65; d.jump = 1;
  d.body.position.y = 0;
  const torso = new THREE.Group(); torso.position.set(0, HIP + 0.1, 0); torso.rotation.x = -0.22; d.body.add(torso);
  mesh(S(0.34, 18, 14), m.hide, torso, [0, 0, 0], [1, 0.92, 1.25]);
  mesh(S(0.28, 16, 12), m.belly, torso, [0, -0.06, 0.12], [0.95, 0.9, 1.05]);
  for (const s of [-1, 1]) mesh(S(1), m.hide, torso, [s * 0.2, 0.02, -0.16], [0.17, 0.22, 0.24]);   // khối cơ hông
  for (let i = 0; i < 5; i++) {                                              // gai lưng
    mesh(K(0.07 - i * 0.006, 0.17 - i * 0.015, 6), m.accent, torso, [0, 0.31 - i * 0.02, 0.18 - i * 0.14], null, [-0.25 - i * 0.12, 0, 0]);
  }
  const neck = new THREE.Group(); neck.position.set(0, 0.22, 0.3); torso.add(neck);
  mesh(S(1), m.hide, neck, [0, 0.1, -0.02], [0.2, 0.2, 0.2]);                // cổ: khối elip, không phải ống
  const head = new THREE.Group(); head.position.set(0, 0.32, 0.08); neck.add(head);
  mesh(S(0.3, 20, 16), m.hide, head, [0, 0, 0], [1, 0.9, 1.05]);           // đầu to ~1.6 lần
  mesh(S(0.22, 18, 12), m.hide, head, [0, -0.06, 0.24], [1.05, 0.72, 1.1]); // mõm
  mesh(S(0.2, 16, 10), m.belly, head, [0, -0.16, 0.18], [1, 0.45, 1.15]);   // hàm dưới
  mesh(new THREE.TorusGeometry(0.11, 0.018, 6, 16, Math.PI), m.dark, head, [0, -0.11, 0.38], null, [0.25, 0, Math.PI]); // miệng cười
  for (const s of [-1, 1]) mesh(S(0.022, 6, 5), m.dark, head, [s * 0.07, 0.02, 0.47]);
  for (let i = 0; i < 6; i++) {                                              // răng nhỏ, tròn đầu
    const a = (i - 2.5) * 0.28;
    mesh(K(0.022, 0.05, 6), m.claw, head, [Math.sin(a) * 0.17, -0.1, 0.24 + Math.cos(a) * 0.15], null, [Math.PI, 0, 0]);
  }
  for (let i = 0; i < 3; i++) mesh(K(0.05, 0.11, 6), m.accent, head, [0, 0.27 - i * 0.03, 0.02 - i * 0.13], null, [-0.4 - i * 0.3, 0, 0]);
  const lids = eyes(head, m, { x: 0.15, y: 0.08, z: 0.2, r: 0.085 });
  for (const s of [-1, 1]) mesh(S(1), m.hide, head, [s * 0.17, -0.07, 0.12], [0.1, 0.09, 0.12]);   // má phúng phính
  for (let i = 0; i < 9; i++) mesh(S(1, 10, 8), m.accent, torso, [0, 0.3 - Math.abs(i - 3) * 0.012, 0.3 - i * 0.075], [0.025, 0.02, 0.03]); // hàng vảy lưng
  const arms = [];
  for (const s of [-1, 1]) {
    const a = new THREE.Group(); a.position.set(s * 0.25, -0.02, 0.28); torso.add(a);
    mesh(C(0.035, 0.05, 0.16, 8), m.hide, a, [0, -0.08, 0]);
    mesh(S(0.045, 10, 8), m.hide, a, [0, -0.17, 0.01]);
    for (const k of [-1, 1]) mesh(K(0.014, 0.045, 6), m.claw, a, [k * 0.02, -0.2, 0.03], null, [Math.PI - 0.5, 0, 0]);
    arms.push(a);
  }
  const legs = [-1, 1].map(s => leg(d.body, m, { x: s * 0.2, y: HIP, z: -0.02, thigh: TH, shin: SH,
                                                  rTop: 0.14, rKnee: 0.085, rFoot: 0.075, toes: 3 }));
  d.legs = legs;
  const chain = tail(torso, m, { segs: 5, r0: 0.17, len: 0.2, pos: [0, -0.02, -0.36], lift: -1.85 });
  chain[0].userData.lift = -1.85;
  return finish(d, { neckRest: 0, tailChain: chain, lids, head, neck, arms });
}

/** Khủng long cổ dài: bốn chân cột, cổ cong, đầu nhỏ (vẫn to hơn thật để đọc được nét mặt). */
export function makeLongneck({ hide = '#7aa7e8', belly = '#d9ecff', accent = '#ffd166', mark = '#5a86d0', seed = 9, ground = () => 0 } = {}) {
  const m = skin({ hide, belly, accent, mark, seed, pattern: 'spots' });
  const HIP = 0.72, TH = 0.36, SH = 0.33;
  const d = base({ hipY: HIP, thigh: TH, shin: SH, strideM: 0.7, duty: 0.65, lift: 0.1,
                   offsets: [0, 0.5, 0.5, 0], bends: [1, 1, -1, -1], speed: 0.55 });
  d.ground = ground; d.shadowR = 0.95; d.jump = 0.6;
  const torso = new THREE.Group(); torso.position.set(0, HIP + 0.16, 0); d.body.add(torso);
  mesh(S(0.5, 20, 16), m.hide, torso, [0, 0, 0], [0.95, 0.78, 1.3]);
  mesh(S(0.42, 18, 12), m.belly, torso, [0, -0.14, 0.04], [0.9, 0.6, 1.15]);
  for (let i = 0; i < 11; i++) mesh(S(1, 10, 8), m.accent, torso, [0, 0.39 - Math.abs(i - 5) * 0.012, 0.5 - i * 0.1], [0.03, 0.025, 0.04]);   // hàng gờ lưng
  for (const s of [-1, 1]) for (const z of [0.36, -0.36]) mesh(S(1), m.hide, torso, [s * 0.27, -0.06, z], [0.2, 0.3, 0.26]);  // vai, hông
  const neck = new THREE.Group(); neck.position.set(0, 0.12, 0.5); torso.add(neck);
  let host = neck, r = 0.2;
  const neckSegs = [];
  for (let i = 0; i < 4; i++) {
    const g = new THREE.Group(); g.position.y = i === 0 ? 0 : 0.24; g.rotation.x = i === 0 ? 0.55 : -0.12; host.add(g);
    mesh(C(r * 0.82, r, 0.26, 16), m.hide, g, [0, 0.12, 0]);
    mesh(S(r * 0.3, 10, 8), m.accent, g, [0, 0.12, -r * 0.85], [0.7, 1, 0.8]);   // gờ lưng dọc cổ
    neckSegs.push(g); host = g; r *= 0.82;
  }
  const head = new THREE.Group(); head.position.set(0, 0.28, 0.04); host.add(head); head.rotation.x = -0.3;
  mesh(S(0.19, 18, 14), m.hide, head, [0, 0, 0], [1, 0.88, 1.1]);
  mesh(S(0.15, 14, 10), m.hide, head, [0, -0.05, 0.15], [1, 0.7, 1.1]);
  mesh(new THREE.TorusGeometry(0.075, 0.013, 6, 14, Math.PI), m.dark, head, [0, -0.08, 0.24], null, [0.2, 0, Math.PI]);
  const lids = eyes(head, m, { x: 0.1, y: 0.05, z: 0.11, r: 0.062 });
  const legs = [[0.26, 0.38], [-0.26, 0.38], [0.26, -0.38], [-0.26, -0.38]].map(([x, z]) =>
    leg(d.body, m, { x, y: HIP, z, thigh: TH, shin: SH, rTop: 0.15, rKnee: 0.12, rFoot: 0.11, toes: 3 }));
  d.legs = legs;
  const chain = tail(torso, m, { segs: 6, r0: 0.2, len: 0.24, pos: [0, 0.02, -0.6], lift: -2.0 });
  chain[0].userData.lift = -2.0;
  return finish(d, { neckRest: 0.55, tailChain: chain, lids, head, neck: neckSegs[0] });
}
