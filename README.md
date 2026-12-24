# Kids Games (kids.tway.dev)

Game web cho trẻ học tiếng Anh. Mỗi game một thư mục; trang gốc giới thiệu và dẫn vào game.

## Đảo Khủng Long (`/dino`)

Game 3D cho 1–2 bé (chia đôi màn hình) hoặc chơi online cùng bạn. Khủng long săn mồi, hái quả, mở rương, nuôi con, xây tổ riêng. Muốn làm gì cũng phải trả lời câu hỏi tiếng Anh Cambridge Starters, Movers hoặc Flyers (nghe, từ vựng, ngữ pháp, đọc hiểu, xếp câu, nói). 40 chương, mỗi chương một đảo và một nhiệm vụ.

```mermaid
flowchart TB
  subgraph M["Máy của bé (trình duyệt, PWA)"]
    direction LR
    G["game.js + ch/chN.js<br/>luật, câu hỏi, chương"] --> T["3d/ (three.js)<br/>vẽ cảnh"]
    G --> S[("localStorage<br/>tiến độ theo bé")]
  end
  M <-->|"WebSocket: chơi online"| R["Relay"]
  M <-->|"lưu, tải đảo, hồ sơ, tổ, xếp hạng"| D[("Durable Object")]
  M <-->|"giọng đọc, chấm nói"| A["/tts, /stt (AI)"]
  subgraph C["Cloudflare Worker sync.tway.dev"]
    R
    D
    A
  end
```

Không cần tài khoản. Mất mạng vẫn chơi được (lưu trên máy, service worker giữ code).

## Tài liệu

| Muốn biết | Đọc |
| --- | --- |
| Các phần ghép với nhau thế nào, dữ liệu nằm đâu | [docs/kien-truc.md](docs/kien-truc.md) |
| Câu hỏi hiện ra, bé trả lời, nói và chấm điểm | [docs/cau-hoi-va-cham-diem.md](docs/cau-hoi-va-cham-diem.md) |
| Thêm hoặc sửa một chương | [dino/ch/README.md](dino/ch/README.md) |
| Quy tắc hình 3D, ngân sách draw call | [dino/3d/docs/3d-rules.md](dino/3d/docs/3d-rules.md), [dino/3d/README.md](dino/3d/README.md) |
| Worker, giao thức online, chi phí | [cloud/README.md](cloud/README.md) |
| Chạy test, CI | [tests/README.md](tests/README.md) |
| Quy ước làm việc với Claude | [CLAUDE.md](CLAUDE.md) |

## Chạy và kiểm tra

- Game là HTML/JS tĩnh, không bước build: mở thư mục gốc bằng một máy chủ tĩnh bất kỳ rồi vào `/dino/`.
- Test: `cd tests && npm ci --legacy-peer-deps && npm test` (xem `tests/README.md`).
- Triển khai: web lên Vercel khi gộp vào `main`; Worker tự lên Cloudflare khi `cloud/` đổi (sau khi qua `test:worker`).

## Phần khác trong repo

- `articles/`, `tools/social/`: bài học mỗi ngày (một từ một bài) và công cụ đăng.
- `xep-hang.html`: bảng xếp hạng tuần (chỉ hiện biệt danh).
- `dino/progress.html`, `dino/words.html`: tiến độ của bé và kho từ vựng.
