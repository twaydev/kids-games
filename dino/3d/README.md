# Phần 3D của Đảo Khủng Long (`dino/3d/`)

Game ở `/dino/`: trang `dino/index.html`, logic game `dino/game.js`. Thư mục này chứa phần dựng hình 3D mà game nạp
qua import map (three.js 0.180, không CDN, không bước build) và cầu nối `window.V2` (`src/v1bridge.js`).

Trước 11/12/2026 phần này nằm ở `/dino2/` (bản thử v2 và bản chơi `/dino2/play/`). Từ PR #19, `/dino/` chạy bản v2
và v1 (three r128) đã bỏ; đường dẫn `/dino2/...` cũ chuyển về `/dino/` (vercel.json).

Quy tắc khi sửa hình: [docs/3d-rules.md](docs/3d-rules.md). Đọc trước khi sửa.

```
vendor/                   three 0.180 (module + core) và addons/BufferGeometryUtils.js
src/v1bridge.js           cầu nối window.V2 mà dino/game.js gọi: chương dùng hình v2, gộp mesh, kit, LOD
src/render/look.js        số liệu phong cách cartoon và ngân sách (BUDGET)
src/render/bake.js        bakeStatic, compactRig, farLod (gộp mesh, LOD xa)
src/render/detail.js      vân đất, nước gợn sóng, DPR tự động
src/dinos/skin.js         da khủng long
src/world/kitdecor.js     cây/đá từ bộ mẫu của skill, bản rút gọn cho mức Thấp
src/world/chapterdecor.js pha lê, lá dừa/chuối, gộp nhóm mesh
lib/skill/                code chép từ 3dviz-pro-max (MIT), xem lib/skill/README.md
tools/capture.mjs         chụp ảnh game thật để tự xem sau mỗi thay đổi về hình
```

Thêm module mới thì thêm vào `V2MODS` trong `dino/sw.js` và tăng `V`, nếu không lần đầu mở khi mất mạng sẽ hỏng
(test `tests/data/sw-modules.test.mjs` kiểm tra). Ngân sách mức Thấp của 10 chương kiểm tra ở
`tests/e2e/hinh3d.spec.mjs`.
