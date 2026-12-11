# Code riêng của từng chương (`dino/ch/chN.js`)

Mỗi chương có thể đặt code riêng ở `dino/ch/chN.js`. File này **chỉ được tải khi mở đúng chương đó**
(`dino/index.html` nạp nó ngay trước `game.js`), nên thêm chương không làm nặng các chương khác.

## Thêm một chương

1. Thêm một mục vào `CHAPTERS` trong `dino/chapters.js` (số chương nối tiếp), đặt `mod: 1`.
2. Thêm ảnh `dino/img/chN.jpg`.
3. Viết `dino/ch/chN.js`:

```js
/* Chương N: ... */
DinoCh(N, G => {
  // biến riêng của chương
  return {
    intro: 'Câu giới thiệu hiện khi vào chương.',
    build() { /* dựng cảnh: G.THREE, G.mesh, G.scene, G.hAt ... */ },
    tick(dt) {},
    cand(p, q, k) { /* chỗ làm nhiệm vụ gần khủng long p (vị trí q): trả {type, pos, o, lbl} (lbl: chữ trên nút) hoặc không trả gì.
                       Được hỏi sau mồi lớn, con mồi, rương, quà, Mầm; trước bụi quả, tổ trứng, hồ nước. */ },
    act(p, c) { /* p bấm nút ở chỗ c: trả true nếu chương đã xử lý */ },
    world(k, i, p, pi, x) { /* thay đổi thế giới chung tên k: trả true (hoặc giá trị gửi kèm) nếu đã xử lý */ },
    snap() { return {}; },  apply(cx, s) {}, // trạng thái riêng: lưu máy, ảnh chụp đảo, đồng bộ online (khóa cx; s là cả bản lưu/tin)
    done() { return false; },               // xong chương chưa (không có thì dùng goal/goalOn như cũ)
    guide(p) { return []; },                // các điểm chỉ đường cho bé
    // Tùy chọn, cho cảnh chung: lmk (các địa điểm, có tên tiếng Anh n), tone (bảng màu tán cây), tuft (màu bụi cỏ),
    // flowers (số hoa), crit (loài thú nhỏ), glare (màu mặt trời lúc nắng chói), decor() (đồ trang trí, gọi đúng chỗ
    // của trang trí chương trong game.js), castle(g, add, T) (công trình hiện dần theo mục tiêu, như lâu đài cát).
  };
});
```

4. Không cần sửa `sw.js`: nó đọc `chapters.js` và tự lưu sẵn mọi file chương có `mod: 1`.

## Cổng `G`

`G` cho file chương dùng các thứ của `game.js` (xem `const G=` trong `game.js`): `THREE`, `V2`, `CH`, `CHC`, `scene`,
`P`, `NET`, `mesh`, `S`, `hAt`, `rnd`, `freeSpot`, `solids`, `WR`, `LAKE`, `LMK`, `FX`, `SFX`, `panOf`, `toast`,
`floatText`, `say`, `ask`, `makeQ`, `feed`, `world`, `send`, `has`, `dist`, `shells` (đọc/ghi), `goalN`, `castleUpd`,
`EVT`, `started`, `paused`, `makeCountQ`, `makeCritter`, `G0`, `faceC`, `villager`, `canopy`. Đọc qua getter, nên chỉ dùng **bên trong móc**, không dùng ngay lúc tạo. Cần thêm thứ gì
thì thêm getter vào `G`, đừng đụng biến của game bằng cách khác.

## Luật

- Giữ đúng game rule cũ khi dời code chương 2–10 sang đây: cùng câu hỏi, cùng số sao, cùng mục tiêu, cùng thứ tự
  gọi `rnd()` (thế giới dựng từ hạt giống cố định; đổi thứ tự là đổi vị trí mọi thứ phía sau).
- Thay đổi thế giới chung luôn đi qua `G.world(k, i, pi)` để máy chủ phòng quyết định khi chơi online.
- Hình 3D theo `dino/3d/docs/3d-rules.md` (ngân sách mức Thấp, gộp mesh, chụp ảnh tự xem lại).

## Chương cũ đã dời sang đây

- Chương 5 (`ch5.js`): chợ, 6 ô vườn, đàn chim. Trạng thái vườn vẫn đi trong khóa `pl` cũ (móc `pl()`), để máy bản cũ
  và bản mới chơi chung một đảo vẫn hiểu nhau.
