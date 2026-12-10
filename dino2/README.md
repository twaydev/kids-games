# Đảo Khủng Long 2 (`/dino2`)

Bản v2 độc lập của Đảo Khủng Long: cảnh 3D mới (three.js 0.180, không build), làm theo
[quy tắc 3D](docs/3d-rules.md) rút ra từ skill 3dviz-pro-max. Game v1 ở `/dino` giữ nguyên.

Hiện có: đảo nhiệt đới, ba chú khủng long đi dạo. Chạm vào một con thì hiện câu hỏi tiếng Anh (từ vựng hoặc
ngữ pháp, cấp Starters/Movers/Flyers, lấy từ ngân hàng câu của v1). Đúng thì khủng long nhảy mừng và bé
được sao; sai thì khủng long cúi đầu và hiện đáp án đúng. Sao và cấp độ được lưu trong máy.
Thêm `?q=low|high` để ép mức hình, `?debug` để hiện số đo.

## Cấu trúc

```
index.html            import map, giao diện câu hỏi
vendor/               three 0.180 + OrbitControls, BufferGeometryUtils
lib/skill/            code chép từ 3dviz-pro-max (MIT): kit-core, kit-walk, cây, đá, rig mặt trời, camera
src/render/           look.js (phong cách + ngân sách), renderer.js (cảnh, đèn, IBL, chất lượng), bake.js
src/world/            island.js (địa hình, nước, cây cối), detail.js (lá dừa, cỏ, bụi, hoa, khói)
src/dinos/            dino.js (rex, cổ dài, dáng đi, cảm xúc), skin.js (da vẽ bằng canvas)
src/game/             questions.js (đọc window.QBANK của v1)
src/main.js           khởi động, vòng chơi, hook window.__v2
tools/capture.mjs     chụp các khung hình phải xem lại sau mỗi thay đổi
docs/                 3d-rules.md (quy tắc), lab-notes.md (ghi chép bản thử)
```

## Lộ trình

| Giai đoạn | Nội dung | Trạng thái |
| --- | --- | --- |
| 0. Khởi động | Khung module, quy tắc, cảnh đảo, 3 khủng long, vòng câu hỏi đầu tiên, test E2E | xong |
| 1. Đo trên máy thật | Đo FPS/draw call trên điện thoại cũ và máy tính bảng, chỉnh ngân sách | tiếp theo |
| 2. Lối chơi | Chương/bản đồ, nhiệm vụ, đủ dạng câu của v1 (nghe, đọc, nói), tiến độ ôn tập | |
| 3. Khủng long | Thêm loài, biểu cảm khuôn mặt, LOD, khủng long con | |
| 4. Hai người chơi | Chia đôi màn hình trong ngân sách, chơi online qua Worker hiện có | |
| 5. PWA | Service worker riêng cho `/dino2`, chạy offline | |
| 6. Build | Quyết định có thêm Vite hay không, dựa trên số đo tải | |
