// skin.js - da khủng long vẽ bằng canvas lúc chạy (không có file ảnh): vảy lục giác nhỏ,
// đốm hoặc sọc to, và một bump map cùng hoạ tiết để vảy có độ nổi dưới ánh sáng.
// Theo object-craft của 3dviz-pro-max: chi tiết bề mặt phải theo tỉ lệ thật của vật (vảy nhỏ
// hơn đốm nhiều lần) và không được che mất hình khối.
import * as THREE from 'three';
import { seeded } from '../../lib/skill/kit-core.js';

const cache = new Map();

function hexScales(ctx, size, cell, color, alpha) {
  ctx.strokeStyle = color; ctx.globalAlpha = alpha; ctx.lineWidth = Math.max(1, cell * 0.12);
  const h = cell * Math.sqrt(3) / 2;
  for (let row = -1, y = 0; y < size + cell; row++, y = row * h) {
    for (let x = (row % 2) * cell / 2 - cell; x < size + cell; x += cell) {
      ctx.beginPath();
      for (let k = 0; k < 6; k++) {
        const a = Math.PI / 6 + k * Math.PI / 3;
        ctx.lineTo(x + Math.cos(a) * cell * 0.55, y + Math.sin(a) * cell * 0.55);
      }
      ctx.closePath(); ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
}

/** Trả về { map, bumpMap } cho một màu da. pattern: 'spots' | 'stripes' | 'plates' (bụng) | 'scales' (chỉ vảy
 *  và mảng sáng tối). Màu nền trắng = da "trung tính": nhân với màu vật liệu (dùng cho khủng long của v1). */
export function dinoSkin(base, { pattern = 'spots', mark = null, seed = 1, size = 512 } = {}) {
  const key = [base, pattern, mark, seed, size].join('|');
  if (cache.has(key)) return cache.get(key);
  const random = seeded(seed);
  const c = new THREE.Color(base);
  const markColor = mark ? new THREE.Color(mark) : c.clone().offsetHSL(0.02, 0.05, -0.14);
  const dark = c.clone().offsetHSL(0, 0, -0.08).getStyle();
  const light = c.clone().offsetHSL(0, -0.05, 0.06).getStyle();

  const col = document.createElement('canvas'), bump = document.createElement('canvas');
  col.width = col.height = bump.width = bump.height = size;
  const g = col.getContext('2d'), b = bump.getContext('2d');
  g.fillStyle = c.getStyle(); g.fillRect(0, 0, size, size);
  b.fillStyle = '#808080'; b.fillRect(0, 0, size, size);

  if (pattern === 'plates') {                       // tấm bụng: các dải ngang cong nhẹ
    for (let y = 0; y < size; y += size / 14) {
      g.fillStyle = dark; g.globalAlpha = 0.16; g.fillRect(0, y, size, size / 120 + 1);
      b.fillStyle = '#5a5a5a'; b.fillRect(0, y, size, size / 60 + 2);
    }
    g.globalAlpha = 1;
  } else {
    // mảng sáng tối lớn để da không phẳng một màu
    for (let i = 0; i < 40; i++) {
      g.fillStyle = random() < 0.5 ? dark : light; g.globalAlpha = 0.18;
      g.beginPath(); g.arc(random() * size, random() * size, size * (0.05 + random() * 0.12), 0, 7); g.fill();
    }
    g.globalAlpha = 1;
    if (pattern === 'stripes') {                    // sọc cong như hổ
      g.fillStyle = markColor.getStyle();
      for (let i = 0; i < 9; i++) {
        const x = (i + 0.5) * size / 9 + (random() - 0.5) * 18, w = size * (0.025 + random() * 0.02);
        g.beginPath(); g.moveTo(x - w, 0);
        g.quadraticCurveTo(x + w * 3, size * 0.25, x - w * 0.2, size * 0.48);
        g.lineTo(x + w * 0.4, size * 0.48); g.quadraticCurveTo(x + w * 4, size * 0.22, x + w, 0); g.fill();
      }
    } else if (pattern === 'spots') {               // đốm tròn kiểu hươu cao cổ
      for (let i = 0; i < 34; i++) {
        const x = random() * size, y = random() * size * 0.55, r = size * (0.015 + random() * 0.035);
        g.fillStyle = markColor.getStyle(); g.beginPath(); g.ellipse(x, y, r * 1.3, r, random() * 3, 0, 7); g.fill();
        b.fillStyle = '#9a9a9a'; b.beginPath(); b.ellipse(x, y, r * 1.3, r, 0, 0, 7); b.fill();
      }
    }
  }
  hexScales(g, size, size / 48, dark, 0.35);        // vảy nhỏ: nhìn gần mới thấy
  hexScales(b, size, size / 48, '#404040', 0.9);

  const map = new THREE.CanvasTexture(col);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping; map.anisotropy = 4;
  const bumpMap = new THREE.CanvasTexture(bump);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  const out = { map, bumpMap };
  cache.set(key, out);
  return out;
}
