# Bộ test Đảo Khủng Long

Ba tầng, chạy hoàn toàn trên máy (không cần mạng, không gọi AI thật):

| Lệnh (trong `tests/`) | Kiểm tra gì | Thời gian |
| --- | --- | --- |
| `npm run test:data` | Danh sách chương `dino/chapters.js` (đủ thông tin, có ảnh, file `dino/ch/chN.js` khớp `mod`); dữ liệu câu hỏi (`dino/bank.js`, `dino/questions.js`): đúng dạng, đáp án không trùng câu sai, gợi ý không lộ đáp án, đủ từ cho mỗi bộ, ký tự đọc được, `dino/tts-list.txt` đủ câu; logic cắt từ `index.html`: bảng hình của bài nghe, lịch sự kiện Giáng sinh/Tết, nhiệm vụ ngày, chuỗi ngày học | < 1 giây |
| `python3 -m unittest discover -s tests/social -v` (từ thư mục gốc) | Công cụ tạo bài học mỗi ngày (`tools/social`): chọn từ, slug, trang bài, JSON-LD, sitemap, chạy lại không đổi, lệnh ffmpeg (giả lập), `nghia.json` | ~2 giây |
| `npm run test:worker` | `cloud/worker.js` chạy trong Miniflare với Durable Object thật: lưu đảo/hồ sơ, giới hạn ghi, CORS, relay WebSocket, `/tts`, `/stt` (AI giả), giới hạn theo IP, trần chi phí AI, `/log` và gửi tiếp sang Sentry | ~3 giây |
| `npm run test:e2e` | Game thật trong Chromium (Playwright): trang chủ, 10 chương, trả lời câu hỏi, chạm mặt đất để đi, chia đôi màn hình, lưu/chơi tiếp, đảo chung 2 máy, đảo riêng, PWA khi mất mạng, micro chấm phát âm, nhiệm vụ ngày + chuỗi ngày, sự kiện Giáng sinh/Tết, linh vật, trang Bài học mỗi ngày (chia sẻ, câu đố, chuyển hướng), kiểm tra mọi liên kết, game gửi lỗi/log/hiệu năng | ~4 phút |

## Cài đặt

```bash
cd tests
npm ci --legacy-peer-deps        # npm 10 bị lỗi nếu không có cờ này
npx playwright install chromium  # chỉ cần cho e2e
npm test                         # chạy cả ba
```

## Cách e2e chạy offline
- `playwright.config.mjs` tự bật 2 máy chủ: `e2e/server.mjs` (phục vụ thư mục gốc, giả lập `cleanUrls` của Vercel) và `wrangler dev --local` chạy `cloud/worker.js` (cấu hình `e2e/wrangler.e2e.toml`, không có AI).
- `e2e/fixtures.mjs` chặn mọi máy chủ bên ngoài: three.js và peerjs lấy từ `node_modules`, `sync.tway.dev` chuyển về Worker trên máy (WebSocket được nối từ Node), `/tts` trả 404 để game dùng giọng của máy, `/stt` trả kết quả giả. Test hỏng nếu trang có lỗi JS hoặc hiện `#errbox`.
- Sự kiện theo mùa phụ thuộc ngày thật nên mọi trang `/dino` được thêm `?event=none` (trừ khi test tự ghi `?event=xmas|tet`). Mọi câu đọc bằng giọng máy được ghi vào `window.__said`, nhờ đó test giải được bài nghe có hình.
- Đồ hoạ để mức "Thấp" (`localStorage.dinoQm`) cho nhanh. Chromium vẽ WebGL bằng CPU nên mỗi thao tác mất 1–3 giây; các test chờ theo trạng thái game, không chờ theo giây.
- Trang bài học lấy ảnh/tiếng/video từ `dino-media.tway.dev` (R2): `e2e/server.mjs` trả file giả nhỏ cho `/media/*`, và giả lập các chuyển hướng trong `vercel.json`.
- `e2e/telemetry.spec.mjs` mở game dưới tên `kids.tway.dev` (Chromium `--host-resolver-rules`) để đoạn gửi lỗi/log chạy; mọi gói tin `/log` bị chặn lại trong test, không tới máy chủ thật.
- Số chương các test theo chương (`chapters`, `hinh3d`, bản đồ) lấy từ `dino/chapters.js` (`MAXCH` trong `helpers.mjs`): thêm chương thì test tự chạy thêm. `chapter-mod` kiểm tra các móc của file chương và bản đồ khi có thêm chương.
- Các luồng chơi có test: chương (`chapters`, `progress-flow`: thắng chương, huy hiệu, mở chương sau, giấy khen, trang tiến độ), câu hỏi (`question`), nhiệm vụ ngày (`daily`), sự kiện (`events`), chơi tiếp (`resume`), hai người một máy (`split`), online và đảo riêng (`online`, `dao`), hồ sơ bé, mã bé, cài đặt (`profile-settings`), bản đồ, điện thoại, gợi ý cài app (`map-mobile`), thanh trên, thẻ nhiệm vụ, đồng hồ làng, nút Nói, mất mạng (`play-extras`).
- Biến môi trường: `PW_CHROMIUM` (đường dẫn Chromium có sẵn), `E2E_WORKERS`, `E2E_WEB_PORT` (4173), `E2E_SYNC_PORT` (8788).
- Test hỏng thì xem trace: `npx playwright show-trace test-results/<test>/trace.zip`.

## CI
- `.github/workflows/test.yml` chạy trên mỗi PR và mỗi lần push lên `main`: dữ liệu + Worker luôn chạy; Python chỉ khi đổi `tools/social`, `articles`, `dino`; E2E (8 máy) chỉ khi đổi game `dino/`, Worker `cloud/` (game gọi nó khi chơi online, lưu đảo) hoặc chính bộ e2e — đổi trang chủ, `vercel.json` hay bài học mỗi ngày không chạy E2E (bài học đã có test dữ liệu và Python). E2E hỏng thì tải báo cáo ở mục Artifacts.
- `.github/workflows/deploy-worker.yml` chạy `test:worker` trước, đạt mới deploy Worker.

## Lỗi đã biết, đang được test ghi lại
- Từ sự kiện Tết "rice cake" không có hình trong `make_post.EV_PIC` và không có nghĩa trong `nghia.json`, nên không bao giờ thành bài học (`@expectedFailure` trong `social/test_data.py`).
- Worker: gửi số chương xen kẽ (1, 2, 1, 2…) thì lách được giới hạn ghi 10 giây. Test `test.fails` trong `worker/http.test.mjs`; sửa xong Worker thì bỏ `.fails` và xoá test "hành vi hiện tại" bên cạnh.
- Dữ liệu: 3 đoạn đọc hiểu Flyers dài hơn 220 ký tự nên giọng máy chủ bị cắt câu hỏi (`LONG_ALLOW`), "cloudy" có gợi ý "clouds" (`LEAK_ALLOW`). Sửa dữ liệu rồi xoá dòng tương ứng trong `data/questions.test.mjs`.
