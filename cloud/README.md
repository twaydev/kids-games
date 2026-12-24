# kids-sync (Cloudflare Worker)

Lưu ảnh chụp đảo của game Đảo Khủng Long để chúa đảo mới (hoặc người mở đảo đầu tiên) tải về, và sao lưu hồ sơ từng bé theo mã khôi phục.

- `PUT /island/:id` — chúa đảo gửi ảnh chụp (JSON, `v: 1`), tối đa 30 giây/lần và chỉ khi tiến độ thay đổi, cộng một lần khi rời trang
- `GET /island/:id` — tải ảnh chụp mới nhất (`null` nếu chưa có)
- `PUT /player/:code` — sao lưu hồ sơ một bé (tên, cấp độ, loại/màu khủng long, sao, túi đồ, huy hiệu), tối đa 60 giây/lần và chỉ khi có thay đổi
- `GET /player/:code` — lấy lại hồ sơ bằng mã khôi phục (dạng `7F3A-K9QD`)

- `GET /home/me/:code` — tổ riêng của bé (chủ tổ, theo mã bé): khủng long con, kệ đồ, công trình, kho ngoài (`yard`), két (`bank`), sức chứa, tốc độ sinh của cải mỗi giờ. Chưa có tổ thì trả bản mặc định (không ghi)
- `PUT /home/me/:code` — lưu tổ (tên, loài, màu, khủng long con, kệ đồ, công trình). Worker làm sạch dữ liệu, mỗi công trình mỗi lần chỉ lên 1 cấp, **bỏ qua** `yard`/`bank` máy gửi lên
- `POST /home/me/:code/collect` — thu kho ngoài vào két (không vượt sức chứa két, phần dư ở lại)
- `GET /home/:hid` — xem tổ của bé khác theo mã tổ công khai `hid` (24 ký tự hex = sha256(`home|` + mã bé)): không có két, không lộ mã bé. Chưa có tổ thì `null`

Mỗi tổ là một Durable Object `HomeStore` (`home:<hid>`, migration `v5`). Của cải sinh theo giờ được tính ngay khi đọc/ghi (không chạy nền):

| Công trình (cấp 0–3) | Tác dụng |
| --- | --- |
| Vườn quả `orchard` | 2/4/6/8 quả mỗi giờ; kho ngoài chứa 30/45/60/80 quả |
| Mỏ đá quý `mine` | 0/1/2/3 đá quý mỗi giờ; kho ngoài chứa 0/15/25/40 |
| Két `safe` | Két chứa 40/80/160/320 quả và 20/40/80/160 đá quý |
| Cổng `gate` | Trang trí (tên tổ) |

- `POST /board-put`, `GET /board` — bảng xếp hạng tuần (mỗi bé một bản ghi theo mã băm, top 50 sao tuần, chuỗi ngày, số từ thuộc; tính lại tối đa mỗi phút)
- `GET /tts?t=<câu>` — giọng đọc tiếng Anh (≤ 220 ký tự). Thứ tự: lưu đệm edge → kho `TtsStore` → tạo mới (Kokoro nếu có khóa, rồi Deepgram Aura 2, Aura 1). Câu đã tạo lưu vĩnh viễn; tạo mới cần Origin hợp lệ, giới hạn theo IP và trần ký tự mỗi ngày
- `POST /stt` — nhận bài ghi âm (mp4/webm/ogg…), Deepgram Nova-3 trả `{text, words:[{w,c}]}`; game chấm từng từ. Giới hạn theo IP và trần giây ghi âm mỗi ngày
- `GET /rooms?n=` — số bạn đang ở đảo chung của từng chương (lưu đệm 15 giây)
- `POST /raid/(find|start|answer|end|gift)/:code` — đột kích tổ bạn: máy chủ ra đề, chấm và chia của
- `POST /log` — game gửi lỗi, log, đo hiệu năng (xem phần Sentry bên dưới)
- `GET /ws/:island` (WebSocket) — **kết nối chơi online**. Mỗi đảo là một Durable Object `Relay`; mọi máy nối vào đó và Durable Object chuyển tin giữa các máy (thay cho WebRTC/PeerJS, không cần STUN/TURN, chạy được trên 4G và wifi trường học)

Mỗi `:id` là một Durable Object dùng SQLite (chạy được trên gói Workers Free).

### Giao thức Relay (tin JSON)
| Tin | Ai gửi | Ý nghĩa |
| --- | --- | --- |
| nối `wss://…/ws/<đảo>?id=<mã kết nối>` | máy | máy chủ trả `open`, hoặc `taken` nếu mã đang có người dùng (dùng để chọn chúa đảo: ai giữ được mã bằng tên đảo là chúa đảo), `roomfull` nếu quá 24 kết nối |
| `{op:'conn',to,cid,meta}` → `ack` | khách → chúa đảo | mở kênh; không có người nhận thì trả `nopeer` |
| `{op:'d',to,cid,m}` | hai chiều | dữ liệu game |
| `{op:'x',to,cid}` | hai chiều | đóng kênh |
| `{op:'gone',id}` | máy chủ | một máy đã rời; các máy đóng kênh với máy đó |
| `{"op":"ping"}` → `{"op":"pong"}` | máy | giữ kết nối, trả lời tự động không đánh thức Durable Object |

## Triển khai

```bash
cd cloud
npx wrangler login
npx wrangler deploy
```

Worker chạy ở `https://sync.tway.dev`; địa chỉ được ghi thẳng trong `dino/game.js` (`TTSU`, `STTU`, `SIG`). Gộp vào `main` có đổi `cloud/` thì workflow **Deploy Worker** tự chạy `test:worker` rồi deploy (và mỗi đêm tạo tiếp tiếng đọc từ `dino/tts-list.txt`).
Nếu Worker chưa chạy hoặc bị chặn, game vẫn chơi bình thường và vẫn lưu trên máy, chỉ không lưu/khôi phục được qua mạng.

### Thứ tự đưa lên
Worker lên trước, web lên sau: gộp vào `main` thì Worker tự deploy cùng lúc với Vercel. Đổi giao thức mà máy cũ còn dùng thì giữ tương thích cũ (khóa bản lưu và tin online giữ nguyên).

## Chốt chặn chi phí có sẵn trong code

| Chốt chặn | Ở đâu | Tác dụng |
| --- | --- | --- |
| Chỉ ghi khi có thay đổi | game | Chúa đảo bỏ qua ảnh chụp giống lần trước; hồ sơ chỉ gửi khi sao/đồ/huy hiệu đổi |
| Giãn nhịp ghi | game | Đảo 30 giây/lần (trước 15), hồ sơ 60 giây/lần (trước 30) |
| Bắt buộc Origin hợp lệ khi ghi | Worker | Script ngoài trang game không ghi được (403) |
| Tên đảo, mã bé đúng dạng | Worker | Đường dẫn lạ bị từ chối (404), không tạo dữ liệu mới |
| Giới hạn kích thước | Worker | Đảo 64 KB, hồ sơ 8 KB (413) |
| 1 lần ghi / 10 giây cho mỗi đảo, mỗi hồ sơ | Durable Object | Ghi dồn dập bị trả 429; riêng lần đổi chương của đảo luôn được ghi |
| Bỏ qua dữ liệu giống hệt | Durable Object | Không tốn dòng ghi khi nội dung không đổi |
| Tổ riêng: ghi cần Origin hợp lệ, ≤ 16 KB, 1 lần ghi / 10 giây, không đổi thì không ghi; kho và két chỉ Worker tính | Worker + Durable Object | Máy bé không tự cộng của cải được; xem tổ người khác không lộ mã bé |
| Relay: chỉ nhận WebSocket từ trang game, tên đảo đúng dạng | Worker | Trang khác không mở được kết nối (403/404) |
| Relay: tối đa 24 kết nối mỗi đảo, tin tối đa 32 KB | Durable Object | Một đảo không phình to |
| `/tts`, `/stt`: giới hạn theo IP và trần chi phí AI mỗi ngày (429 khi chạm) | Worker + Durable Object | Không ai làm cháy hạn mức AI; câu đã đọc rồi không tốn thêm |
| Relay: WebSocket Hibernation, ping trả lời tự động | Durable Object | Đảo im lặng thì không tính thời gian chạy |

## Gửi lỗi sang Sentry (tuỳ chọn, gói Developer miễn phí)

Game vẫn gửi lỗi về `/log` như cũ (không đổi gì ở phía game). Khi Worker có secret `SENTRY_DSN`, mỗi lỗi còn được gửi tiếp sang Sentry,
và lỗi bất ngờ của chính Worker cũng được báo sang Sentry. Không dùng SDK: Worker tự dựng envelope và gửi thẳng tới Sentry.

- **Giữ trong hạn mức miễn phí (5.000 lỗi/tháng):** mỗi lỗi tối đa 3 lần/ngày, cả hệ thống tối đa 150 lần/ngày (≈ 4.650/tháng). Báo cáo GitHub hằng ngày vẫn đếm đủ mọi lần.
- **Không gửi thông tin của bé:** chỉ có thông điệp lỗi, stack (bỏ phần `?…` của địa chỉ), loại máy/trình duyệt và bản build. Sentry chỉ thấy IP của Cloudflare.
- **Cài đặt:** tạo dự án JavaScript trên sentry.io (nên chọn vùng dữ liệu EU), chép DSN, thêm vào secret `SENTRY_DSN` của repo trên GitHub,
  rồi chạy lại quy trình **Deploy Worker** (hoặc đợi lần đổi code tiếp theo trong `cloud/`). Nên bật thêm trong cài đặt dự án Sentry:
  *Prevent Storing of IP Addresses* và *Data Scrubber*.
- **Hiệu năng:** mỗi lần tải trang game gửi một *pageload transaction* (TTFB, FCP, LCP, CLS, INP và thời gian vào màn hình chính), xem ở mục Web Vitals / Performance của Sentry.
  Worker ghi 10% request `/tts`, `/stt`, `/island`, `/player` thành transaction (thời gian, mã trả về, giọng đọc đã dùng).
- **Log:** Worker gửi các dòng log (lỗi/đổi giọng đọc TTS, lỗi STT, chạm trần chi phí); game gửi sự kiện quan trọng qua `window.__log(mức, nội dung, {thuộc tính})`
  (mất kết nối đảo, phải dùng giọng của máy), tối đa 20 dòng mỗi lần mở trang. Xem ở mục Logs của Sentry.
- **Metric (Application Metrics, 5 GB/tháng):** Worker ghi `http.server.duration` (mọi request `/tts`, `/stt`, `/island`, `/player`), `tts.requests` (nguồn: edge/store/new), `tts.generate`, `tts.chars`,
  `ai.budget_used` (% trần AI trong ngày), `http.rate_limited`, `stt.duration`, `stt.audio_size`. Game gửi qua `window.__metric(kiểu, tên, giá trị, đơn vị, {thuộc tính})`:
  `game.fps`, `session.length`, `online.connect`, `online.disconnect`, `online.connect_failed`, `tts.device_voice` (gom 30 số đo/gói, tối đa 120 mỗi lần mở trang; Worker tối đa 600/phút mỗi isolate; 10.000 gói/ngày).
- Trần mỗi ngày cho hiệu năng và log: 5.000 mỗi loại (đếm trong Durable Object); log của Worker tối đa 120 dòng/phút mỗi isolate. Mã đảo riêng và mã bé được che (`-p-******`, `****-****`).
- Bỏ secret `SENTRY_DSN` (`npx wrangler secret delete SENTRY_DSN`) là tắt.

## Việc cần làm trên bảng điều khiển Cloudflare (không làm được bằng code)

1. **Giữ gói Workers Free.** Đây là chốt chặn chắc nhất: vượt hạn mức trong ngày thì thao tác ghi/đọc báo lỗi đến 00:00 UTC (7 giờ sáng giờ Việt Nam), không phát sinh tiền. Game vẫn lưu trên máy.
2. **Thêm 1 luật giới hạn tần suất (rate limiting)** cho tên miền `tway.dev` (gói Free được 1 luật, đếm theo IP, chu kỳ 10 giây):
   - Điều kiện: `http.host eq "sync.tway.dev" and http.request.method eq "PUT"`
   - Đếm theo: IP
   - Ngưỡng: 30 yêu cầu / 10 giây
   - Hành động: Block trong 10 giây

   Một lớp 10 bé dùng chung một mạng chỉ gửi vài yêu cầu mỗi 10 giây, nên ngưỡng này không chặn nhầm.
3. **Nếu lên gói trả phí:** bật thông báo khi mức sử dụng vượt ngưỡng (billing / usage notifications) để biết sớm.
4. **Theo dõi:** xem số yêu cầu và số dòng ghi trong mục Workers và Durable Objects; mã 429/403 tăng bất thường là dấu hiệu bị spam.

## Ước tính

**Chơi online qua Relay:** mỗi máy gửi vị trí khoảng 15 tin/giây. Durable Object tính tin nhận vào theo tỉ lệ 20:1, tin gửi đi không tính.
Một đảo 10 bé chơi 1 giờ ≈ 540.000 tin ≈ 27.000 yêu cầu tính phí, cộng thời gian chạy ≈ 460 GB-s.
- Gói Free (100.000 yêu cầu và 13.000 GB-s mỗi ngày): khoảng 3–4 giờ đảo đủ 10 bé mỗi ngày (đảo ít người thì được nhiều giờ hơn).
- Gói Paid ($5/tháng, gồm 1 triệu yêu cầu và 400.000 GB-s): mỗi giờ đảo 10 bé thêm khoảng $0,01.

**Lưu đảo và hồ sơ:**

Lớp 10 bé chơi online 1 giờ: khoảng 120 lần ghi đảo + 600 lần ghi hồ sơ (mức tối đa, thực tế ít hơn vì chỉ ghi khi có thay đổi) ≈ 720 yêu cầu.
Gói Free (100.000 yêu cầu Durable Object và 100.000 dòng ghi mỗi ngày) đủ cho hơn 100 giờ-lớp mỗi ngày.

## Kiểm thử

```bash
cd tests && npm run test:worker
```

Chạy Worker thật trong Miniflare (Vitest): Origin, tên đảo/mã bé, giới hạn kích thước và tần suất ghi, relay WebSocket, /tts và /stt với AI giả lập (không gọi mạng).
