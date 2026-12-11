# Kids Games (kids.tway.dev)

Game web cho trẻ học tiếng Anh. Mỗi game nằm trong một thư mục riêng; trang gốc chuyển tới game mặc định.

## Đảo Khủng Long (`/dino`)

Game 3D cho 1–2 người chơi (chia đôi màn hình): hai chú khủng long cùng săn mồi, kiếm ăn, mở rương báu và nuôi con. Muốn làm gì cũng phải trả lời câu hỏi tiếng Anh theo cấp độ Cambridge Starters, Movers hoặc Flyers.

- HTML/JS tĩnh: trang `dino/index.html`, logic `dino/game.js`, phần 3D ở `dino/3d/` (three.js 0.180 qua import map, không CDN). Quy tắc 3D: `dino/3d/docs/3d-rules.md`
- Âm thanh tổng hợp bằng WebAudio, đọc mẫu bằng SpeechSynthesis, nhận giọng nói bằng Web Speech API (Chrome/Edge)
- Triển khai: Vercel, không cần build
