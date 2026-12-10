# Bộ test Đảo Khủng Long

Ba tầng, chạy hoàn toàn trên máy (không cần mạng, không gọi AI thật):

| Lệnh (trong `tests/`) | Kiểm tra gì | Thời gian |
| --- | --- | --- |
| `npm run test:data` | Dữ liệu câu hỏi (`dino/bank.js`, `dino/questions.js`): đúng dạng, đáp án không trùng câu sai, gợi ý không lộ đáp án, đủ từ cho mỗi bộ, ký tự đọc được, `dino/tts-list.txt` đủ câu | < 1 giây |
| `npm run test:worker` | `cloud/worker.js` chạy trong Miniflare với Durable Object thật: lưu đảo/hồ sơ, giới hạn ghi, CORS, relay WebSocket, `/tts`, `/stt` (AI giả), giới hạn theo IP, trần chi phí AI, `/log` và gửi tiếp sang Sentry | ~3 giây |
| `npm run test:e2e` | Game thật trong Chromium (Playwright): trang chủ, 10 chương, trả lời câu hỏi, chia đôi màn hình, lưu/chơi tiếp, đảo chung 2 máy, đảo riêng, PWA khi mất mạng, micro chấm phát âm | ~2–3 phút |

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
- Đồ hoạ để mức "Thấp" (`localStorage.dinoQm`) cho nhanh. Chromium vẽ WebGL bằng CPU nên mỗi thao tác mất 1–3 giây; các test chờ theo trạng thái game, không chờ theo giây.
- Biến môi trường: `PW_CHROMIUM` (đường dẫn Chromium có sẵn), `E2E_WORKERS`, `E2E_WEB_PORT` (4173), `E2E_SYNC_PORT` (8788).
- Test hỏng thì xem trace: `npx playwright show-trace test-results/<test>/trace.zip`.

## CI
- `.github/workflows/test.yml` chạy cả ba tầng trên mỗi PR và mỗi lần push lên `main`; e2e hỏng thì tải báo cáo ở mục Artifacts.
- `.github/workflows/deploy-worker.yml` chạy `test:worker` trước, đạt mới deploy Worker.

## Lỗi đã biết, đang được test ghi lại
- Worker: gửi số chương xen kẽ (1, 2, 1, 2…) thì lách được giới hạn ghi 10 giây. Test `test.fails` trong `worker/http.test.mjs`; sửa xong Worker thì bỏ `.fails` và xoá test "hành vi hiện tại" bên cạnh.
- Dữ liệu: 3 đoạn đọc hiểu Flyers dài hơn 220 ký tự nên giọng máy chủ bị cắt câu hỏi (`LONG_ALLOW`), "cloudy" có gợi ý "clouds" (`LEAK_ALLOW`). Sửa dữ liệu rồi xoá dòng tương ứng trong `data/questions.test.mjs`.
