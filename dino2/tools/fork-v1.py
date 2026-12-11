#!/usr/bin/env python3
"""fork-v1.py - tạo dino2/play/ từ dino/index.html (v1), để v2 dùng lại NGUYÊN logic game của v1.

Người dùng chốt ngày 10/12/2026: v2 thay v1 lần lượt từng chương, mọi luật chơi, vật phẩm, tính năng
của v1 phải có ở v2. Cách làm: chép logic v1, chỉ thay phần hình 3D.

Kết quả:
  dino2/play/index.html  phần HTML + CSS của v1, thêm <base href="../../dino/"> để mọi đường dẫn tương đối
                         (img/, icons/, sw.js, progress, words...) vẫn trỏ về /dino/ như cũ;
                         three.js 0.180 (dino2/vendor) nạp qua import map rồi gán vào window.THREE.
  dino2/play/game.js     script game của v1, nạp như script thường sau khi đã có window.THREE.

Hai cách chạy:
  python3 dino2/tools/fork-v1.py --sync   (thường dùng) mang các thay đổi của v1 kể từ lần đồng bộ trước sang
                                          play/ bằng gộp 3 chiều (git merge-file), giữ nguyên các sửa phần hình của v2.
                                          Mốc v1 lần trước ghi ở dino2/play/V1_BASE; xong thì cập nhật mốc.
                                          Có xung đột thì file có dấu <<<<<<< để sửa tay.
  python3 dino2/tools/fork-v1.py --fresh  tách lại từ đầu: GHI ĐÈ mất mọi sửa phần hình trong play/.
"""
import subprocess, sys, tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
PLAY = ROOT / 'dino2/play'
BASE_FILE = PLAY / 'V1_BASE'


BOOT = '''<script type="importmap">{"imports":{"three":"../dino2/vendor/three.module.min.js","three/addons/utils/BufferGeometryUtils.js":"../dino2/vendor/addons/BufferGeometryUtils.js","three/addons/controls/OrbitControls.js":"../dino2/vendor/addons/OrbitControls.js"}}</script>
<script src="questions.js"></script>
<script src="bank.js"></script>
{errbox}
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


def fork(text):
    """Tách dino/index.html của v1 thành (index.html, game.js) cho play/. Mốc tìm theo nội dung, không theo số dòng:
    dòng nạp three r128, 2 dòng questions.js/bank.js, hộp báo lỗi, rồi khối <script> dài nhất là script game."""
    src = text.split('\n')
    i3 = next(i for i, l in enumerate(src) if 'three.js/r128/three.min.js' in l)
    blocks = []
    for gs in (i for i in range(i3, len(src)) if src[i] == '<script>'):
        ge = next(i for i in range(gs + 1, len(src)) if src[i] == '</script>')
        blocks.append((ge - gs, gs, ge))
    _, gs, ge = max(blocks)
    head = '\n'.join(src[:i3]).replace('<head>', '<head>\n<base href="../../dino/">', 1)
    errbox = '\n'.join(src[i3 + 3:gs])
    game = '\n'.join(src[gs + 1:ge])
    tail = '\n'.join(src[ge + 1:])
    return head + '\n' + BOOT.replace('{errbox}', errbox) + '\n' + tail, game


def git(*a):
    return subprocess.run(['git', *a], cwd=ROOT, check=True, capture_output=True, text=True).stdout


def main():
    mode = sys.argv[1] if len(sys.argv) > 1 else ''
    cur_rev = git('log', '-1', '--format=%H', '--', 'dino/index.html').strip()
    new_html, new_game = fork((ROOT / 'dino/index.html').read_text(encoding='utf-8'))
    if mode == '--fresh':
        PLAY.mkdir(parents=True, exist_ok=True)
        (PLAY / 'index.html').write_text(new_html, encoding='utf-8')
        (PLAY / 'game.js').write_text(new_game, encoding='utf-8')
    elif mode == '--sync':
        base_rev = BASE_FILE.read_text().strip()
        old_html, old_game = fork(git('show', base_rev + ':dino/index.html'))
        conflicts = 0
        with tempfile.TemporaryDirectory() as td:
            for name, old, new in (('index.html', old_html, new_html), ('game.js', old_game, new_game)):
                o, n = Path(td, 'old-' + name), Path(td, 'new-' + name)
                o.write_text(old, encoding='utf-8'); n.write_text(new, encoding='utf-8')
                r = subprocess.run(['git', 'merge-file', '-L', 'v2', '-L', 'v1 cũ', '-L', 'v1 mới', str(PLAY / name), str(o), str(n)])
                if r.returncode: conflicts += r.returncode; print('XUNG ĐỘT:', name, r.returncode)
        if conflicts:
            sys.exit('sửa tay các chỗ <<<<<<< rồi chạy lại với --mark')
    elif mode != '--mark':
        sys.exit(__doc__)
    BASE_FILE.write_text(cur_rev + '\n')
    print('play/ đồng bộ với v1', cur_rev[:7])


if __name__ == '__main__':
    main()
