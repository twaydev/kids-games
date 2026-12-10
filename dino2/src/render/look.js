// look.js - mọi con số về "nhìn" của v2 ở một chỗ. Nguồn: knowledge.style-cartoon (3dviz-pro-max,
// resolve.py knowledge.style-cartoon). Đổi thì đổi cả khối và chụp ảnh lại (xem docs/3d-rules.md).
export const LOOK = {
  record: 'knowledge.style-cartoon',
  sky: { zenith: '#8fd3f4', horizon: '#fdf6e3' },
  fog: { color: '#e8f4fb', density: 0.008 },
  toneMapping: { mode: 'ACESFilmic', exposure: 1.1 },
  // key:fill ~2.5:1, một rim trắng: màu da vẫn đọc được ở mặt tối
  lights: {
    key: { color: '#fff6e0', intensity: 3.2, elevationDeg: 50, azimuthDeg: 320 },
    fill: { sky: '#cfe9ff', ground: '#6b5a4a', intensity: 1.1 },
    rim: { color: '#ffffff', intensity: 0.5, elevationDeg: 25, azimuthDeg: 140 },
  },
  // IBL lấy từ bầu trời; các demo của skill dùng 0.2-0.42
  environmentIntensity: 0.4,
  camera: { fovDeg: 50 },
};

// Ngân sách theo mức chất lượng (docs/3d-rules.md). Test E2E đọc các số này.
export const BUDGET = {
  low: { drawCalls: 150, triangles: 150_000, dpr: 1, shadows: false, grass: 700 },
  high: { drawCalls: 220, triangles: 300_000, dpr: 2, shadows: true, grass: 2400 },
};
