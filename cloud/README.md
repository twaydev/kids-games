# kids-sync (Cloudflare Worker)

Lưu ảnh chụp đảo của game Đảo Khủng Long để chúa đảo mới (hoặc người mở đảo đầu tiên) tải về, và sao lưu hồ sơ từng bé theo mã khôi phục.

- `PUT /island/:id` — chúa đảo gửi ảnh chụp (JSON, `v: 1`), tối đa 30 giây/lần và chỉ khi tiến độ thay đổi, cộng một lần khi rời trang
- `GET /island/:id` — tải ảnh chụp mới nhất (`null` nếu chưa có)
- `PUT /player/:code` — sao lưu hồ sơ một bé (tên, cấp độ, loại/màu khủng long, sao, túi đồ, huy hiệu), tối đa 60 giây/lần và chỉ khi có thay đổi
- `GET /player/:code` — lấy lại hồ sơ bằng mã khôi phục (dạng `7F3A-K9QD`)

Mỗi `:id` là một Durable Object dùng SQLite (chạy được trên gói Workers Free).

## Triển khai

```bash
cd cloud
npx wrangler login
npx wrangler deploy
```

Worker sẽ chạy ở `https://sync.tway.dev`. Game đọc địa chỉ này trong hằng `SYNC_URL` (file `dino/index.html`).
Nếu Worker chưa chạy hoặc bị chặn, game vẫn chơi bình thường và vẫn lưu trên máy, chỉ không lưu/khôi phục được qua mạng.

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

Lớp 10 bé chơi online 1 giờ: khoảng 120 lần ghi đảo + 600 lần ghi hồ sơ (mức tối đa, thực tế ít hơn vì chỉ ghi khi có thay đổi) ≈ 720 yêu cầu.
Gói Free (100.000 yêu cầu Durable Object và 100.000 dòng ghi mỗi ngày) đủ cho hơn 100 giờ-lớp mỗi ngày.

## Kiểm thử nhanh

```bash
cd cloud
node test.mjs
```

Chạy Worker với Durable Object giả lập trong bộ nhớ, in ra kết quả của từng trường hợp (ghi hợp lệ, ghi dồn dập, đổi chương, thiếu Origin, mã sai dạng, quá lớn...).
