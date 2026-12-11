# Ghi chú cho Claude khi làm việc trong repo này

Người dùng viết tiếng Việt: trả lời, viết commit, viết chú thích code bằng tiếng Việt.

## Đảo Khủng Long v2 (`/dino2`) và skill 3dviz-pro-max

v2 là game độc lập ở `dino2/`, không sửa `dino/` (v1). Hai bản chỉ dùng chung dữ liệu câu hỏi
`dino/questions.js`, và v2 chỉ đọc file này. Cách dùng skill
[3dviz-pro-max](https://github.com/viettranx/3dviz-pro-max) dưới đây rút ra từ lần review ngày 10/12/2026.
Quy tắc đầy đủ và lý do nằm ở [dino2/docs/3d-rules.md](dino2/docs/3d-rules.md). Đọc file đó trước khi sửa
bất cứ thứ gì về hình 3D trong `dino2/`.

**Sửa `dino/index.html` (v1) thì phải đồng bộ sang v2:** chạy `python3 dino2/tools/fork-v1.py --sync` (gộp 3 chiều
vào `dino2/play/`, giữ phần hình v2), rồi chạy test với `E2E_GAME=v2`. Không đồng bộ thì job CI "E2E v2 đối chiếu v1"
sẽ đỏ vì test đã theo giao diện v1 mới.

Tóm tắt:

1. **Skill là hướng dẫn mỹ thuật và quy trình kiểm tra, không phải thư viện chạy.** Không import gì từ thư
   mục skill lúc chạy. Kit/rig cần dùng thì chép vào `dino2/lib/skill/` (giấy phép MIT đi kèm), ghi rõ chỗ đã sửa.
2. **Stack:** three.js 0.180 để sẵn trong `dino2/vendor/`, nạp bằng import map, không CDN, chưa có bước build.
3. **Phong cách:** `knowledge.style-cartoon`, các con số nằm trong `dino2/src/render/look.js`. Không tự đổi lẻ
   từng con số.
4. **Ngân sách:** mức Thấp ≤ 150 draw call và ≤ 150k tam giác, không shadow map, không post-processing, DPR 1.
   Test E2E kiểm tra ngân sách này, không được nới giới hạn để test xanh.
5. **Gộp mesh là bắt buộc:** cảnh tĩnh qua `bakeStatic`, khủng long qua `compactRig`. Vật nhỏ số lượng lớn
   (cỏ, hoa) dùng InstancedMesh.
6. **Mỗi thay đổi về hình phải chụp ảnh và tự xem lại** (`node dino2/tools/capture.mjs`): toàn cảnh, cận
   cảnh, trạng thái vui/buồn, cả hai mức chất lượng. Không mô tả khung hình mình chưa xem.
7. **Báo cáo trung thực:** tách rõ phần đã dựng, phần đã quan sát, số đo, hạn chế; ghi bản ghi nào của skill
   đã thực sự dùng.
