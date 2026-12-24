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
    // Cảnh và luật chung (thêm khi tách chương 6): env() (chỉnh sương, bầu trời), ground (màu nền xa), tint [màu, mức, nhiễu]
    // (phủ màu lên đất), smooth (đất mịn), mt (màu núi xa), rock (màu đá), grassK (hệ số mật độ cỏ), flakes (chương tự có
    // tuyết rơi), bush(g) (dựng "bụi" của chương trong nhóm g, trả nhóm br), bushTx {lbl, got, hint} (chữ cho bụi; có nó thì
    // mỗi bụi lấy được tính vào mục tiêu như vỏ sò), bushQ(p) (câu hỏi khi lấy bụi), cold(p) (hệ số đói vì lạnh),
    // hud() (chữ thêm sau số mục tiêu).
    // Tùy chọn (thêm khi tách chương 3): slots ({id:[x,z,r]} các chỗ cây/đá phải tránh), trees, tufts (số cây, số bụi cỏ),
    // landmarks() (dựng địa điểm ngay trước khi gộp mesh tĩnh), map(force) (vẽ khung #tmap, gọi từ mapUpd và lúc vào chương),
    // guideMsg (chữ khi bấm chỉ đường mà guide trả mảng rỗng).
  };
});
```

4. Không cần sửa `sw.js`: nó đọc `chapters.js` và tự lưu sẵn mọi file chương có `mod: 1`.
5. Chương mới (11 trở đi) còn cần: `mis: [biểu tượng, chữ]` trong `chapters.js` (thẻ nhiệm vụ), từ chủ đề `THEME[N]`
   trong `questions.js` (mỗi cấp 10 từ, gợi ý không lộ đáp án), vật thưởng `{..., rw: N}` trong `ITEMS` của `game.js` kèm
   hình đeo trong `equip()`, test `tests/e2e/chN.spec.mjs`. Câu tiếng Anh cố định của chương (thẻ nhiệm vụ...) đặt ngoài
   `DinoCh` và đẩy vào `globalThis.DINO_TTS` để `tools/tts_harvest.py` tạo sẵn tiếng (mẫu: `ch11.js`), rồi thêm vào
   `tts-list.txt`. Chương 11 là mẫu đầy đủ cho cách làm này.

## Chương dùng khung chung `dino/kit.js` (21 trở đi)

Chương 21–40 không tự viết móc: mỗi chương chỉ là dữ liệu, `dino/ch/chN.js` gọi `DinoKit(N, SPEC)` (hàm này nằm ở `chapters.js`,
đăng ký `DinoCh` và đẩy câu tiếng Anh cố định vào `DINO_TTS`). Cách chơi giống chương 11: thẻ gợi ý theo cấp, tìm đúng vật,
trả lời đúng thì vật đi theo, dẫn tới điểm giao rồi bấm "Giao". Mô tả SPEC (địa điểm, 8 vật dựng bằng khối, thẻ, câu hỏi, `look`)
nằm ở đầu `dino/kit.js`; mẫu là `ch21.js`.

Thêm một chương kiểu này:
1. `chapters.js`: mục chương có `mod: 1, kit: 1` và `item: {id, n, fx, ic, col, col2}` (vật thưởng, game.js tự thêm vào `ITEMS`,
   là một chiếc mũ cùng kiểu, đổi màu; +5 sao mỗi lần giao). Chương có `kit` thì `index.html` nạp thêm `kit.js` trước file chương.
2. `questions.js`: từ chủ đề `THEME[N]` (khối `KIT-THEME-BEGIN…END` ở cuối file).
3. `img/chN.jpg`, câu cố định vào `tts-list.txt`, nâng `MAXCH_PUB` ở `cloud/worker.js` nếu vượt, tăng `V` của `sw.js`.
4. Test: `tests/e2e/kit.spec.mjs` tự chạy thêm chương có `kit` (không cần spec riêng).
Chương cần cách chơi riêng (đấu boss, chạy đua…) thì viết đầy đủ như chương 11–20, không dùng khung này.

## Cổng `G`

`G` cho file chương dùng các thứ của `game.js` (xem `const G=` trong `game.js`): `THREE`, `V2`, `CH`, `CHC`, `scene`,
`P`, `NET`, `mesh`, `S`, `hAt`, `rnd`, `freeSpot`, `solids`, `WR`, `LAKE`, `LMK`, `FX`, `SFX`, `panOf`, `toast`,
`floatText`, `say`, `ask`, `makeQ`, `feed`, `world`, `send`, `has`, `dist`, `shells` (đọc/ghi), `goalN`, `castleUpd`,
`EVT`, `TIDE`, `tSec`, `track`, `mapUpd`, `LV`, `jit`, `V2LOD`, `WATER_Y`, `started`, `paused`, `makeCountQ`, `makeCritter`, `G0`, `faceC`, `villager`, `canopy`. `DYNC` (vật động ẩn khi ở xa: đẩy nhóm của chương vào đây). Đảo rộng: `ISLK` (hệ số bán kính, √5), `AK` (hệ số diện tích, 5), `WR0` (bán kính gốc của chương), `RS` (chỉ ghi: chọn dòng `rnd()`). Đọc qua getter, nên chỉ dùng **bên trong móc**, không dùng ngay lúc tạo. Cần thêm thứ gì
thì thêm getter vào `G`, đừng đụng biến của game bằng cách khác.

`cheer(p, đúng, chữ?)`: hiệu ứng trả lời đúng (pháo hoa) / sai (chữ động viên lớn) giống bảng câu hỏi. Câu nào bé trả lời
ngay trên đảo, không qua `ask()` (chọn đúng chỗ đào, đúng nhà, đúng con theo lời đọc…), thì gọi nó. Câu qua `ask()` đã có sẵn, đừng gọi thêm.

## Luật

- Giữ đúng game rule cũ khi dời code chương 2–10 sang đây: cùng câu hỏi, cùng số sao, cùng mục tiêu, cùng thứ tự
  gọi `rnd()` (thế giới dựng từ hạt giống cố định; đổi thứ tự là đổi vị trí mọi thứ phía sau).
- Đảo rộng gấp 5 về diện tích (17/12): `WR` = `wr` × `ISLK`. Chỗ nào chương đặt số bán kính cố định (bờ biển, vùng
  triều...) thì nhân `G.ISLK`. Đồ trang trí rải theo diện tích thì lặp `số cũ × G.AK`: phần cũ (n < số cũ) giữ nguyên chỗ
  và dòng `rnd()` cũ trong bán kính `G.WR0`, phần thêm đặt `G.RS = 1` và rải ở vành mới `[WR0, WR]`, xong thì `G.RS = 0`
  (mẫu: `ch5.js` cuộn rơm). Nhờ vậy giữa đảo y như trước, góc nhìn đầu không nặng thêm.
- Thay đổi thế giới chung luôn đi qua `G.world(k, i, pi)` để máy chủ phòng quyết định khi chơi online.
- Hình 3D theo `dino/3d/docs/3d-rules.md` (ngân sách mức Thấp, gộp mesh, chụp ảnh tự xem lại).

## Móc tùy chọn cho cảnh và luật chung

Các móc dưới đây sinh ra khi dời chương 2–10 khỏi `game.js`. Mọi móc đều tùy chọn; không có thì lõi dùng giá trị mặc định.

| Nhóm | Móc |
|---|---|
| Trời, sương | `sky {fog, top, mid, bot, near, far, gnd}` (màu), `skyc {top, mid, bot}`, `atmo()` (tự đặt trời/sương/nắng), `env()` (chỉnh sương, bầu trời), `look()` (trước IBL), `wxLook()` (trước khi thời tiết lưu màu gốc), `moonSun [màu, cỡ]`, `roof` (có trần: không mặt trời, không mây), `clouds` (số mây), `glare` (màu nắng chói), `wx {moon, stars, ffly, rain, glare...}` (thời tiết riêng, chương 19: trăng sao đom đóm) |
| Đảo, địa hình | `wr` (bán kính đảo), `isl` (đảo nổi; đảo 0 là đảo chính), `coast` (đảo giữa biển), `noFar` (không núi lửa/núi xa/rừng xa), `lift(x,z,d)` (độ cao thêm), `paint(c,x,z,h)` (tô màu đất), `ground` (màu nền xa), `soil [màu, độ pha, độ lệch]`, `tint [màu, mức, nhiễu]`, `grain [micro, scale]`, `smooth`, `mt` / `mtn [hệ số cao, hệ số nâng, màu]` (núi xa), `sea()` (dựng biển), `wrCut()` (bán kính đi lại lúc này) |
| Cây cỏ, đá, thú | `tone` (bảng màu tán), `palm`, `trees [số cây, bán kính trống]`, `farTrees: 0`, `tufts`, `tuft` (màu bụi cỏ), `grass [tỉ lệ, bán kính]`, `grassK` (hệ số mật độ cỏ), `bare` / `sparse` (cỏ thưa), `flowers`, `flR`, `rock` / `rockC` (màu đá), `clear [x, z, r]` (chỗ không đặt đá), `crit` (loài thú nhỏ), `flakes` |
| Dựng | `lmk` (địa điểm), `slots` (chỗ đào), `decor()` (đúng chỗ trang trí chương), `landmarks()` (trước gộp tĩnh), `build()`, `castle(g, add, T)` + `castleAt [x, z]`, `castleR`, `castleOpen` (công trình hiện dần theo mục tiêu) |
| "Bụi" nhặt đồ | `bush(g, n)` → `[br, bán kính chặn]`; `berry {lbl, hint, got}` / `bushTx {lbl, got, hint}` (chữ, bụi tính vào mục tiêu); `bushQ(p)` (câu hỏi); `pick {lbl, name, got, q(p), bush(g, n)}`; `covered(b)` |
| Cờ chung `FLG` (khóa `fl`) | `flags` (số ô), `flagVis(i, fx)`, `flagMsg` |
| Luật, giao diện | `right(p)` / `good(p)` (bé vừa trả lời đúng), `cold(p)` (hệ số đói), `spd(p)` (hệ số tốc độ chạy, như tăng tốc ở cổng đua chương 13), `warn(p)` (cảnh báo trên thẻ bé), `hud()` (cả dòng mục tiêu; rỗng thì mặc định), `misT()` (dòng nhiệm vụ), `panel(force)` / `map(force)` / `mapUpd(force)` (khung `#tmap`), `peer(p, m)` (tin `me` của máy khác), `shUpd()`, `drUpd()` (đấu rồng, khóa `dr`), `guideMsg`, `mixThemes`, `pl()` (khóa `pl` cũ) |

Thứ cố ý để ở lõi vì nhiều chương dùng: `TIDE` (thủy triều/sương mù/bão tuyết), bụi `bushes`, `FLG`/`flagsSet`,
`DR`/`drSet`, `ISL` (địa hình), `makeCountQ`/`makeOrderQ`/`makeFlyQ` (chương 10 ôn lại), `villager`/`vils`, khung `#tmap`
trong `index.html`. Khóa bản lưu và tin online giữ như cũ (`pl`, `fl`, `dr`, `bush`, `pc`) để máy bản cũ và mới chơi chung.

## Test và CI
CI chỉ chạy test E2E liên quan tới file đã đổi (`tests/ci/rules.mjs`). Đổi `dino/ch/chN.js` thì chạy `tests/e2e/chN.spec.mjs`,
"chapter N starts", ngân sách 3D chương N và các test ghi trong `CH_EXTRA`. Test ở file khác mà dùng chương N (vd `?ch=N`)
thì thêm nó vào `CH_EXTRA[N]` để đổi chương đó là test này chạy.
