#!/usr/bin/env python3
"""fork-v1.py - tạo dino2/play/ từ dino/index.html (v1), để v2 dùng lại NGUYÊN logic game của v1.

Người dùng chốt ngày 10/12/2026: v2 thay v1 lần lượt từng chương, mọi luật chơi, vật phẩm, tính năng
của v1 phải có ở v2. Cách làm: chép logic v1, chỉ thay phần hình 3D.

Kết quả:
  dino2/play/index.html  phần HTML + CSS của v1, thêm <base href="../../dino/"> để mọi đường dẫn tương đối
                         (img/, icons/, sw.js, progress, words...) vẫn trỏ về /dino/ như cũ;
                         three.js 0.180 (dino2/vendor) nạp qua import map rồi gán vào window.THREE.
  dino2/play/game.js     script game của v1, nạp như script thường sau khi đã có window.THREE.

CHỈ chạy một lần khi tách bản (hoặc khi cần tách lại từ đầu). Sau khi đã sửa phần hình trong
dino2/play/game.js thì chạy lại sẽ ghi đè mất các sửa đổi đó.
  python3 dino2/tools/fork-v1.py
"""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
src = (ROOT / 'dino/index.html').read_text(encoding='utf-8').split('\n')

# Mốc dòng trong v1: dòng 972 nạp three r128 từ CDN, 973-974 questions.js/bank.js, 975-979 hộp báo lỗi,
# 980-3496 script game. Kiểm tra trước để không cắt nhầm nếu v1 đã đổi.
assert 'three.js/r128/three.min.js' in src[971], src[971][:80]
assert src[979] == '<script>' and src[3495] == '</script>', 'v1 đã đổi bố cục: cập nhật các mốc dòng'

head = '\n'.join(src[:971]).replace('<head>', '<head>\n<base href="../../dino/">', 1)
errbox = '\n'.join(src[974:979])
game = '\n'.join(src[980:3495])
tail = '\n'.join(src[3496:])

boot = '''<script type="importmap">{"imports":{"three":"../dino2/vendor/three.module.min.js","three/addons/utils/BufferGeometryUtils.js":"../dino2/vendor/addons/BufferGeometryUtils.js","three/addons/controls/OrbitControls.js":"../dino2/vendor/addons/OrbitControls.js"}}</script>
<script src="questions.js"></script>
<script src="bank.js"></script>
''' + errbox + '''
<script type="module">
import * as T from 'three';
import { V2 } from '../dino2/src/v1bridge.js';
window.THREE=Object.assign({},T);
// Cầu nối sang các module 3D của v2 (src/v1bridge.js). V2.ch: các chương đã đổi sang hình v2 (chương khác vẫn hình v1).
window.V2=V2;
// game.js nạp sau khi trang đã qua DOMContentLoaded: gọi ngay các hàm chờ sự kiện đó, như khi còn là script trong trang
const add=window.addEventListener.bind(window);
window.addEventListener=(t,f,o)=>t==='DOMContentLoaded'&&document.readyState!=='loading'?queueMicrotask(()=>f(new Event(t))):add(t,f,o);
const s=document.createElement('script');s.src='../dino2/play/game.js';s.async=false;document.body.appendChild(s);
</script>'''

out = ROOT / 'dino2/play'
out.mkdir(parents=True, exist_ok=True)
(out / 'index.html').write_text(head + '\n' + boot + '\n' + tail, encoding='utf-8')
(out / 'game.js').write_text(game, encoding='utf-8')
print('đã tạo', out / 'index.html', 'và', out / 'game.js')
