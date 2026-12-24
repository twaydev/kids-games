# Ghi chú cho Claude khi làm việc trong repo này

Bản đồ tài liệu: [README.md](README.md). Kiến trúc và luồng câu hỏi/chấm nói có sơ đồ ở [docs/](docs/). Đổi cách chạy của game, Worker hay luồng câu hỏi thì cập nhật sơ đồ tương ứng.

Người dùng viết tiếng Việt: trả lời, viết commit, viết chú thích code bằng tiếng Việt.

## Đảo Khủng Long (`/dino`, phần 3D ở `dino/3d`) và skill 3dviz-pro-max

Cách dùng skill
[3dviz-pro-max](https://github.com/viettranx/3dviz-pro-max) dưới đây rút ra từ lần review ngày 10/12/2026.
Quy tắc đầy đủ và lý do nằm ở [dino/3d/docs/3d-rules.md](dino/3d/docs/3d-rules.md). Đọc file đó trước khi sửa
bất cứ thứ gì về hình 3D.

**`/dino/` là bản v2** (v1 đã bỏ): trang `dino/index.html`, logic game `dino/game.js`, phần 3D là module ES trong
`dino/3d/src/` và `dino/3d/lib/skill/` (qua `window.V2`, `dino/3d/src/v1bridge.js`). Thư mục `dino2/` cũ đã bỏ. Thêm module 3D mới thì phải thêm vào
danh sách `V2MODS` của `dino/sw.js` (và tăng số phiên bản `V`) để chơi được khi mất mạng.

**Chương:** tên, mục tiêu, huy hiệu, thông tin bản đồ của mọi chương nằm ở `dino/chapters.js` (game, progress, words,
sw cùng đọc). Code riêng của chương đặt ở `dino/ch/chN.js` (`mod: 1`), chỉ tải khi mở chương đó; cách viết và các móc
xem `dino/ch/README.md`. Chương mới viết thẳng vào `dino/ch/`, không thêm nhánh `if(CH===N)` vào `game.js`.
Worker nhận đảo chung tới chương `MAXCH_PUB` (30) trong `cloud/worker.js`: vượt số đó thì tăng lên.

Tóm tắt:

1. **Skill là hướng dẫn mỹ thuật và quy trình kiểm tra, không phải thư viện chạy.** Không import gì từ thư
   mục skill lúc chạy. Kit/rig cần dùng thì chép vào `dino/3d/lib/skill/` (giấy phép MIT đi kèm), ghi rõ chỗ đã sửa.
2. **Stack:** three.js 0.180 để sẵn trong `dino/3d/vendor/`, nạp bằng import map, không CDN, chưa có bước build.
3. **Phong cách:** `knowledge.style-cartoon`, các con số nằm trong `dino/3d/src/render/look.js`. Không tự đổi lẻ
   từng con số.
4. **Ngân sách:** mức Thấp ≤ 150 draw call và ≤ 150k tam giác, không shadow map, không post-processing, DPR 1.
   Test E2E kiểm tra ngân sách này, không được nới giới hạn để test xanh.
5. **Gộp mesh là bắt buộc:** cảnh tĩnh qua `bakeStatic`, khủng long qua `compactRig`. Vật nhỏ số lượng lớn
   (cỏ, hoa) dùng InstancedMesh.
6. **Mỗi thay đổi về hình phải chụp ảnh và tự xem lại** (`node dino/3d/tools/capture.mjs`, chụp game thật): góc mặc
   định, toàn cảnh, cận cảnh, có bé, câu hỏi và trả lời đúng/sai, cả hai mức chất lượng. Không mô tả khung hình mình chưa xem.
7. **Báo cáo trung thực:** tách rõ phần đã dựng, phần đã quan sát, số đo, hạn chế; ghi bản ghi nào của skill
   đã thực sự dùng.
