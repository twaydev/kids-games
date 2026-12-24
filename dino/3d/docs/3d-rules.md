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
- **Ngân sách theo góc nhìn (từ 22/12):** mức Nhẹ phải giữ ≤150 draw call ở góc mặc định, khi đã nở 3 bé và khi zoom-out hết cỡ
  (`tests/e2e/hinh3d.spec.mjs` đo cả ba cho mọi chương). Còn vượt (mức trần ghi trong `OVER` của test, mục tiêu vẫn là 150): chương 4,
  8, 9 khi zoom-out, chương 8 và 13 khi có 3 bé. Cách đã dùng để giảm, làm tiếp cho chương còn vượt theo cách này:
  - Đồ dựng trong `build()`/`landmarks` của chương phải qua `mergeStatic` (gộp cuối `build()` như chương 4, 7) hoặc `V2.compactRig`
    (quầy chợ, luống vườn chương 5); phần cử động riêng (kim đồng hồ) tách ra trước khi gộp.
  - Bụi/vật nhặt riêng của chương (`CHM.bush`, `CHM.pick.bush`): `bushLo` trong `game.js` gộp phần đứng yên vào lá bụi tĩnh và gộp mesh
    vật nhặt. Mesh trong suốt cùng vật liệu màu đỉnh gắn `userData.mergeT` thì `compactRig` vẫn gộp (khối băng chương 6).
  - Nhiều mesh phát sáng rải khắp đảo thì dùng chung một vật liệu mỗi màu rồi gộp (cụm pha lê chương 8).
  - Máy quay lùi cao (y > 30): ẩn chim, bướm, dấu chân; con mồi, bụi, rương chỉ giữ trong 42 m quanh chỗ đang nhìn.
  - `lodTick`: khủng long nền (dân làng, đàn, bé theo sau) chỉ giữ rig đầy đủ tới hết 110 mesh (40 khi zoom ra), con xa hơn 14 m dùng bản
    một mesh. Rig người chơi luôn đầy đủ.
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

## 8. Khủng long Gobkit (chương có cờ `gob`)

- Bộ [Gobkit Free Dinosaur Pack](https://gobkit.itch.io/gobkit-free-dinosaur-pack), CC0, nằm ở `dino/3d/assets/gobkit/`
  (kèm README và giấy phép). Mỗi con là 1 SkinnedMesh 500-1000 tam giác, chung atlas màu, một clip 24 FPS chia
  idle 0-29, attack 30-59, walk 90-119 (`dead` 60-89 chưa dùng).
- `dino/3d/src/dinos/gob.js` tạo hình có cùng "hợp đồng" với `makeDino` (g, b, head, tail, lids, jaw, fts, arms,
  neck, back, MC, MB, base, tagY) nên mũ, đồ đeo, buff, thẻ tên không phải sửa. Phần Gobkit không có thì là Object3D rỗng.
  `animDino` gọi `V2.gob.step` thay cho dáng đi dựng tay.
- Bật theo chương bằng `gob: 1` trong `dino/chapters.js`; thử chương khác bằng `?gob=1`, tắt bằng `?gob=0`. Chỉ chương
  bật cờ mới tải `gob.js`, GLTFLoader và 10 file glb (~1.1 MB). Tải lỗi thì game dùng khủng long dựng tay.
- Không qua `compactRig`/`farLod`/`outline` (một SkinnedMesh đã là 1 draw call). `frustumCulled = false` vì hộp bao
  của skin tính ở tư thế gốc.
- Gói không có Cổ dài và Parasaurolophus: mượn Plesiosaurus và Carnotaurus. Màu da khác xanh mặc định thì nhân 50%
  màu đó với atlas, nên màu tối/tím ra bẩn hơn bản dựng tay.
- Cây và đá cùng chương: `dino/3d/assets/megakit/megakit.json` là cây/đá Quaternius Stylized Nature MegaKit (CC0) đã
  nướng sẵn (màu lấy từ texture thành màu đỉnh, giảm poly bằng meshoptimizer: cây ~1.2-1.6k tam giác bản gần, ~0.5k bản xa,
  thân gỗ giữ riêng, đá 100-500). `jungle.loadMega()` tải file, `enable(..., {mega: true})` đổi loài v1
  round/fruit/oak/maple/mango/birch -> mkTree, conifer/pine/spruce -> mkPine, stone -> mkRock. Cây dựng bằng
  acacia -> mkTree, palm/baobab -> mkTwist (TwistedTree_2, đổi kênh đỏ/xanh cho lá ra màu xanh). Bụi quả dùng Bush_Common (`jungle.bushMesh`), quả hái được vẫn là bản v1.
