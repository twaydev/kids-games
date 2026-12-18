# Quy tắc làm 3D cho Đảo Khủng Long

Rút ra từ lần review skill [3dviz-pro-max](https://github.com/viettranx/3dviz-pro-max) và bản thử ngày
10/12/2026. Ai sửa hình 3D trong `dino/3d/` (và phần dựng cảnh trong `dino/game.js`), người hay Claude,
đều làm theo file này. Muốn đổi một quy tắc thì sửa file này trong cùng PR và ghi lý do.

## 1. Skill dùng để làm gì

| Dùng skill cho | Không dùng skill cho |
| --- | --- |
| Quy trình 10 bước: ý đồ → phân tích vật thể → cách dựng → dựng → chụp → sửa → báo cáo | Thư viện chạy trong game (không import từ thư mục skill) |
| Số liệu phong cách (`knowledge.style-cartoon`), rig ánh sáng, camera | Logic game, câu hỏi, mạng, âm thanh |
| Kit có sẵn: dáng đi (`kit-walk`), cây, đá; cách dựng sinh vật trong demo | Ngân sách hiệu năng (skill không có, mình tự đặt ở mục 4) |
| Checklist xem hình (`visual-anti-slop`, `inspection-per-frame`) | Post-processing ở mức Nhẹ |

Tra cứu trong skill: `python3 scripts/search.py "<chủ đề>"` rồi `python3 scripts/resolve.py <id>`. Số
liệu lấy về là gợi ý, không phải lệnh: đổi thì đổi cả khối và ghi vào `src/render/look.js`.

## 2. Stack và cách lấy code từ skill

- three.js **0.180** trong `vendor/` (three.module.min.js + three.core.min.js, addons cần dùng). Nạp bằng
  import map trong `dino/index.html`. Không dùng CDN, vì PWA cần chạy offline và CI/sandbox chặn CDN.
- Chưa có bước build. Chỉ thêm Vite khi số đo cho thấy cần (kích thước tải, cache), và quyết định đó
  phải có PR riêng.
- Code chép từ skill nằm trong `lib/skill/`, kèm `LICENSE-3dviz-pro-max` (MIT). Đầu file nào đã sửa thì
  ghi rõ đã sửa gì. Không sửa logic kit nếu chưa cần; thay đổi riêng của game để trong `src/`.

## 3. Phong cách và cách dựng

- Một phong cách duy nhất: `knowledge.style-cartoon`. Gồm ACES với exposure 1.1, key:fill ~2.5:1, một rim
  trắng, sương FogExp2 0.008, bầu trời gradient #8fd3f4 → #fdf6e3, kim loại 0, độ nhám 0.7-0.85 (mắt 0.5).
  IBL lấy từ bầu trời, cường độ 0.4.
- Tránh những thứ skill ghi là "never" cho phong cách này: tông màu nhạt kiểu tả thực, ánh sáng nền trắng
  không pha màu, nền đen phẳng, chỗ nào cũng bóng loáng, camera đặt giữa ngang tầm mắt.
- **Sinh vật** (theo demo Moonwood Stag):
  - Chi là khối elip nối hai khớp, có khối cơ ở vai/hông che chỗ nối với thân. Không dùng ống trụ trơn.
  - Đầu to 1.4-1.8 lần; mắt tối đa 3 mảng màu (trắng, con ngươi, chấm sáng) cộng mí mắt để thể hiện cảm xúc.
  - Chi tiết theo tầng: dáng tổng thể → các phần (móng, răng, gai, hàng vảy hạt) → bề mặt (da vảy vẽ bằng
    canvas, bump map). Làm đúng tầng trên trước rồi mới thêm tầng dưới.
  - Dáng đi: `footCycle` + `twoBoneIk` + `routeStep`. Pha bước tính theo quãng đường để chân không trượt.
  - Chuyển động phụ (đuôi, cổ) trễ sau chuyển động chính; có nhún lấy đà trước khi nhảy.
- **Cảnh:** cây, đá lấy từ kit; lá, cỏ, hoa tự dựng trong `src/world/detail.js`. Bề mặt vẽ bằng canvas, chưa
  dùng file ảnh. GLB chỉ cho "nhân vật chính" ở mức Đẹp, nén meshopt, tải lười.

## 4. Ngân sách hiệu năng (bắt buộc)

| Mức | Draw call | Tam giác | Bóng | DPR | Post |
| --- | ---: | ---: | --- | ---: | --- |
| Nhẹ (`low`, mặc định trên cảm ứng) | ≤ 150 | ≤ 150k | bóng tròn giả | 1 | không |
| Đẹp (`high`) | ≤ 220 | ≤ 300k | PCFSoft 2048 | ≤ 2 | chỉ khi đo thấy đáng |

- Con số nằm trong `src/render/look.js` (`BUDGET`). Test `tests/e2e/hinh3d.spec.mjs` kiểm tra mức Nhẹ ở cả 10 chương.
  Không nới giới hạn để test xanh; vượt thì phải gộp hoặc bớt.
- Kit của skill tốn 15-25 mesh mỗi vật, nên **luôn** gộp: cảnh tĩnh qua `bakeStatic`, sinh vật qua
  `compactRig`. Vật nhỏ số lượng lớn dùng một InstancedMesh, chuyển động bằng shader (xem cỏ).
- Vật đã gộp thì không động được. Vật cần động (khủng long, khói, nước) để riêng và tính vào ngân sách.
- Hai người chơi chia đôi màn hình thì vẽ 2 lần: tổng của cả hai góc nhìn vẫn phải nằm trong ngân sách.
- Máy tự hạ xuống mức Nhẹ nếu dưới 40 FPS sau 3 giây đầu.
- Đảo rộng (bán kính > 120, từ 17/12): đất chia 4×4 mảnh, khối tĩnh gộp theo ô 48 m, cỏ/hoa theo ô 32 m. `cullStatic()`
  trong `game.js` ẩn ô xa camera (mức Nhẹ: khối tĩnh 55 m, cỏ/hoa 24 m) và chuyển con mồi/bụi/rương ở xa sang lớp 1.
  Thêm vật tĩnh mới thì để `mergeStatic` gộp (tự vào danh sách cắt), đừng `scene.add` mesh lẻ ở vùng xa.

## 5. Kiểm tra hình (bước "run and inspect" của skill)

- Sau mỗi thay đổi về hình, chạy `node dino/3d/tools/capture.mjs [thư-mục-ra] [chương,...]` (cần `PW_CHROMIUM`
  nếu Playwright không tự tìm thấy Chromium). Lệnh này mở game thật và chụp màn hình chính, rồi mỗi chương ở
  cả hai mức: góc mặc định, toàn cảnh (thu nhỏ hết), cận cảnh, có 3 bé, câu hỏi và ô trả lời đúng/sai, kèm
  số draw call và tam giác trong `report.json`.
- Mở từng ảnh ra xem, đối chiếu checklist `visual-anti-slop` của skill: dáng có đọc ra không, chỗ nối, mật
  độ chi tiết ở đúng khoảng cách nhìn, ánh sáng, bố cục. Không mô tả khung hình mình chưa xem.
- FPS đo trên SwiftShader (headless) không có giá trị. Hiệu năng thật phải đo trên điện thoại.

## 6. Báo cáo

Mỗi PR về hình ghi rõ: đã dựng gì; đã quan sát gì (kèm ảnh); số đo draw call/tam giác của hai mức; dùng
bản ghi hay kit nào của skill; còn hạn chế gì. Build xanh không có nghĩa là hình đẹp.

## 7. Giữ test

- Giữ hook `window.__v2play` trong `dino/game.js` (`R`, `P`, `prey`, `paused`, `hatch`, `LODS`...) mà test E2E và
  `tools/capture.mjs` dùng.
- Module 3D mới phải có trong `V2MODS` của `dino/sw.js` (tăng `V`) để chơi được khi mất mạng; test
  `tests/data/sw-modules.test.mjs` bắt lỗi quên.

## Khung cảnh tranh vẽ (thử, nhánh thu-khung-canh)
- `src/render/scenic.js`: chương 1 theo ảnh mẫu Tung gửi 18/12 (trời có mây, nắng ấm, tán cây xù có cây lá cam,
  đá có rêu, đường đất, nấm, góc máy thấp hơn). Mọi con số ở khối `SCENE`. Xem bản cũ: thêm `?look=old`.
- Cây và đá chỉ đổi màu đỉnh và pháp tuyến (không thêm mặt, không thêm draw call); nấm là InstancedMesh theo ô 32 m như hoa.
- Cây Quaternius (CommonTree_4, bộ Stylized Nature, giấy phép CC0, file Tung gửi): `tools/bake-quaternius.py` nướng
  `.gltf + .bin` thành `assets/qt-commontree4.js` (thân giảm 3280 -> 387 mặt bằng gộp lưới 0.28 m; lá 786 mặt giữ
  nguyên, tự đổ bóng tán) và ảnh lá trắng `assets/qt/leaves-normaltree.png` (512 px). `src/world/qtree.js` thay một
  phần cây tán tròn (mức Cao 42%, Thấp 25%, chọn theo vị trí): thân gộp vào mergeStatic như cây cũ, tán lá là
  InstancedMesh theo ô 48 m (tô màu lá từng cây). Thân đang nâu trơn vì chưa có `Bark_NormalTree.png`.
- Cây thân xoắn TwistedTree_3 (file từ Drive của Tung): thân 7389 -> 548 mặt (lưới 0.7 m, màu lấy từ ảnh vỏ
  `Bark_TwistedTree.png`), lá giữ 50% tấm (phóng to tấm còn lại) còn 1344 mặt. 30% số cây Quaternius là cây xoắn.
  Mỗi loại có InstancedMesh tán lá riêng theo ô 48 m.
- Đường đá RockPath_Round_Wide: bỏ mặt úp xuống, gộp lưới 0.3 m (3500 -> 495 mặt), màu lấy từ ảnh đá; lát dọc lối mòn
  (`scenic.pathAt`), gộp vào mergeStatic. Bụi lá Plant_7_Big (112 mặt, ảnh lá cắt đúng vùng, 256 px) rải theo ô như nấm,
  chỉ mức Cao. Mức Thấp chỉ dùng cây tán tròn Quaternius (cây xoắn và bụi lá thêm draw call; lần đo 18/12 mức Thấp
  zoom-out 3 bé đã 143/150 draw call, 125k/150k tam giác). Vỏ CommonTree_4 giờ lấy màu từ `Bark_NormalTree.png`.
- `.github/workflows/chup-anh-thu.yml` chỉ để chụp ảnh trên nhánh thử: bỏ đi trước khi gộp.
- Đo trên GitHub 18/12 (capture.mjs, chương 1): Thấp 122/134/101 draw call, 121k/123k/117k mặt (mặc định/toàn cảnh/3 bé);
  Cao 181/216/182 draw call, 286k/308k/296k mặt -> bớt cây Quaternius mức Cao còn 42%, bụi lá 70 x AK.
