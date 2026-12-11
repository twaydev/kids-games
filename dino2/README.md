# Đảo Khủng Long 2 (`/dino2`)

Bản v2 độc lập của Đảo Khủng Long: cảnh 3D mới (three.js 0.180, không build), làm theo
[quy tắc 3D](docs/3d-rules.md) rút ra từ skill 3dviz-pro-max. Game v1 ở `/dino` giữ nguyên.

Hiện có: đảo nhiệt đới, ba chú khủng long đi dạo. Chạm vào một con thì hiện câu hỏi tiếng Anh (từ vựng hoặc
ngữ pháp, cấp Starters/Movers/Flyers, lấy từ ngân hàng câu của v1). Đúng thì khủng long nhảy mừng và bé
được sao; sai thì khủng long cúi đầu và hiện đáp án đúng. Sao và cấp độ được lưu trong máy.
Thêm `?q=low|high` để ép mức hình, `?debug` để hiện số đo.

## Đã chuyển (12/2026): `/dino/` là bản v2, v1 đã bỏ

Game ở `/dino/` giờ là bản v2: `dino/index.html` + `dino/game.js` (logic gốc của v1) chạy trên three.js 0.180
của `vendor/`, phần hình lấy từ các module ở `src/` và `lib/skill/` qua `window.V2` (`src/v1bridge.js`).
Code v1 (three r128 từ CDN), thư mục `play/`, công cụ `tools/fork-v1.py` và job CI "E2E v2 đối chiếu v1" đã bỏ;
`/dino2/play/` chuyển hướng về `/dino/`. Service worker (`dino/sw.js`) lưu sẵn `game.js` và mọi module 3D để
chơi được khi mất mạng. Phần dưới là lịch sử làm v2.

## Hướng chốt ngày 10/12/2026: thay v1 từng chương, giữ nguyên luật chơi

v2 sẽ thay v1 lần lượt từng chương, nên mọi luật chơi, vật phẩm và tính năng của v1 phải có ở v2
(danh sách đối chiếu 293 mục: [docs/v1-parity.md](docs/v1-parity.md)). Cách làm đã chọn: **dùng lại nguyên
logic game của v1, chỉ thay phần hình 3D**.

- `play/` là game đầy đủ của v1 (10 chương, 1 người, chia đôi màn hình, online, đảo riêng, vật phẩm, nhiệm vụ
  ngày...), tách từ `dino/index.html` bằng `tools/fork-v1.py`, chạy trên three.js 0.180 của `vendor/`.
  `<base href="../../dino/">` giữ mọi đường dẫn tương đối (ảnh, sw.js, progress, words) trỏ về `/dino/`,
  nên tiến độ và khóa localStorage của bé dùng chung với v1.
- Phần hình được thay dần trong `play/game.js`, từng chương một, bằng các module 3D ở `src/` theo
  [quy tắc 3D](docs/3d-rules.md). Logic game không đổi.
- **Khi v1 đổi** (`dino/index.html`): chạy `python3 dino2/tools/fork-v1.py --sync` để mang thay đổi sang `play/`
  bằng gộp 3 chiều, giữ nguyên phần hình v2. Nếu không, test E2E_GAME=v2 sẽ hỏng vì test đã theo v1 mới.
- Đối chiếu tự động: `E2E_GAME=v2 npx playwright test` (trong `tests/`) chạy lại toàn bộ test E2E của v1
  trên `play/`. CI chạy việc này ở job "E2E v2 đối chiếu v1" mỗi khi đổi `dino/`, `dino2/` hoặc test.
  Lần đầu (10/12): 103/103 test đạt; sau khi đổi hình chương 1: 104/104 (thêm test ngân sách).
### Cả 10 chương và gói chi tiết chung (10/12)

`V2.ch` là đủ 10 chương. Thử chương chưa chuyển: thêm `?v2ch=5` hoặc `?v2ch=all` vào địa chỉ (chỉ để phát triển).
Thêm cho mọi chương v2, không tốn draw call (`src/render/detail.js`):

- Vân đất và vân cảnh tĩnh theo toạ độ thế giới (mảng lớn + hạt nhỏ, mức Cao có gồ ghề), không lặp ô, không cần UV.
- Nước hồ và biển có sóng: normal map sinh bằng canvas, 2 lớp trượt ngược nhau, đậm dần theo góc nhìn.
- Cỏ đậm ở gốc, sáng ở ngọn. Mức Cao giữ đủ mặt cho khối cầu và tán cây, cảnh tĩnh tô mượt (không flat).
- Mức Cao tự hạ/tăng DPR (bước 0,25) theo tốc độ khung hình trước khi phải xuống mức Thấp.
- Chương 2–10 giữ màu trời, nắng, sương riêng của v1 (biển, rừng sương, làng nấm hoàng hôn, tuyết, hang tối, núi
  lửa...), chỉ lấy tỉ lệ đèn, viền sáng và IBL của v2. Chương tối (hang, núi lửa) giảm IBL và viền sáng theo; đuốc
  trong hang mạnh hơn 1,8 lần để thấy rõ khủng long.

Số lần vẽ WebGL mỗi khung hình (đếm mọi lệnh draw, gồm cả bóng), SwiftShader 1100×700:

| Chương | v1 Cao | v2 Cao | v1 Thấp | v2 Thấp |
| --- | --- | --- | --- | --- |
| 1 Đồng cỏ | 1128 | 309 | 1153 | 93 |
| 2 Bãi biển | 895 | 350 | | 108 |
| 3 Rừng rậm | 919 | 261 | 937 | 118 |
| 4 Làng Nấm | 1522 | 639 | | 121 |
| 5 Trái cây | 904 | 380 | | |
| 6 Núi Tuyết | 810 | 357 | | |
| 7 Thị trấn | 1581 | 608 | | |
| 8 Hang Pha lê | 1055 | 308 | | |
| 9 Đảo Bay | 1295 | 330 | | |
| 10 Núi Lửa | 789 | 329 | | |

FPS đo bằng SwiftShader (vẽ bằng CPU) chỉ dùng để so tương đối: mức Thấp chương 1 từ 3,6 lên 6,5 khung/giây. Chưa đo
trên điện thoại thật.

### Chương 1 (Đồng cỏ) đã chuyển sang hình v2

`V2.ch=[1]` trong `src/v1bridge.js` liệt kê các chương đã chuyển. Ở chương 1, `play/game.js` đổi phần hình:

- Ánh sáng và màu theo `src/render/look.js` (style-cartoon): nắng, trời, viền sáng, môi trường PMREM.
  Các chương chưa chuyển giữ ánh sáng v1, chỉ nhân cường độ với π cho đúng chuẩn đo sáng của three 0.180.
- Da khủng long vẽ bằng `src/dinos/skin.js` (vảy, bụng có tấm). Khủng long, con mồi, bé được gộp bằng
  `compactRig` (gộp theo màu đỉnh), bụi, tổ, trứng, cảnh tĩnh được gộp bằng `bakeStatic`/`mergeStatic`
  chia theo ô 48 m để camera vẫn bỏ được phần ngoài khung nhìn.
- Mức Thấp: không shadow map, dùng bóng mềm (blob) dưới chân; cỏ còn 25%; hình cầu và tán cây ít mặt hơn;
  con mồi xa hơn 26 m ẩn chân.
- Luật chơi, vật phẩm, câu hỏi, điểm, điều kiện thắng giữ nguyên code của v1.

Số đo (SwiftShader, 1100×700, mức Thấp, góc nhìn mặc định): v1 trên three 0.180 là 233 draw call và 414k tam
giác; v2 là khoảng 77–108 draw call và 108–113k tam giác, 139 draw call khi có 3 bé. Mức Cao: 110–172 draw
call, 158–172k tam giác. Test `dino2/play chương 1` trong `tests/e2e/dino2.spec.mjs` giữ ngân sách này.

Hạn chế còn biết:
- Thu nhỏ hết cỡ ở mức Thấp vượt ngân sách: khoảng 164 draw call khi chưa có bé, khoảng 250 khi có 3 bé.
- Hoa thành khối nhiều mặt nhỏ (trông như viên đá màu) để giảm tam giác.
- Đồ trang trí của v1 vẫn là hình cũ, chỉ đổi ánh sáng và vật liệu; chưa vẽ lại theo bộ kit của skill.
- Chưa đo trên điện thoại thật.

- `index.html` (gốc `/dino2/`) vẫn là bản thử hình ban đầu, dùng để chụp ảnh và thử module 3D.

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
play/                 game v1 chạy trên three 0.180 (index.html + game.js), nơi thay hình từng chương
tools/fork-v1.py      --sync: mang thay đổi mới của v1 sang play/ (gộp 3 chiều, mốc ở play/V1_BASE)
tools/capture.mjs     chụp các khung hình phải xem lại sau mỗi thay đổi
docs/                 3d-rules.md (quy tắc), lab-notes.md (ghi chép bản thử)
```

## Lộ trình

| Giai đoạn | Nội dung | Trạng thái |
| --- | --- | --- |
| 0. Khởi động | Khung module, quy tắc, cảnh đảo, 3 khủng long, vòng câu hỏi đầu tiên, test E2E | xong |
| 0b. Chương 1 trên logic v1 | Fork v1 vào `play/`, đổi hình chương 1, đối chiếu toàn bộ test v1 | xong, chờ review |
| 1. Đo trên máy thật | Đo FPS/draw call trên điện thoại cũ và máy tính bảng, chỉnh ngân sách | tiếp theo |
| 2. Lối chơi | Chương/bản đồ, nhiệm vụ, đủ dạng câu của v1 (nghe, đọc, nói), tiến độ ôn tập | |
| 3. Khủng long | Thêm loài, biểu cảm khuôn mặt, LOD, khủng long con | |
| 4. Hai người chơi | Chia đôi màn hình trong ngân sách, chơi online qua Worker hiện có | |
| 5. PWA | Service worker riêng cho `/dino2`, chạy offline | |
| 6. Build | Quyết định có thêm Vite hay không, dựa trên số đo tải | |
