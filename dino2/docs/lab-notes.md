# dino/v2-lab: bản thử 3D cho Đảo Khủng Long v2

> Ghi chép của bản thử đầu tiên (lúc đó nằm ở `dino/v2-lab/`, nay đã chuyển thành `dino2/`). Đường dẫn trong file này là đường dẫn cũ.

Đây là trang thử riêng, không đụng tới game chính `dino/index.html`. Mục đích là xem skill
[3dviz-pro-max](https://github.com/viettranx/3dviz-pro-max) giúp được gì khi làm 3D cho v2.

Mở thử tại `/dino/v2-lab/`. Ép mức chất lượng bằng `?q=low` hoặc `?q=high`.

## Kiến trúc

- Dùng three.js **0.180** qua import map, không có bước build. File nằm trong `vendor/`
  (three.module.min.js + three.core.min.js ~720 KB chưa nén, kèm OrbitControls và BufferGeometryUtils).
- `kits/` chép từ skill (MIT, giấy phép ở `kits/LICENSE-3dviz-pro-max`): `kit-core.js`, `kit-walk.js`,
  `nature/tree-round.js`, `nature/tree-conifer.js`, `nature/rock-cluster.js`. Trong `kit-core.js` đã bỏ
  phần re-export kit-surface/kit-lod vì không chép hai file đó.
- `rigs/` chép từ skill: `lighting-sun.js` (rig mặt trời) và `camera-orbit-follow.js` (camera xoay/theo dõi).
- `src/` là phần tự viết:
  - `dino.js`: khủng long hoạt hình (2 con rex và 1 con cổ dài), dựng bằng code;
  - `island.js`: địa hình, nước, bầu trời, núi lửa, cây dừa, hoa;
  - `bake.js`: gộp mesh để giảm draw call;
  - `main.js`: renderer, hai mức chất lượng, giao diện.

## Phần lấy từ skill

| Phần | Lấy từ skill |
| --- | --- |
| Phong cách hình | `knowledge.style-cartoon`: bầu trời gradient #8fd3f4 → #fdf6e3, sương FogExp2 0.008, ACES exposure 1.1, key:fill ~2.5:1, một rim trắng, kim loại 0, độ nhám 0.7-0.85 |
| Tạo hình khủng long | Đầu to khoảng 1.6 lần, mắt đúng 3 mảng màu, chuyển động phụ (đuôi) trễ sau chuyển động chính, nhún lấy đà trước khi nhảy |
| Dáng đi | `footCycle` (chân chạm đất không trượt), `twoBoneIk` (đùi + cẳng), `routeStep` (pha bước tính theo quãng đường) |
| Cây, đá | Kit `tree-round`, `tree-conifer`, `rock-cluster` |
| Kiểm tra | Chụp ảnh từng góc nhìn rồi tự xem lại theo checklist anti-slop của skill (bóng, hình khối, mật độ) |

## Số đo (Chromium headless, SwiftShader, 1280×720)

| Mức | Draw call | Tam giác | Ghi chú |
| --- | ---: | ---: | --- |
| Cao | ~142 | ~169k | Bóng PCFSoft 2048, DPR tối đa 2, 2.400 khóm cỏ, khối cầu 24×18 |
| Thấp | ~145 | ~82k | Không shadow map, bóng tròn giả dưới chân, DPR 1, 700 khóm cỏ, khối cầu ít mặt hơn |

Nếu dùng kit nguyên trạng, mỗi cây hay cụm đá tốn 15-25 mesh. `bakeStatic` gộp toàn bộ cảnh tĩnh (cây, đá,
bụi, hoa, núi lửa) còn vài mesh, `compactRig` gộp các phần trong mỗi khớp của khủng long. Phần lớn draw call
còn lại là 3 con khủng long (mỗi con khoảng 35 mesh). FPS đo trên SwiftShader (vẽ bằng CPU) không phản ánh
máy thật, cần đo trên điện thoại.

## Vòng chi tiết thứ hai (học từ demo trong examples/ của skill)

- Da vẽ bằng canvas (`src/skin.js`): vảy lục giác nhỏ, sọc hoặc đốm to, tấm bụng, có bump map để vảy nổi.
- Học theo demo Moonwood Stag: chân là khối elip nối hai khớp, có khối cơ ở hông/vai; hàng vảy hạt dọc lưng;
  thêm móng, răng, má, mí mắt (mí sụp khi buồn, nheo khi vui).
- Học theo runtime của các demo: ánh sáng môi trường (IBL) tạo từ bầu trời bằng PMREM, cường độ 0.4.
- Cảnh (`src/detail.js`): lá dừa có lá chét, 2.400 khóm cỏ lay theo gió (một InstancedMesh), bụi cây có quả,
  hoa có cuống, đá ven bờ, khói núi lửa; nước nông/sâu theo khoảng cách tới bờ, có bọt sóng vỗ.

## Hạn chế đã biết

- Cây và lá dừa đã gộp thì không đung đưa được nữa (chỉ cỏ còn lay theo gió).
- Chưa có LOD cho khủng long, và chưa thử chia đôi màn hình hai người chơi.
- Khủng long còn đơn giản: miệng không mở, chưa có biểu cảm mặt riêng cho lúc vui hay buồn.
- Test E2E: `tests/e2e/v2-lab.spec.mjs` kiểm tra cảnh dựng được, không lỗi, ngân sách mức Thấp
  (< 150 draw call, < 150k tam giác) và nút phản ứng chạy được.
