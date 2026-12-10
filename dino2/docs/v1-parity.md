# Danh sách đối chiếu v1 → v2 (parity checklist)

Nguồn: `dino/index.html` bản build `10/12 13:55` (3507 dòng). Số dòng ghi bên cạnh mỗi mục là số dòng trong
file này; tên hàm đặt trong dấu `code` để tìm bằng grep (dòng rất dài, nên dùng `grep -n` rồi `cut -c`).
Dữ liệu câu hỏi nằm ở `dino/bank.js` (VOC, GRA, REA, SPK theo cấp, `LV[lv].name`) và `dino/questions.js`
(nối thêm vào cuối, cùng `QBANK.THEME[chương][cấp]`). v2 chỉ đọc hai file này, không sửa.

Quy ước:

- Mỗi mục là một việc v2 phải có. Đánh dấu `[x]` khi đã làm và đã thử trên v2.
- "Mọi chương" nghĩa là v1 chạy cùng một đoạn code ở cả 10 chương (vòng chơi gốc: con mồi, bụi quả, hồ nước,
  tổ trứng, rương, con mồi lớn, Mầm). Nhiều mục của chương 1 thực chất là vòng chơi gốc này.
- Khóa lưu trữ (localStorage, sessionStorage) và địa chỉ máy chủ phải giữ nguyên tên để `progress.html`,
  `words.html` và tiến độ cũ của bé vẫn đọc được.

---

## 1. Tính năng chung mọi chương (cần có trước khi release chương 1)

### 1.1 Màn hình đầu (scrHome)

- [ ] Tiêu đề "Đảo Khủng Long", phụ đề, chữ tiêu đề nhảy từng ký tự (class `fun`) (dòng 239, 3166).
- [ ] Thẻ bé (`kidCard`): chữ cái đầu trên nền màu khủng long, tên, mã bé, nút "Chép" mã, nút "Đổi bé" mở ô nhập mã
  để lấy lại hồ sơ (`kcSync` 3170, `#kcGet` 3204, `#kcCp` 3205, `claimCode` 3139).
- [ ] Thẻ nhiệm vụ ngày trên trang đầu (`dailyRender` 3333): linh vật Mầm có bong bóng lời nhắc, dòng sự kiện mùa,
  chuỗi ngày (ngọn lửa, 7 chấm, mốc kế tiếp, lá chắn), 3 nhiệm vụ có thanh tiến độ, dòng rương quà.
- [ ] Ảnh minh họa `img/home.jpg` và dòng "10 chương phiêu lưu · chơi cùng bạn bè" (dòng 244).
- [ ] Nút "Bản đồ phiêu lưu" có tóm tắt số huy hiệu và chương đã mở (`mapSum` 3406).
- [ ] Nút "Tiến độ học" (lưu rồi mở trang `progress`, 3229) và liên kết "Kho từ vựng" (`words`, 3230); cả hai hiện
  màn chờ `busyShow`.
- [ ] Dòng "Chơi ngay Chương N · tên" (`#curCh`, 3406).
- [ ] Hai nút chọn chế độ: "Nhiều máy" (online) và "Một máy" (1 hoặc 2 người) (dòng 248, 3201, 3206).
- [ ] Dòng chân trang nhắc bật loa và chuẩn Cambridge Starters/Movers/Flyers (dòng 250).
- [ ] Mở lại trang để đổi chương/chế độ: lớp `boot` che màn đầu, đọc `sessionStorage.dinoAuto` rồi tự vào đúng màn
  (`m:'local'`, `m:'on'`, `scr`), có hẹn giờ gỡ che 9 giây (dòng 41, 3485-3492).
- [ ] Màn chờ `#busy` có mascot (đổi theo sự kiện), chữ trạng thái, nút Hủy hiện sau 12 giây (`netBusy` 2739, `busyShow` 1218);
  `pageshow` từ bfcache gỡ màn chờ (1219).

### 1.2 Bản đồ phiêu lưu và chi tiết chương

- [ ] SVG dọc 10 chặng nối bằng đường cong nét đứt, vị trí `MPX`, `mpY` (3403, `mapDraw` 3454).
- [ ] Nền bản đồ có cảnh từng vùng và chuyển động nhẹ (núi lửa phun khói, sao, pha lê, nhà, tuyết rơi, cây quả,
  nấm, cọ đung đưa, sóng, đồi hoa bướm, mây, chim); tắt chuyển động khi `prefers-reduced-motion` (`mapBg` 3408).
- [ ] Mỗi chặng: ảnh `img/chN.jpg` cắt tròn, số chương, tên chương, màu riêng `CHINFO[n].c`; chương khóa thì xám
  và có ổ khóa; chương có huy hiệu thì có sao vàng; chương đang chơi có khủng long nhỏ (3463-3472).
- [ ] Cuộn bản đồ tới chương đang chơi; vẽ lại khi đổi kích thước (3474, 3478).
- [ ] Bảng chi tiết chương (`mapSheet` 3475): ảnh, "Chương n", tên, 3 dòng cách chơi `CHINFO.how`, kỹ năng `sk`,
  phần thưởng `rw`, nhãn "Đã có huy hiệu", dòng khóa "Hoàn thành Chương n-1 để mở chương này", nút ‹ ›,
  nút "Một máy" và "Nhiều máy" (`mapPlay` 3480).
- [ ] Luật mở chương: `chOpen(n) = URLCH || n <= dinoUnl` (3405); `unlock(n)` chỉ tăng (1215).
- [ ] Dải chọn chương ở màn Một máy (`#chPick`, 3277): ảnh, số, tên, khóa giống bản đồ (khóa nếu `n > unl` và
  khác chương đang mở và không vào bằng `?ch=`), tự cuộn chương đang chọn ra giữa (`chPickCenter` 3283).
- [ ] Đổi chương bằng cách tải lại trang với `?ch=N` (+ `dao`) qua `gotoCh` (1220), chống bấm nhiều lần, ghi
  `dinoAuto`, `dinoNav`.

### 1.3 Chọn chế độ chơi

- [ ] Một máy, 1 người: `solo=true`, P[1] tắt, camera theo P[0] (`go` 3197).
- [ ] Một máy, 2 người chia đôi màn hình: chia dọc khi ngang, chia ngang khi `H > W*1.05` (`layout` 2314, `rectOf` 2310);
  mỗi người một khung camera, một bảng câu hỏi (`PN`, 2312), một toast (2317); vẽ bằng scissor (2953).
- [ ] Nút "1 người / 2 người" (`#seg`), hiện hàng người chơi 2 và bảng phím tương ứng (`segSync` 3232).
- [ ] Nút "Chơi tiếp" có giờ lưu và số khủng long con, nút "Chơi mới (đảo mới)" xóa bản lưu (`resumeSync` 3234, 3237).
- [ ] Bắt buộc có tên trước khi vào (`needNames` 3178), báo "Nhập tên trước khi vào chơi nhé."
- [ ] Online qua Internet (mặc định `cf`): WebSocket tới Durable Object `wss://sync.tway.dev/ws/<ROOM>?id=`, lớp
  `CFPeer`/`CFConn` giả lập API PeerJS (2538-2566), ping 6 giây.
- [ ] Online cùng wifi (`lan`): PeerJS 1.5.5 tải từ jsdelivr khi cần, `iceServers: []` (`loadPeer` 2736, `mkPeer` 2569).
  Đổi kiểu kết nối lưu `dinoNet` rồi tải lại trang (3260).
- [ ] Tên phòng `kidstway-dinoisland-v2` (+ `-p-<mã đảo riêng>`, + `-lan`) (`ROOM` 2536). Giữ nguyên để v1 và v2
  không lẫn phòng, hoặc đặt tên mới có chủ ý.
- [ ] Đảo chung: ai vào trước giữ đảo (chúa đảo), tối đa 10 người (`MAXP`) (`tryHost` 2756, `tryJoin` 2764).
- [ ] Đảo riêng mã 6 ký tự = 4 ngẫu nhiên + 2 ký tự mã hóa cấp độ (0-3), chương (0-10), số người tối đa (2-10);
  bảng chữ `DAOABC` bỏ I, O, 0, 1 (`daoParse` 1196, `daoMake` 1198, hiển thị `XXXX-XX`).
- [ ] Màn Nhiều máy: tóm tắt tùy chọn + nút "Tuỳ chọn" (tự mở khi có đảo riêng hoặc LAN), chọn Internet/Cùng wifi
  với ghi chú, chọn Đảo chung/Đảo riêng, ô nhập mã tự định dạng, thông báo mã sai (`daoUi` 3244, `optUi` 3257, `netUi` 3258).
- [ ] Tạo đảo riêng: chọn cấp (Tự chọn/Starters/Movers/Flyers), chương (0 = phiêu lưu tự do), số bạn 2-10, nút
  "Tạo mã đảo", hiện mã, "Chép đường dẫn" (`?dao=`), "Chia sẻ" (Web Share) (3241-3256).
- [ ] Đảo riêng khóa cấp: nút cấp khác bị vô hiệu và cấp bé bị đổi theo (3247, `onlineStart` 2744).
- [ ] Đảo riêng khóa chương: mở trang là nhảy đúng chương đó, không có nút sang chương mới mà là "chơi lại chương"
  (1211, 3059); số người vượt `DAO.max` thì báo đầy (2749).
- [ ] Nút "Vào đảo" (`#mo` 3266): kiểm tên, kiểm mã, đổi đảo thì tải lại trang với `dao`.

### 1.4 Hồ sơ người chơi

- [ ] Hồ sơ `PL[0..1]` lưu `dinoPl`: `name, lv, kind, col, code, named` (3124).
- [ ] Tên tối đa 10 ký tự (`NAMEMAX`, `nameFix` 3128); tên tự sinh dạng "Nấm Cute 🥳" từ `NICK`, `NADJ`, `NEMO`, không
  trùng tên người kia; bỏ trống rồi rời ô thì tự đặt lại (`autoName` 3129, 3174).
- [ ] Mã bé 8 ký tự `XXXX-XXXX`, bảng chữ `CODE_AB` (3089, `newCode` 3090, `normCode` 3091), tự định dạng khi gõ (`codeFmt` 3099).
- [ ] Lấy lại hồ sơ bằng mã: tìm trên máy chủ `https://sync.tway.dev/player/<mã>` (timeout 8 giây), không có thì
  tìm `dinoProf:<mã>` trong máy, chờ tối thiểu 0,6 giây, báo kết quả (`claimCode` 3139, `fetchProf` 3101).
  Người chơi 2 cũng có ô mã riêng (3132-3135).
- [ ] Cấp độ Starters/Movers/Flyers (nút `.lv`), mặc định đọc `dinoLevel` hoặc `flyers` (dòng 990).
- [ ] 10 loài: rex Bạo chúa, tri Ba sừng, long Cổ dài, steg Phiến lưng, anky Giáp chùy, raptor Móng vuốt,
  spino Gai buồm, pachy Đầu cứng, para Mào kèn, ptero Thằn lằn bay (`KINDS` 1444, `makeDino` 1459). Bạo chúa có gai
  lửa hai màu và sao vàng ở ngực, chóp đuôi (1473-1484).
- [ ] 10 màu (`COLS` 1637-1639): xanh lá, cam, rồi 8 màu thêm; màu bụng và màu sẫm tính tự động.
- [ ] Nút loài có ảnh nhỏ 3D theo màu đang chọn (`kindThumb` 3149, `kindTiles` 3155); bấm loài thì phát tiếng
  `SFX.hunt` của loài đó (3176).
- [ ] Ô xem trước 3D xoay chậm, bấm để nghe gầm, có nhãn tên loài (`PV`, `pvTick` 3156, 3136).
- [ ] Hàng huy hiệu 10 ô trong thẻ mã người chơi (`badgeRow` 2039).
- [ ] Nhãn tên trên đầu khủng long: "Tên - Cấp", màu người chơi, có vương miện nếu là chúa đảo (`makeTag` 3180, `setTag` 3189).
- [ ] Đổi loài/màu giữa chừng (online) dựng lại khủng long và mặc lại đồ (`setLook` 3192).

### 1.5 Điều khiển

- [ ] Người 1 (hoặc chơi một mình/online): WASD và mũi tên để đi, F hoặc Space để hành động, 1-4 để trả lời,
  F/Space/Enter để "Tiếp tục", Q/E xoay camera, V toàn cảnh (2354-2365, 2938).
- [ ] Người 2 khi chia đôi: mũi tên đi, L hoặc Enter hành động, 7-8-9-0 (và Numpad 1-4) trả lời, `,` `.` xoay
  camera (`P2KEYS` 2353, 2363).
- [ ] Online: T mở bảng "Nói", G mở bảng hành động với bạn gần nhất trong 12; khi bảng mở, phím 1-8 chọn câu, Esc đóng (2357-2359).
- [ ] Q mở/đóng thẻ nhiệm vụ khi không có câu hỏi (2356).
- [ ] Cần ảo hai góc (`stick` 2368, bán kính 50 px) và nút hành động `#a1`, `#a2`; nút đổi chữ theo việc ở gần,
  mặc định "Gầm" (3015). Tự bật bộ điều khiển chạm ở máy cảm ứng (2375); ẩn cần thứ hai khi 1 người/online (3023).
- [ ] Kéo chuột/ngón tay để xoay (yaw), nghiêng (pitch 0,2-1,4); hai ngón để zoom; lăn chuột zoom; giới hạn zoom
  0,35-3,2 (2326-2339).
- [ ] Nút + / − / toàn cảnh / ⋯ trên thanh công cụ; menu ⋯: Về màn hình chính, Tải lại màn chơi (đều hỏi xác nhận),
  Xoay trái/phải, Âm thanh Bật/Tắt, Đồ họa Cao/Thấp, số phiên bản (2341-2348, 3209-3214).
- [ ] Chạm nhanh vào khủng long bạn khác (online) mở bảng Nói/Hành động với bạn ấy (raycast, 2333-2336).
- [ ] Hành động khi không có gì ở gần: lao tới con mồi trong bán kính 6 (`lunge` 2468); nếu vẫn không có thì gầm,
  lần đầu hiện gợi ý "lại gần con mồi, bụi quả, hồ nước hoặc tổ trứng" (`act` 2471-2472).
- [ ] Bảng phím "Cách điều khiển" ở màn Một máy và Nhiều máy (dòng 271, 280).
- [ ] Gợi ý phím trên màn máy tính `#actHint` "F + tên việc" (3033).

### 1.6 HUD

- [ ] Kiểu A (1 người hoặc online, `hudA` 3025): chấm màu, tên, cấp, vương miện chúa đảo, nút độ no (bấm thì báo tâm
  trạng và % no), "Ch.N ·" + nhãn mục tiêu + tiến độ, số sao (hiệu ứng nảy khi đổi), nút số người trên đảo `n/10`
  (hoặc `n/max` đảo riêng) mở bảng xếp hạng.
- [ ] Kiểu chia đôi (`hud` 3009): thẻ mỗi người có tên - cấp, số sao, thanh no, dòng trạng thái, túi đồ; ô giữa có
  "Chương N · chế độ", tổng sao, nhãn mục tiêu và tiến độ.
- [ ] Dòng trạng thái: "Đang trả lời câu hỏi…", "Mệt lả vì đói! Tìm đồ ăn ngay." khi no < 20, cảnh báo đuốc ở chương 8,
  còn lại "Chúa đảo · tâm trạng · F: việc" hoặc "đi tìm đồ ăn…" (3011-3014). Toast khi vừa xuống mức đói (3028).
- [ ] Túi đồ: mỗi vật phẩm một chip tên, `title` là hiệu ứng (`bagHud` 1891).
- [ ] Bảng xếp hạng online: top 5 + chính mình, hạng 1 có vương miện, chấm màu, tên, cấp, "· bạn", vương miện chúa đảo,
  số con, số sao, hiệu ứng lên hạng, "Chờ bạn ở máy khác vào…" (`renderBoard` 3038); hiện dòng đảo riêng (3032).
- [ ] Chữ bay "+N sao", "+N no", tên vật phẩm trên đầu khủng long (`floatText` 2395).
- [ ] Toast giữa đáy từng nửa màn, 2,6 giây (`toast` 2425); đặt vị trí theo chiều cao HUD (`--hudH`, `--toastY`, 3287).
- [ ] Mốc tiến độ mục tiêu `#eggs` theo chương (3021), dùng chung cho thẻ nhiệm vụ.

### 1.7 Độ no, tốc độ và tâm trạng

- [ ] No bắt đầu 70, tối đa 100 (`makePlayer` 1645, `feed` 2426).
- [ ] No giảm 1,05/giây khi không trả lời câu hỏi; khăn quàng nhân 0,65; nhân thêm `coldK` ở chương 6 (2965).
- [ ] Tốc độ chạy `6,4 - 2,8*tired` + 1,4 nếu có giày + 1,1 khi đang trượt ván (2962).
- [ ] `tired = smooth((40-no)/40)`, `happy = smooth((no-72)/20)`; mệt thì thân xám dần (55% màu da, 45% bụng), đầu cúi,
  mí mắt sụp, rơi giọt nước, thỉnh thoảng gừ; vui thì nảy, vẫy đuôi, tung lấp lánh (`moodFx` 2297, `animDino` 1624).
- [ ] Chữ tâm trạng: no < 30 "Mệt mỏi", > 72 "Khỏe mạnh", còn lại "Hơi đói" (`moodTxt` 2302).
- [ ] `feed(p, no, sao)`: cộng no (tối đa 100), cộng sao (+5 nếu có Vương miện), mọi bé khủng long trên đảo lớn thêm
  0,06 (tối đa 0,8), online khách gửi `grow`; lấp lánh và chữ bay (2426).

### 1.8 Các loại câu hỏi

- [ ] Khung câu hỏi chung (`TPL` 2311, `frame` 2800, `ask` 2802): tên + cấp + "trả lời", nhãn loại, thanh thời gian,
  đoạn văn hoặc hình (HTML), câu hỏi, 4 lựa chọn (A-D trên máy chạm, 1-4 hoặc 7-0 trên máy tính), nút Nghe, nút Tiếp tục.
- [ ] Từ vựng `v`: gợi ý tiếng Anh, chọn từ, 25 giây (`makeQ` 1022). 60% lấy từ bộ chủ đề của chương nếu có ≥ 4 từ
  (`themePool` 1001; chương 10 lấy chủ đề ngẫu nhiên, tỉ lệ 50%).
- [ ] Câu hỏi hình (nghe rồi chọn 1 trong 4 emoji): 30% câu từ vựng thành câu hình nếu đủ 4 từ có emoji, bảng `PICE`
  khoảng 250 từ, tự đọc gợi ý, 30 giây Starters, 35 giây cấp khác (`makePicQ` 1015, `picPool` 1013).
- [ ] Nghe `l` (và câu từ vựng ở chương có `listen`): Starters nghe chính từ, cấp khác nghe gợi ý; tự đọc sau 0,35 giây,
  nút "Nghe lại" (1020, 2807).
- [ ] Ngữ pháp `g`: câu có `___`, 4 lựa chọn, 25 giây (1024).
- [ ] Đọc hiểu `r`: đoạn văn + câu hỏi, 40 giây Starters, 50 giây cấp khác, nút "Nghe đoạn văn" (1026).
- [ ] Xếp câu (`order`): chạm từ theo thứ tự, nút "↶ Xóa từ cuối", xếp xong tự chấm (`renderOrder` 2278, `makeOrderQ` 2275).
- [ ] Nói (`askSpeak` 2828): câu `LV[lv].SPK`, chế độ micro nếu có, không thì "đọc rồi xếp lại":
  - [ ] Ghi âm MediaRecorder (mp4/webm/ogg), tối đa 12 giây, ngắn hơn 0,7 giây thì nhắc; gửi
    `POST https://sync.tway.dev/stt`; chấm từng từ bằng LCS, từ sai 1 chữ tính "chưa rõ" (0,6 điểm), cần ≥ 70%;
    tô màu từng từ, chạm từ màu để nghe; tối đa 3 lần (`recMic` 2864, `sttCheck` 2879, `gradeWords` 2889).
  - [ ] Dự phòng nhận giọng: `window.claude.use('dictation')` hoặc `webkitSpeechRecognition` en-US, 10 giây, so khớp
    ≥ 70% (`webDict` 1136, `mic` 2899, `evalSpeech` 2908).
  - [ ] iPhone: đặt `audioSession` `play-and-record` trước khi mở micro, xử lý `InvalidStateError`, thông báo lỗi micro
    theo từng loại (`getMic` 2856, `micErrMsg` 2850).
  - [ ] Chia đôi màn hình: mỗi lúc chỉ một người dùng micro (`micPn`).
  - [ ] Chế độ đọc: nghe mẫu, đọc to 2 lần, bấm "Mình đọc xong rồi", câu ẩn đi, xếp lại các từ; tối đa 3 lần
    (`renderSpk` 2832, `checkBuild` 2842).
  - [ ] Nút "Không dùng micro" chuyển sang chế độ đọc.
- [ ] Câu riêng từng chương (xem phần 3): đếm, ở chợ, xếp việc trong ngày, so sánh pha lê, kế hoạch bay, hướng gió,
  ôn tập, sự kiện mùa (`evQ` 1927).
- [ ] Hết giờ: thanh đỏ khi còn < 6 giây, tiếng tích mỗi giây khi < 5, hết giờ tính là sai "Hết giờ rồi!" (2919).
- [ ] Chấm (`choose` 2813): đúng thì tô xanh, sao bung, lời khen ngẫu nhiên `CHEER`, khủng long nháy mắt, tự đóng
  sau 1,7 giây; sai thì "Gần đúng rồi! Đáp án là: …", nút "Nghe đáp án" (2808-2818).
- [ ] Trong lúc trả lời: người chơi `busy`, không đói, không di chuyển, con mồi đang bị nhắm đứng im (2974).

### 1.9 Ôn tập ngắt quãng, theo dõi tiến độ, thống kê

- [ ] Hộp ôn tập `dinoEng1`: `box[id]` 0-5; chọn câu có trọng số `max(1, 5-box)`, tránh 8 câu gần nhất
  (`pick` 996, `mark` 998). Mã câu = `cấp-loại-chỉ số` nên thứ tự dữ liệu không được đổi.
- [ ] Danh sách câu sai trong lượt chơi `missed`, hiện "Cần ôn lại" ở màn kết thúc, "Không sai câu nào. Quá giỏi!" (3065).
- [ ] Thống kê theo bé `dinoStat:<mã>` (`track` 3297): tổng, đúng, theo kỹ năng (`SKILL` gộp nhãn), theo ngày
  (giữ 60 ngày), theo chương, theo từng câu (tối đa 600 câu, nhãn 140 ký tự); online chỉ ghi cho chính mình.
- [ ] Danh sách bé đã chơi trên máy `dinoKids` (tối đa 12) cho trang tiến độ (`kidNote` 3296).
- [ ] Số "từ và câu đã thuộc" (`mastered` 3343) và "câu yếu" (`weakOf` 3344); tóm tắt gửi lên máy chủ (`statSum` 3345).
- [ ] `track` còn được gọi trực tiếp ở việc không phải trắc nghiệm: đọc địa chỉ (ch7), giờ giấc (ch4), đọc chỉ dẫn (ch3).

### 1.10 Nhiệm vụ ngày, chuỗi ngày, huy hiệu, giấy khen

- [ ] 3 nhiệm vụ mỗi ngày: luôn có "Trả lời đúng 8 câu", thêm 2 cái chọn theo ngày + mã bé từ `spk` (nói đúng 2),
  `lis` (3 bài nghe), `hunt` (bắt 3 con mồi), `gift` (nhặt 4 quà, chỉ khi có sự kiện) (`DQ` 3308, `dailyOf` 3311).
  Lưu `dinoDaily:<mã>`.
- [ ] Xong 1 nhiệm vụ: +10 sao, toast, tính ngày vào chuỗi; xong cả 3: rương quà (vật phẩm ngẫu nhiên hoặc +30 sao)
  (`dailyHit` 3324, `dailyChest` 3329).
- [ ] Chuỗi ngày `dinoStreak:<mã>` `{n,last,best,sw}`: lỡ đúng 1 ngày thì lá chắn tự giữ (1 lần mỗi tuần ISO);
  thưởng mốc 3 ngày +20 sao, 7 ngày Trứng vàng (hoặc +50 sao), 14 ngày +60 sao, mỗi 30 ngày +120 sao
  (`streakMark` 3315, `streakPrize` 3318).
- [ ] Huy hiệu chương `dinoBadges:<mã>` (mảng số chương), tên trong `BADGE` (2036), trao ở màn kết thúc (`giveBadge` 2038).
- [ ] Giấy khen (chỉ chương 10): tên, cấp, số sao, số huy hiệu, số từ đã thuộc, hàng huy hiệu, ngày, nút "In giấy khen"
  dùng `window.print` (`showCert` 2040, 3068).

### 1.11 Sự kiện mùa

- [ ] Xác định sự kiện: Giáng sinh 15-31/12; Tết theo bảng ngày 2027-2031; ép bằng `?event=xmas|tet|none` (`EVENT` 1203).
- [ ] Dữ liệu `EVN`: tên, biểu tượng, tên quà, vật phẩm thưởng, 12 từ mỗi sự kiện (1206-1207).
- [ ] Mascot đổi ảnh `img/mascot-xmas.svg` / `mascot-tet.svg` (màn chờ, thẻ nhiệm vụ ngày) (1208, 3336).
- [ ] Trang trí: Giáng sinh có cây thông lớn gần chỗ xuất phát (ngôi sao, 26 quả châu, 3 hộp quà) và tuyết rơi quanh
  người chơi (trừ chương tuyết); Tết có 6 cây đào, 5 cột đèn lồng, pháo hoa mỗi 5-10 giây (1902-1913, `evTick` 1922).
- [ ] 6 món quà nhặt được (hộp quà hoặc bao lì xì) xoay, nhấp nhô; trả lời câu sự kiện (`evQ`, 30 giây, Starters không
  đọc gợi ý) thì +10 sao, quà ẩn 45 giây; đếm `dinoEv:<sự kiện>:<mã>`; đủ 8 thì nhận Mũ Noel / Đèn lồng Tết
  (2476-2478).
- [ ] Mầm đội mũ Noel hoặc quàng khăn đỏ và cầm bao lì xì (1948-1949).

### 1.12 Mầm (linh vật đi theo)

- [ ] Mầm 3D: khủng long xanh mọc lá trên đầu, ngồi trong vỏ trứng, chớp mắt, dấu "!" khi có lời nhờ (`MAM` 1932).
- [ ] Đi theo bé ở khoảng 5,5 (3,2 khi có lời nhờ), xa hơn 18 thì chạy nhanh, xa hơn 40 thì dịch tới gần (`mamTick` 1956).
- [ ] Lời nhờ lần đầu sau 40 giây, sau mỗi lần xong thì 150-240 giây; toast "Mầm: … đọc giúp Mầm một câu nhé!" mỗi
  25 giây khi ở gần (< 9).
- [ ] Lại gần (< 3,8) bấm "Giúp Mầm đọc" mở bài Nói; đúng thì +15 sao, +15 no, cảm ơn; sai thì "lát mình thử lại", lời
  nhờ còn nguyên (`mamAsk` 1967). Online chỉ người chơi của máy này thấy lời nhờ.

### 1.13 Rương báu

- [ ] 8 rương phát sáng, có hạt lấp lánh, đặt ngẫu nhiên cách tâm ≥ 7 (1892-1898).
- [ ] Lại gần 2,6 bấm "Mở rương": câu từ vựng hoặc ngữ pháp (50/50); sai "Rương vẫn khóa"; đúng: +10 sao và 1 vật phẩm
  ngẫu nhiên chưa có trong nhóm rương; đủ đồ thì thêm +20 sao (`giveItem` 2462, 2479).
- [ ] Nắp mở, rương ẩn, sau 30 giây xuất hiện lại ở chỗ mới (máy chủ phòng quyết định) (`updChests` 2292).

### 1.14 Con mồi lớn săn chung

- [ ] Một con mồi lớn (giống khủng long ba sừng xám) đi chậm 0,9, đổi hướng ngẫu nhiên, va thì quay (`big` 1721, 2980).
- [ ] Bấm "Săn mồi lớn" trong 5,4: chơi 1 người thì trả lời 2 câu liền; 2 người một máy thì bạn kia phải đứng trong 7,5
  và không bận, hai người trả lời cùng lúc; online thì chúa đảo ghép với người gần nhất trong 7,5 (`coopStart` 2577,
  `hostCoop` 2578, chống ghép lại trong 60 giây).
- [ ] Cả hai đúng: mỗi người +50 no, +20 sao, cả hai gầm, con mồi chuyển chỗ (cách tâm ≥ 18), toast "Cùng nhau săn được
  con mồi lớn!"; sai: con mồi hoảng chạy nhanh 4 trong 4 giây (`worldApply` bigwin/bigfail 2440, 2461).
- [ ] Khi đang trả lời thì con mồi lớn đứng yên; vòng chỉ dẫn và nón trên đầu to hơn (2967).

### 1.15 Vật phẩm `ITEMS` (31 món, dòng 1771-1783) và cách nhận

Nhóm rương (nhận từ rương báu, rương nhiệm vụ ngày; không có `rw`, không có `ach`):

- [ ] `claws` Móng vuốt dài: bắt mồi +40 no thay vì +30 (2473). Hình: móng ở chân và tay (1866).
- [ ] `hat` Nón Giáng sinh: chỉ để trông vui (1868).
- [ ] `boots` Giày chạy: +1,4 tốc độ (2962).
- [ ] `scarf` Khăn quàng: đói chậm hơn (×0,65); ở chương 6 hệ số lạnh 1,2 thay vì 1,5 (2965, 2271).
- [ ] `glasses` Kính râm: mọi phạm vi tìm việc và phạm vi vồ ×1,45 (`findCand` 2400, `lunge` 2468).
- [ ] `bag` Ba lô: hái quả +30 no thay vì +20 (2474).
- [ ] `crown` Vương miện: mỗi lần `feed` +5 sao (2426).
- [ ] `horn` Cái kèn: gầm làm con mồi trong 8 đứng im 2 giây, tiếng vui, hạt vàng (`roarItems` 1858).
- [ ] `bubble` Bong bóng xà phòng: gầm thổi bong bóng nhốt con mồi trong 7 đứng im 3 giây, có quả cầu bong bóng (1858-1862).
- [ ] `drum` Trống con: gầm đánh 4 nhịp trống, mọi bạn trong 9 nhảy múa 3,2 giây (1863, 1834).
- [ ] `firework` Pháo hoa: trả lời đúng thì 3 chùm pháo hoa nổ trên đầu (2813).
- [ ] `skate` Ván trượt: chạy nhanh (> 3) liên tục 1,2 giây thì nhảy lên ván, +1,1 tốc độ, chậm dưới 1,5 thì xuống (1835).
- [ ] `kite` Con diều: đứng yên > 1 giây thì diều chỉ về mục tiêu nhiệm vụ gần nhất (tính lại mỗi 2 giây theo
  `misTargets`), có dây (1844-1849).
- [ ] `sparkle` Đuôi lấp lánh: chạy nhanh (> 2,5) để lại vệt sao từ chóp đuôi (1839).
- [ ] `balloon` Bóng bay: buộc vào đuôi, màu theo chương + mã bé (7 màu), lắc theo tốc độ (1841-1843).
- [ ] `mask` Mặt nạ siêu anh hùng: đeo cùng Áo choàng và chạy nhanh (> 3) thì tóe tia sáng (1840).

Nhóm thưởng chương (`rw`, nhận ở màn kết thúc chương đó, mỗi khủng long của máy này một cái; 3058):

- [ ] `float` Phao bơi (rw 2): không bị thủy triều đẩy vào bờ (`push(..., free)` 2963).
- [ ] `safari` Mũ thám hiểm (rw 3): bán kính chỗ đào ×1,3 (2417).
- [ ] `watch` Đồng hồ đeo tay (rw 4): đồng hồ làng luôn hiện giờ số (2179).
- [ ] `basket` Giỏ trái cây (rw 5): hái quả +10 no (2474).
- [ ] `sweater` Áo len (rw 6): không bị lạnh (`coldK` = 1) (2271).
- [ ] `postcap` Mũ bưu tá (rw 7): giao hàng +30 sao thay vì +20 (2447; chữ bay vẫn ghi +20, lỗi nhỏ của v1).
- [ ] `lamp` Đèn đội đầu (rw 8): đuốc không bao giờ tắt (2133).
- [ ] `wings` Đôi cánh giấy (rw 9): bay khinh khí cầu không cần trả lời (2498).
- [ ] `fcrown` Vương miện lửa (rw 10): dấu hiệu người hùng, chỉ để trang trí (1876).
- [ ] Chương 1 không có vật phẩm `rw: 1`; phần thưởng chương 1 chỉ là huy hiệu "Người nuôi khủng long" (`CHINFO[1].rw` 3348).

Nhóm thành tích (`ach`, kiểm mỗi 4 giây cho người chơi của máy này, `achCheck` 1854, `award` 1853):

- [ ] `cape` Áo choàng siêu nhân (ach `ch`): có đủ 10 huy hiệu. Áo bay theo tốc độ (1836).
- [ ] `dwings` Cánh rồng (ach `egg`): mọi quả trứng trên đảo (12 quả) đã nở. Cánh vỗ theo tốc độ (1837).
- [ ] `halo` Hào quang cầu vồng (ach `ok`): `dinoStat.ok` ≥ 100. Hào quang xoay (1838).
- [ ] `goldegg` Trứng vàng (ach `streak`): chuỗi 7 ngày (`streakPrize` 3320).
- [ ] `santahat` Mũ Noel (ach `event`): nhặt đủ 8 hộp quà Giáng sinh.
- [ ] `tetlantern` Đèn lồng Tết (ach `event`): nhặt đủ 8 bao lì xì.
- [ ] Khi nhận: hình đồ gắn lên khủng long (`equip` 1864, `equip2` 1787), lấp lánh, tiếng vui, chữ bay tên đồ, toast.
- [ ] Khủng long bạn khác (online) hiện đúng đồ của bạn ấy (`applyMe` 2590) và các hiệu ứng chạy theo khung (`itemTick` 1832).

### 1.16 Xã hội online

- [ ] Đồng bộ vị trí, hướng, tốc độ, no, sao, bận, đồ, số lần gầm, bưu kiện 15 lần/giây (`meMsg` 2585, `netTick` 2717);
  nội suy vị trí người khác (`remoteStep` 2724).
- [ ] Chúa đảo giữ thế giới chung (con mồi, bụi, rương, con mồi lớn, tiến độ, bé khủng long) và phát 10 lần/giây;
  khách xin phép bằng `claim`, chúa đảo áp dụng rồi phát `fx` (`world` 2432, `worldApply` 2433, `guestWorld` 2727).
- [ ] Chúa đảo thoát: người có số ghế nhỏ nhất lên thay, nối lại (`migrate` 2771, `becomeHost` 2775, `rejoin` 2782);
  chúa đảo mất mạng thì thử giữ lại đảo (`hostLost` 2762).
- [ ] Người im lặng quá 12 giây bị ẩn tạm (`ghostTick` 2033); người rời đảo có toast.
- [ ] Ảnh chụp đảo lên máy chủ `https://sync.tway.dev/island/<ROOM>` (PUT, tối đa 1 lần/10,5 giây, mỗi 30 giây và khi
  rời trang, chỉ khi tiến độ đổi); chúa đảo mới tải về; ảnh chụp cũ hơn 7 ngày chỉ dùng phần người chơi
  (`snapshot` 2673, `pushSnap` 2679, `applySnap` 2684).
- [ ] Khôi phục sao, đồ, no cho người quay lại theo mã (`restoreFor` 2692, `applyRestore` 2693).
- [ ] Vào đảo đang ở chương khác: tự chuyển sang chương của đảo (giới hạn 2 lần/phút, `hop` 1216), hoặc báo và cho nút
  "Vào Chương n cùng các bạn" (`chMismatch` 2741); chúa đảo đưa cả đảo sang chương mới bằng tin `ch` (2713, 3061).
- [ ] Toast chào: "Bạn là chúa đảo…" hoặc "Bạn đã vào đảo chung.", "Có bạn mới vào đảo!" (2795, 2755).
- [ ] Nút "Nói" (chấm đỏ "mới" đến khi mở lần đầu, lưu `dinoSocSeen`; sáng lên khi có bạn trong 9) (2660-2663).
- [ ] Bảng "Với cả đảo / Với tên bạn": 6 hành động Vẫy tay, Nhảy, Vỗ tay, Đập tay, Tặng ăn, Đi theo (`SACT` 2649) và lưới
  8 câu nói có bản dịch (chỉ gửi mã câu, không có ô gõ chữ) (`PH` 2600, `socDraw` 2650).
- [ ] Bong bóng chat trên đầu 3,2 giây, máy nhận đọc câu nếu trong 22 và không bận (`bubble` 2609, 2624). Cờ `SOC.mute` có kiểm nhưng v1 chưa có nút bật nó.
- [ ] Giới hạn bấm 1,5 giây; chúa đảo bỏ tin dày hơn 0,9 giây mỗi người (2616-2618).
- [ ] Đập tay: hai bên bấm trong 5 giây thì mỗi bên +1 sao, mỗi cặp tối đa 1 lần/phút (`hi5Do` 2636, `hi5Win` 2630).
- [ ] Tặng ăn: cần no > 30, mình -20 no, bạn +20 no, nhắc bạn nói "Thank you!" (`giveDo` 2637, 2628).
- [ ] Đi theo bạn (tự đi tới khi cách > 3,6, dừng khi bạn xa > 60 hoặc mình chạm cần) (`folStep` 2647); hành động cần
  đứng gần 5 thì tự đi tới rồi làm (`socNear` 2635).
- [ ] Biểu cảm hiện cho cả đảo (nhảy, vẫy, vỗ tay) (`emote` 2615, `socTick` 2661).
- [ ] Mã câu `PH` là thứ tự cố định: chỉ thêm vào cuối. `PHLV` (2604) có sẵn danh sách theo cấp nhưng bảng hiện tại dùng
  cố định câu `[0,1,6,7,2,14,5,15]`.

### 1.17 Lưu và khôi phục

- [ ] localStorage giữ nguyên tên: `dinoPl`, `dinoLevel` (chỉ đọc), `dinoEng1`, `dinoUnl`, `dinoNet`, `dinoQm`,
  `dinoSocSeen`, `dinoMisMini`, `dinoPwaTip`, `dinoVisits`, `dinoKids`, `dinoProf:<mã>`, `dinoStat:<mã>`,
  `dinoBadges:<mã>`, `dinoDaily:<mã>`, `dinoStreak:<mã>`, `dinoEv:<sự kiện>:<mã>`, `dinoSave:solo|duo[:cN]`.
- [ ] sessionStorage: `dinoAuto` (vào thẳng màn nào sau khi tải lại), `dinoNav` (chương vừa chuyển), `dinoHop`
  (chống nhảy chương vòng tròn), `dinoQa` (đồ họa tự hạ), `dinoSig` (đổi máy chủ WebSocket khi thử).
- [ ] Hồ sơ bé `profOf` (3094): stats tóm tắt, huy hiệu, chuỗi, nhiệm vụ ngày, tên, cấp, loài, màu, sao, no, đồ; lưu máy
  và PUT lên `/player/<mã>` khi có thay đổi (`saveProf` 3095).
- [ ] Gộp hồ sơ khi mở: lấy chuỗi/nhiệm vụ mới hơn, stats nhiều hơn, hợp huy hiệu, sao lớn hơn, hợp đồ (`restoreStats` 3102);
  toast "Sao và túi đồ của bạn vẫn còn nguyên." (3196).
- [ ] Đảo một máy (`localWorld` 3107): tiến độ chương, trận rồng, hạt giống, ô vườn, cờ, đã thắng, trứng, bé (trứng nào,
  của ai, cỡ), bụi, rương, con mồi lớn, vị trí 2 người; khôi phục bằng "Chơi tiếp" (`restoreLocal` 3110).
- [ ] Lưu mỗi 10 giây, lên mây mỗi 60 giây, và khi `pagehide` / trang ẩn / về màn chính / sang chương (`saveTick` 3120, 3121-3122).

### 1.18 Âm thanh và giọng đọc

- [ ] WebAudio tổng hợp, không file âm thanh: gió nền, tiếng bước, tiếng nhỏ, tiếng loài (`voice` 10 loài),
  tiếng ăn (`bite` 10 loài), `hunt`, `crunch`, `gulp`, `splash`, `good`, `bad`, `roar` (có bản bé), `crack`, `chirp`,
  `squeak`, `tick`, `click`, `pop`, `growl`, `rumble`, `chomp`; tiếng mưa có nhưng đang tắt (`SFX` 1031-1123).
- [ ] Âm thanh nổi theo vị trí trên màn (`panOf` 2393) và nhỏ dần theo khoảng cách (`volOf` 2394).
- [ ] Mở khóa âm thanh ở lần chạm đầu và khi quay lại app; iOS đặt `audioSession='playback'` hoặc phát audio im lặng lặp
  (`iosUnmute` 1037, 1126-1130); phát lại sau khi resume tối đa 0,8 giây (`later` 1056).
- [ ] Chim hót ngẫu nhiên 2-7 giây (2936); bật/tắt âm thanh trong menu.
- [ ] Giọng đọc `say` (1152): ưu tiên `window.claude.use('tts')`, sau đó mp3 từ `https://sync.tway.dev/tts?t=` (lọc ký tự,
  tối đa 220, tốc độ 0,9, quá 7 giây thì bỏ, lỗi thì nghỉ 60 giây), cuối cùng `speechSynthesis` giọng en-GB tốc độ 0,75.
  Mở khóa giọng đọc iOS bằng câu rỗng (1129, `ttsUnlock` 1147).

### 1.19 PWA

- [ ] `manifest.webmanifest`, icon, `apple-mobile-web-app-*`, `theme-color #173a2a`, thẻ og (dòng 5-15).
- [ ] Service worker: trang lấy mạng trước, quá 4 giây dùng bản lưu rồi báo bản mới; JS lấy mới; ảnh dùng bản lưu cập nhật
  ngầm; thư viện CDN lưu mãi; không cache `sync.tway.dev` (`dino/sw.js`, cache `dino-v58`). v2 cần service worker riêng.
- [ ] Thanh "Có bản mới của đảo. Tải lại / ×" khi service worker báo `dino-update` (3497-3505).
- [ ] iPhone PWA: tính `--fullH`, `--fullW` cho lớp phủ toàn màn hình, class `pwa` (dòng 36-40, 3388).

### 1.20 Cài đặt chất lượng

- [ ] Mặc định Cao; bé tự chọn thì lưu `dinoQm` và không bao giờ tự đổi (3074, `#qlt` 3080).
- [ ] Tự hạ: bỏ qua 8 giây đầu, đo từng đợt 4 giây, 2 đợt liền < 22 khung/giây thì hạ Thấp, lưu `dinoQa` trong phiên,
  toast giải thích; ổn định sau 40 giây thì thôi đo (`watchFps` 3081).
- [ ] Thấp ở v1 = DPR 1, shadow map 1024, cỏ còn 40% (`applyQ` 3076). Ở v2 mức Thấp phải theo ngân sách trong
  `dino2/docs/3d-rules.md` (≤ 150 draw call, ≤ 150k tam giác, không shadow, DPR 1).

### 1.21 Nhắc cài app

- [ ] Không nhắc ngay; nhắc từ lần mở thứ 3 (`dinoVisits` ≥ 2) ở màn đầu, hoặc ở màn kết thúc chương (3216-3228, 3054).
- [ ] Android/Chrome: nút "Cài" gọi `beforeinstallprompt`; iPhone: hướng dẫn bấm Chia sẻ rồi "Thêm vào MH chính".
- [ ] "Để sau" ẩn 14 ngày, "Không nhắc nữa" lưu `never`; `appinstalled` thì toast.

### 1.22 Ghi log và đo hiệu năng (không phải Sentry)

- [ ] Chỉ chạy trên `*.tway.dev` và `*.vercel.app`, gửi `sendBeacon` tới `https://sync.tway.dev/log`, không gửi tên hay mã bé (dòng 18-35).
- [ ] `window.__logErr`: lỗi JS và promise, bỏ "Script error.", tối đa 8 lỗi, cắt ngắn để gói tin < 4000 byte.
- [ ] `window.__log(lv,msg,a)`: tối đa 20 dòng mỗi lần mở trang, mỗi nội dung 3 lần (đang dùng cho TTS lỗi, mất kết nối online).
- [ ] `window.__perf`, `__perfMark('home'|'frame')`, `__perfDone`: TTFB, DCL, load, FCP, LCP, CLS, INP, có cờ máy di động và PWA.
- [ ] Hộp lỗi đỏ trên màn hình cho lỗi thuộc game, kèm số dòng (dòng 976-978).
- [ ] `window.__BUILD` = chuỗi phiên bản, hiện ở menu (3206).

### 1.23 Tham số URL và hook kiểm thử

- [ ] `?ch=N`: mở chương N (bỏ qua khóa nếu không phải do game tự chuyển: `URLCH`) (1209).
- [ ] `?dao=XXXXXX`: vào đảo riêng, tự mở màn Nhiều máy (1201, 3491).
- [ ] `?event=xmas|tet|none` (1203).
- [ ] v1 không có hook kiểm thử riêng ngoài các biến `window.__*` ở trên và `window.__hv` (cập nhật vị trí toast).
  v2 đã có `?q=low|high`, `?debug`, `window.__v2`; cần thêm hook cho test E2E đọc được: chương, chế độ, tiến độ mục tiêu,
  no, sao, đồ, bé khủng long, và cách ép trạng thái (ví dụ đặt no, đặt sự kiện) để test chương 1 không phải chơi tay.

### 1.24 Hiển thị và hiệu ứng chung (phải có tương đương ở v2)

- [ ] Vòng tròn và nón màu người chơi trên mục tiêu đang ở gần (`markers` 1640, 2966-2968).
- [ ] Dấu chân (90 vết, mờ dần 6 giây), bụi khi bước, gợn nước khi lội hồ (`stepFx` 2957, `footprint` 1761).
- [ ] Hạt: bụi, lấp lánh, nước bắn, quả vỡ, vụn, nở trứng, khói và tàn lửa núi lửa xa (`FX` 1744).
- [ ] Nhân vật: chớp mắt, nháy mắt khi trả lời đúng, há miệng khi ăn và gầm, nhìn quanh khi đứng, đuôi vẫy (`animDino` 1624).
- [ ] Camera: theo người chơi (D 15×zoom một mình/online, 14 khi chia đôi, chung hai người thì kéo xa theo khoảng cách),
  pitch mặc định 0,88, không chui xuống đất, toàn cảnh D 115, màn dọc kéo xa thêm (2937-2948).
- [ ] Màn kết thúc chương (`showEnd` 3054): tiêu đề `CHS[CH].end`, tổng sao cả đội và từng người, huy hiệu (mới cho ai
  hoặc "Đã có từ trước"), phần thưởng vật phẩm nếu có, "Cần ôn lại", pháo giấy 60 mảnh, mọi khủng long gầm, nút "Xem giấy
  khen" (ch10), "Sang chương n" (một máy) / "Đưa cả đảo sang chương n" (chúa đảo) / "Chờ chúa đảo…" (khách),
  "Về bản đồ", "Chơi tiếp" (ở lại đảo). Một máy thì dừng game; online thì không dừng.
- [ ] Thẻ nhiệm vụ góc trên trái (`misDraw` 3365, `misOpen` 3366, `misTick` 3388): biểu tượng + tên nhiệm vụ chương
  (`MIS` 3360), thanh chấm tiến độ, "+1" khi tăng; thu gọn/mở bằng biểu tượng (mặc định thu gọn trên điện thoại, nhớ
  lựa chọn); bảng các bước (bước xong/đang làm), nút "🧭 Chỉ đường" đặt nón vàng chỉ hướng 10 giây tới mục tiêu gần nhất
  (`misGuide` 3381, `misTargets` 3370), "Tới nơi rồi!" khi < 4; 90 giây không làm gì thì bong bóng "Cần gợi ý không?".
- [ ] Bản đồ kho báu / việc làng / bưu kiện (`#tmap`) gắn dưới thẻ nhiệm vụ (3391).

---

## 2. Chương 1: Đồng cỏ Khởi đầu

Chương 1 là `CHS[1]` không có cờ cảnh nào (không `goal`), nên chạy vòng chơi gốc với bảng màu mặc định.

### 2.1 Mục tiêu và tiến độ

- [ ] Mục tiêu: số bé khủng long đã lớn hẳn (`s ≥ 0,8`) ≥ `GOAL()` (`chDone` 2287).
- [ ] `GOAL()` = 3 khi 1 người, 4 khi 2 người một máy, 6 khi online (2305).
- [ ] Nhãn mục tiêu "Trứng nở" (`#goalL`, dòng 191) và giá trị "số bé/GOAL · lớn X%" với X = trung bình
  `(s - 0,35) / 0,45` (3020-3021). Lưu ý: số trên thanh là số bé đã nở, còn điều kiện thắng là số bé đã lớn.
- [ ] Thẻ nhiệm vụ: "🥚 Ấp nở trứng"; 3 bước `CHINFO[1].how`: "Bắt mồi, hái quả, uống nước: trả lời đúng câu tiếng Anh",
  "Tìm tổ trứng, đọc to một câu để ấp trứng", "Nuôi khủng long con lớn lên"; kỹ năng "Từ vựng, ngữ pháp, đọc, nói" (3348, 3360).
- [ ] Chỉ đường chương 1: no < 50 thì chỉ bụi quả còn quả và con mồi còn sống; no ≥ 50 thì chỉ trứng chưa nở (3372).
- [ ] Không có lời giới thiệu chương bằng toast (`chIntro` chỉ chạy khi `CH > 1`, 3276). Nếu v2 thêm lời giới thiệu cho
  chương 1, ghi rõ là thay đổi so với v1.
- [ ] Nhãn chế độ `#lvl`: "Chương 1 · 1 người" / "2 người" / "Online" (3197, 2793).

### 2.2 Bản đồ đảo, tổ và trứng

- [ ] Đảo tròn bán kính `WR = 80`, mặt đất gợn sóng nhẹ, ra ngoài 82 thì dốc lên thành đồi (`hAt` 1262).
- [ ] Hồ ở (-16, -10) bán kính 6,4, bờ 9,2, mặt nước -0,42, có lá súng (7, 1/3 có hoa), 26 cây sậy, mặt nước lóng lánh,
  gợn nước ngẫu nhiên (1260, 1279-1295, 2925).
- [ ] 4 tổ ở (9, 7), (-32, 26), (34, -26), (-6, -44); tổ là vòng rơm có que, đất quanh tổ màu nâu (1260, 1716).
- [ ] 12 trứng (3 mỗi tổ), mỗi tổ một cặp màu vỏ + đốm (`EGGC` 1715, 1719).
- [ ] Trứng lắc khi có người no ≥ 50 đứng trong 5 (2991).
- [ ] Va chạm: cây, đá lớn, tổ, bụi, hồ, mép đảo (`solids`, `push` 2384).
- [ ] Người chơi xuất phát ở (-2,5; 4) và (-0,7; 5,5); online xếp vòng tròn bán kính 5 quanh (0, 6) theo số ghế (1641, 2792).

### 2.3 Con mồi

- [ ] 28 con, loài xoay vòng `mouse, rabbit, frog, turtle, beetle, lizard, chick` (chuột, thỏ, ếch, rùa, bọ cánh cứng,
  thằn lằn, gà con) (`CRIT` 1652, 1696). Mỗi loài có hình và kiểu nhảy riêng; hệ số tốc độ: thỏ 1,15, ếch 0,9, rùa 0,55,
  bọ 1,1, thằn lằn 1,3, còn lại 1 (`makeCritter` 1653-1695).
- [ ] Đi lang thang 1,3×hệ số, đổi hướng ngẫu nhiên; khi người chơi không bận ở gần dưới 4,5 thì chạy trốn 3,2×hệ số
  (kêu chít); sau khi trả lời sai thì hoảng 3 giây, chạy 6×hệ số (2969-2977).
- [ ] Bắt được trong 2,5 (×1,45 với Kính râm); bấm hành động khi con mồi trong 6 thì khủng long vồ tới cách 1,6 (`lunge` 2468).
- [ ] Khi bấm: khủng long kêu tiếng loài, há miệng; câu hỏi `makeQ('v')` (từ vựng, có thể là câu hình 30%, 60% từ chủ đề chương 1).
- [ ] Đúng: `feed(30 no, 10 sao)` (Móng vuốt: 40 no), tiếng ăn của loài + vụn, con mồi biến mất, sống lại sau 8 giây ở chỗ
  mới (cách tâm ≥ 8), tính nhiệm vụ ngày `hunt` (2473, 2434).
- [ ] Sai: con mồi hoảng chạy, toast "Con mồi chạy mất rồi!" (2435).
- [ ] Cái kèn / Bong bóng làm con mồi đứng im khi gầm (xem 1.15).

### 2.4 Bụi quả

- [ ] 24 bụi lá xanh có 11 quả đỏ, đặt cách tâm ≥ 6, không gần hồ, tổ (1698, 1711-1714).
- [ ] Hái trong 3 (×1,45): câu ngữ pháp `makeQ('g')`; đúng: `feed(20 no, 10 sao)`, +10 no nếu Ba lô, +10 no nếu Giỏ trái cây,
  tiếng giòn + "pop", quả rơi; bụi hết quả 25 giây rồi ra lại (2474, 2436, 2979).
- [ ] Sai: không mất gì, không toast.

### 2.5 Hồ nước

- [ ] Uống khi đứng trong vòng bờ 9,2: câu đọc hiểu `makeQ('r')` (2421, 2481).
- [ ] Sau khi trả lời (đúng hay sai) phải chờ 15 giây mới uống lại; bấm sớm thì "vừa uống xong, chờ N giây nữa" (2480).
- [ ] Đúng: `feed(15 no, 15 sao)`, tiếng ực, nước bắn, 2 vòng gợn.

### 2.6 Ấp trứng và bé khủng long

- [ ] Ở trong 3,7 quanh tổ còn trứng chưa nở thì hiện "Ấp trứng" (2420).
- [ ] Cần no ≥ 50, nếu không: "Cần no từ 50 trở lên mới ấp được trứng. Đi kiếm ăn trước nhé!" (2482).
- [ ] Câu hỏi là bài Nói (`askSpeak`, câu `SPK` theo cấp) (2483).
- [ ] Đúng: +25 sao, -15 no, trứng nở (tiếng nứt vỏ, hạt màu, bé gầm sau 0,4 giây), toast "Trứng nở rồi! Bé khủng long
  theo Tên. Trả lời đúng để bé lớn." (`hatchWorld` 2525).
- [ ] Bé cùng loài và màu với người ấp, cỡ ban đầu 0,35, đi theo sau cha mẹ (khoảng 2,4 + 1,7×thứ tự, so le trái phải),
  tốc độ tối đa 7,5, bước chân nhỏ (2986-2990).
- [ ] Bé lớn 0,06 mỗi lần bất kỳ ai trên đảo được `feed` (kể cả Mầm, tưới cây...), tối đa 0,8; cỡ hiển thị tăng mượt (2426, 2990).
  Một bé cần 8 lần `feed` sau khi nở để đạt 0,8.
- [ ] Bé gầm theo khi cha mẹ gầm (2429).
- [ ] Bé lưu trong bản lưu một máy và ảnh chụp đảo online; người vào lại nhận lại bé theo tên (`adoptBabies` 2691).
- [ ] Nở đủ 12 trứng trên đảo thì mỗi người chơi nhận Cánh rồng (xem 1.15).

### 2.7 Rương, con mồi lớn, Mầm, quà sự kiện

- [ ] 8 rương, con mồi lớn, Mầm, quà sự kiện có ở chương 1 với luật ở 1.12-1.14 và 1.11.
- [ ] Thứ tự ưu tiên việc khi nhiều thứ ở gần (`findCand` 2400): con mồi lớn (5,4), con mồi (2,5), rương (2,6), quà sự kiện
  (2,4), Mầm (3,8), bụi quả (3), trứng (3,7), hồ (bờ 9,2). Tất cả ×1,45 khi có Kính râm (trừ hồ).

### 2.8 Cảnh, thời tiết, bảng màu chương 1

- [ ] Bảng màu mặc định (không có `TH[1]`): sương `0xcfe6ec` 60-150, trời trên `0x2f86d4`, giữa `0xa9d8ef`, dưới
  `0xdcefe6`, ánh sáng bán cầu `0xe4f4ff`/`0x56713a` 0,75, nắng `0xfff0d2` 1,7, mặt đất trộn `0x6cbd45` và
  `0x467f2c`, cỏ màu HSL 0,24 bão hòa 0,55 (1162-1176, 1244, 1268, 1436).
- [ ] Thời tiết `WXC[1] = {rain: .28, bow: 1}`: chu kỳ 150 giây, mưa trong 28% đầu (khoảng 42 giây), nắng giảm 50%, trời xám
  55%, ánh sáng bán cầu giảm 25%, mặt trời mờ; tạnh mưa thì cầu vồng hiện rồi mờ trong 30 giây; tiếng mưa tắt
  (2230, `wxTick` 2258-2264). Chu kỳ tính theo đồng hồ thật nên mọi máy cùng mưa.
- [ ] Cây: 125 cây trong đảo, mọi kiểu ngẫu nhiên (cây tán tròn, cây hoa hồng/cam/vàng/tím, bạch dương, thông xanh/xanh lam,
  cây quả, nấm đỏ/xanh, dừa), 110 cây ngoài mép (1350-1370).
- [ ] 85 tảng đá (đá to thì chắn đường), 100 bụi dương xỉ, 650 bông hoa (InstancedMesh), cỏ 10000 (máy chạm 3800) đung đưa
  theo gió (1371-1375, 1427-1440).
- [ ] Núi lửa xa ở (14, -165) có miệng lửa, khói và tàn lửa; 7 núi xa màu `0x5f8a4c`; 10 cụm mây trôi; 7 chim bay vòng;
  12 bướm (1298-1305, 1762-1768, 2924).
- [ ] Không có đồ trang trí riêng chương 1 (mục "Đồ trang trí riêng từng chương" chỉ có chương 3, 4, 5, 7). Bản đồ phiêu
  lưu vẽ chặng 1 là đồi cỏ, hoa, bướm (3446-3449).
- [ ] Ảnh chương `img/ch1.jpg`, màu chặng `#5cb85c`.

### 2.9 Kết thúc chương 1

- [ ] Tiêu đề "Cả nhà khủng long đã lớn!" (`CHS[1].end` 1189).
- [ ] Huy hiệu 1 "Người nuôi khủng long" cho người chơi của máy này (2036, 3055).
- [ ] Không có vật phẩm thưởng chương 1, nên `#endTxt` không có câu "Phần thưởng" (3064).
- [ ] Mở khóa chương 2 (`unlock(2)`, `dinoUnl`) trừ khi là đảo riêng khóa chương (3059).
- [ ] Nút "Sang chương 2: Bãi biển San hô" (một máy, giữ số người), chúa đảo "Đưa cả đảo sang chương 2…", khách "Chờ chúa
  đảo…" (3059-3064).
- [ ] Nhắc cài app ở màn kết thúc (`pwaTip($('#pwaTipE'))`).
- [ ] "Chơi tiếp" cho chơi tiếp chương 1 sau khi thắng (`won` giữ true, không hiện lại màn kết thúc).
- [ ] Bản lưu một máy chương 1 dùng khóa `dinoSave:solo` / `dinoSave:duo` (không có hậu tố `:c1`) (3106).

### 2.10 Bảng số liệu chương 1 (tra nhanh)

| Việc | Câu hỏi | Thời gian câu | No | Sao | Hồi lại |
| --- | --- | --- | --- | --- | --- |
| Bắt mồi | từ vựng / hình | 25 / 30-35 giây | +30 (+40 Móng vuốt) | +10 | 8 giây |
| Hái quả | ngữ pháp | 25 giây | +20 (+10 Ba lô, +10 Giỏ) | +10 | 25 giây |
| Uống nước | đọc hiểu | 40-50 giây | +15 | +15 | chờ 15 giây |
| Ấp trứng | nói | không giới hạn | -15 (cần ≥ 50) | +25 | trứng không hồi |
| Mầm nhờ đọc | nói | không giới hạn | +15 | +15 | 150-240 giây |
| Rương | từ vựng/ngữ pháp | 25 giây | 0 | +10 (+20 nếu đủ đồ) | 30 giây |
| Con mồi lớn | 2 câu từ vựng/ngữ pháp | 25 giây | +50 mỗi người | +20 mỗi người | chuyển chỗ ngay |
| Quà sự kiện | từ sự kiện | 30 giây | 0 | +10 | 45 giây |

Thêm: Vương miện +5 sao mỗi lần `feed`. No giảm 1,05/giây. Bé lớn +0,06 mỗi `feed`.

---

## 3. Chương 2-10 (tóm tắt, làm sau)

Mọi chương vẫn giữ vòng chơi gốc của chương 1 (con mồi, hồ, trứng, rương, con mồi lớn, Mầm). Riêng "bụi" đổi nghĩa ở
chương 2, 6, 10. `goal` là mục tiêu một máy, `goalOn` là mục tiêu online (`goalN` 2286). Tiến độ chung là biến `shells`.

### Chương 2: Bãi biển San hô (huy hiệu "Đôi tai vàng", thưởng Phao bơi)

- [ ] Mục tiêu 10 vỏ sò (online 10); bụi thành vỏ sò (câu ngữ pháp như hái quả), mỗi vỏ +1 tiến độ, lâu đài cát hiện dần
  từng phần (`castle` 1971, `castleUpd` 2002).
- [ ] Câu bắt mồi là bài nghe (`CHS[2].listen`); đảo nhỏ hơn `WR = 66`, có biển, bọt sóng, 60 cây (dừa nhiều).
- [ ] Thủy triều: chu kỳ 80 giây, 16 giây cuối là triều lên, đảo co lại 8 đơn vị, vỏ sò xa hơn 40 bị ngập; cả đội trả lời
  đúng 3 câu bất kỳ để đẩy lùi sóng, mỗi bạn +10 sao; triều rút để lại vỏ sò mới ven biển (`TIDE` 1284, 3002-3007).
- [ ] Con mồi: cua, rùa, gà con, ếch, bọ. Thời tiết nắng chói (`glare`). Phao bơi không bị sóng đẩy.

### Chương 3: Rừng rậm Kho báu (huy hiệu "Thợ săn kho báu", thưởng Mũ thám hiểm)

- [ ] Mục tiêu 3 kho báu (online 5); bản đồ kho báu bằng tiếng Anh, 8 manh mối `TRS` mỗi cái 3 mức chữ theo cấp, thứ tự
  xáo cố định `TORD` (1231-1241), có nút Nghe (`mapUpd` 3272).
- [ ] Mốc: cây đỏ, cây xanh lam, chòi cũ cửa xanh, thuyền, tảng đá lớn, thác nước; 14 chỗ đào `SLOTS` (1228); đào chờ 2,5
  giây, sai chỗ thì "Không có kho báu ở đây", đúng thì +20 sao; ghi `track` "Đọc chỉ dẫn" (2511-2514, 2455).
- [ ] Sương mù mỗi 95 giây (20 giây cuối), mưa to (rain 0,5); cây Việt Nam (tre, chuối, cau, đa), 170 cây, dây leo dương xỉ.

### Chương 4: Làng Nấm (huy hiệu "Bạn của làng", thưởng Đồng hồ đeo tay)

- [ ] Mục tiêu 5 việc (online 8); đồng hồ làng 1 giây thật = 2 phút, ai cũng thấy cùng giờ (`VCLK` 2164); tháp đồng hồ 2 mặt.
- [ ] Việc dân làng nhờ theo mốc 2 giờ làng, lệch giờ theo cấp (Starters giờ chẵn, Movers rưỡi, Flyers 15/45), câu nhờ theo
  cấp, 6 chỗ làm (gà, giếng, hoa, lò bánh, chuông, phơi đồ); đúng chỗ, không sớm hơn 10 phút làng, lỡ quá 25 phút thì đổi
  việc; +15 sao; `track` "Giờ giấc" (`JOBS` 2168, `jobFor` 2171, 2501-2505).
- [ ] Chợ phiên mỗi 120 giây (25 giây cuối) ở tháp đồng hồ: xếp đúng thứ tự 4 việc trong ngày, +20 sao, mỗi người một lần
  mỗi phiên (`makeRoutineQ` 2058, 2484).
- [ ] Đồng hồ chỉ hiện số với Starters hoặc có Đồng hồ đeo tay. Trời hoàng hôn tím, trăng, sao, đom đóm, nấm khổng lồ, dân làng.

### Chương 5: Thung lũng Trái cây (huy hiệu "Bàn tay xanh", thưởng Giỏ trái cây)

- [ ] Mục tiêu 4 giỏ (online 6); chợ: trả lời câu đếm để mua 2 hạt (−5 sao nếu có ≥ 5) (2506).
- [ ] 6 ô vườn: gieo (cần hạt) → tưới 3 lần (câu đếm, mỗi lần `feed(10, 8)`) → ra quả → thu hoạch +15 sao, +1 giỏ (2451-2454).
- [ ] Đàn chim mỗi 100 giây (20 giây cuối): "Đuổi chim" (câu đếm) +10 sao; không đuổi thì chim ăn quả (ô đang có quả lùi
  một bậc) (`evtTick` 2050).
- [ ] Câu đếm: Starters đếm emoji quả, Movers some/any/much/many, Flyers bài toán chợ (`makeCountQ` 2211). Cây châu Phi, rơm,
  hàng rào, cối xay gió, ruộng hoa.

### Chương 6: Núi Tuyết (huy hiệu "Kiến trúc sư băng", thưởng Áo len)

- [ ] Mục tiêu 6 khối băng (online 10); bụi thành khối băng, câu xếp câu `makeOrderQ` (câu `WIN` mùa đông + câu SPK).
- [ ] Lạnh: no giảm ×1,5 (Khăn 1,2, Áo len 1), gần lửa trại < 7 chỉ ×0,3; bão tuyết mỗi 100 giây (22 giây cuối) gấp đôi,
  sương dày, tuyết bay ngang (`coldK` 2271, 2996-2998).
- [ ] Nhà băng hiện dần; lửa trại; hồ đóng băng; con mồi chim cánh cụt.

### Chương 7: Thị trấn Khủng long (huy hiệu "Người đưa thư nhanh nhất", thưởng Mũ bưu tá)

- [ ] Mục tiêu 5 bưu kiện (online 8); lấy ở post office (câu từ vựng), không trùng nơi lần trước, hộp hiện trên lưng.
- [ ] Địa chỉ theo cấp: tên nơi / nghề người nhận / vị trí "opposite, next to, behind" (`PARCEL` 2090), có nút Nghe.
- [ ] Giao đúng nhà +20 sao (Mũ bưu tá +30), sai nhà "Không phải nhà này"; `track` "Đọc địa chỉ" (2488-2492).
- [ ] 7 tòa nhà có biển tên, đường, đèn phố, dãy nhà xa, dân thị trấn, mưa nhẹ và cầu vồng, cây Bắc Mỹ.

### Chương 8: Hang Pha lê (huy hiệu "Ngọn đuốc sáng", thưởng Đèn đội đầu)

- [ ] Mục tiêu 5 cột (online 5); hang tối, mỗi người một đèn đuốc tắt dần trong 70 giây (không giảm khi đang trả lời),
  trả lời đúng bất kỳ câu nào thì sáng lại; cảnh báo khi < 25% (`caveTick` 2132, 2813).
- [ ] Mỗi cột 4 viên pha lê màu/cao khác nhau; câu so sánh theo cấp (biggest/smallest, tallest/shortest, taller than…
  but shorter than…), có hình SVG (`makeCmpQ` 2137); đúng +20 sao, cột sáng.
- [ ] Đá rơi mỗi 110 giây (slot chẵn) chắn một cột chưa sáng; "Dọn đá" (câu ngữ pháp) +10 sao (`evtTick` 2054, 2486).
- [ ] Con mồi dơi, hạt lấp lánh tím.

### Chương 9: Đảo Bay trên mây (huy hiệu "Nhà du hành mây", thưởng Đôi cánh giấy)

- [ ] Mục tiêu 4 mảnh sao (online 4); đảo chính + 4 đảo nhỏ (moon, star, rainbow, sun) nối bằng cầu vồng, rơi khỏi đảo
  bị chặn ở mép (`ISL` 1258, `push` 2386).
- [ ] Bến khinh khí cầu mỗi đảo: câu "kế hoạch" chọn câu đúng ngữ pháp theo cấp (`makeFlyQ` 2158); không phải Starters thì
  50% có thêm câu hướng gió (ngược chiều) (`makeWindQ` 2062); Đôi cánh giấy bay không cần trả lời.
- [ ] Trên đảo nhỏ: "Lấy mảnh sao" (từ vựng hoặc đọc) +20 sao. Trời hồng tím, trăng, sao, biển mây.

### Chương 10: Núi Lửa (huy hiệu "Người hùng Đảo Khủng Long", thưởng Vương miện lửa + giấy khen)

- [ ] Mục tiêu 6 tường đá (online 10); bụi thành đống đá phát sáng, câu ôn tập trộn mọi loại, thời gian ×0,8 (tối thiểu 20 giây)
  (`makeReview` 2065); dung nham dâng mỗi 80 giây (20 giây cuối, chỉ cảnh báo).
- [ ] Đủ tường thì Rồng lửa thức dậy ở đấu trường (24, -40); 3 vòng Từ vựng, Nghe, Xếp câu; mỗi vòng cần 3 câu đúng
  (online 5), mỗi câu đúng +15 sao; rồng nhỏ dần, thua thì hóa vàng (`DR` 2067, `dragonWake` 2078, 2445-2446, 2487).
- [ ] Thắng khi `DR.r ≥ 3`; giấy khen in được; câu từ vựng lấy chủ đề ngẫu nhiên của mọi chương (50%).
- [ ] Trời đỏ sẫm, tro bụi và tàn lửa, sông dung nham, núi lửa lớn gần đảo, con mồi thằn lằn và bọ.
