# kids-sync (Cloudflare Worker)

Lưu ảnh chụp đảo của game Đảo Khủng Long để chúa đảo mới (hoặc người mở đảo đầu tiên) tải về.

- `PUT /island/:id` — chúa đảo gửi ảnh chụp (JSON, `v: 1`), khoảng 15 giây/lần và khi rời trang
- `GET /island/:id` — tải ảnh chụp mới nhất (`null` nếu chưa có)
- `PUT /player/:code` — sao lưu hồ sơ một bé (tên, cấp độ, loại/màu khủng long, sao, túi đồ)
- `GET /player/:code` — lấy lại hồ sơ bằng mã khôi phục (dạng `7F3A-K9QD`)

Mỗi `:id` là một Durable Object dùng SQLite (chạy được trên gói Workers Free).

## Triển khai

```bash
cd cloud
npx wrangler login
npx wrangler deploy
```

Worker sẽ chạy ở `https://sync.tway.dev`. Game đọc địa chỉ này trong hằng `SYNC_URL` (file `dino/index.html`).
Nếu Worker chưa chạy, game vẫn chơi bình thường, chỉ không lưu và khôi phục được đảo.
