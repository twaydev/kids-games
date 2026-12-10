# Kids Games (kids.tway.dev)

Game web cho trẻ học tiếng Anh. Mỗi game nằm trong một thư mục riêng; trang gốc chuyển tới game mặc định.

## Đảo Khủng Long (`/dino`)

Game 3D cho 1–2 người chơi (chia đôi màn hình): hai chú khủng long cùng săn mồi, kiếm ăn, mở rương báu và nuôi con. Muốn làm gì cũng phải trả lời câu hỏi tiếng Anh theo cấp độ Cambridge Starters, Movers hoặc Flyers.

- Một file `dino/index.html` tĩnh, dùng three.js r128 từ cdnjs
- Âm thanh tổng hợp bằng WebAudio, đọc mẫu bằng SpeechSynthesis, nhận giọng nói bằng Web Speech API (Chrome/Edge)
- Triển khai: Vercel, không cần build

## Đảo Khủng Long 2 (`/dino2`, đang làm)

Bản v2 độc lập với cảnh 3D mới (three.js 0.180 qua import map, không build). Xem `dino2/README.md` và quy tắc 3D ở `dino2/docs/3d-rules.md`.
