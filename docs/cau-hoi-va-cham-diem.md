# Câu hỏi, trả lời, nói và chấm điểm

Đọc từ `dino/game.js` (`ask`, `choose`, `askSpeak`, `recMic`, `gradeWords`).

## 1. Một câu trắc nghiệm

```mermaid
flowchart TB
  A["Việc trên đảo cần câu hỏi<br/>(mồi, bụi quả, rương, việc chương)"] -->|"ask(p, câu, cb)"| B["makeQ chọn dạng<br/>pick(): túi bốc thăm, ít lặp"]
  B --> C["Dựng bảng<br/>câu, 4 đáp án, thanh giờ"]
  C -->|"sau 350 ms"| D["Tự đọc câu hỏi (/tts)<br/>nghe: đọc từ cần nghe"]
  D --> E{"choose(k)"}
  E -->|đúng| F["Ô xanh, pháo hoa + chữ khen<br/>3 câu liền: vàng<br/>sao bay về ô đếm, khủng long nhảy"]
  E -->|"sai / hết giờ"| G["Tô đỏ ô chọn, không lộ đáp án<br/>chữ lắc + mưa xanh"]
  F --> H["Tự đóng sau 1 s"]
  G --> H
  H -->|"cb(ok)"| I["Chương thưởng<br/>hoặc báo thử lại"]
```

- Dạng câu: từ vựng (30% có hình), nghe, ngữ pháp, đọc hiểu, xếp câu.
- Không đọc tự động: câu tiếng Việt và xếp câu (sẽ lộ đáp án).
- Câu do máy chủ chấm (`q.remote`, lính gác khi đột kích): bảng khóa, hỏi máy chủ đáp án rồi chấm như thường.
- Câu trả lời ngay trên đảo (không qua bảng) gọi `G.cheer(p, đúng?)` để có cùng hiệu ứng.
- Máy bật "giảm chuyển động": chỉ hiện chữ, không bắn pháo.

## 2. Câu Nói

```mermaid
flowchart TB
  A["askSpeak(p, cb)"] --> B["Chọn câu mẫu (pick)<br/>bảng không có ô đáp án"]
  B --> C{"Máy ghi âm được?"}
  C -->|có| D["Micro: ghi âm, gửi /stt<br/>chấm từng từ (mục 3, 4)"]
  C -->|"không / bé chọn"| E["Nhận dạng của trình duyệt<br/>hoặc xếp lại câu từ trí nhớ"]
  D --> F{"≥ 70%?"}
  E --> F
  F -->|đạt| G["endSpk: pháo hoa"]
  F -->|"chưa, lần 1-2"| H["Báo điểm, thử lại"]
  H --> D
  F -->|"chưa, lần 3"| I["Chữ động viên, kết thúc"]
  G --> J["cb(ok)"]
  I --> J
```

## 3. Ghi âm và gửi lên máy chủ

```mermaid
flowchart TB
  A["Bấm micro<br/>recMic"] --> B{"getMic()"}
  B -->|"bị chặn"| B1["Chỉ cách mở quyền, ở lại bảng"]
  B -->|"lỗi khác"| B2["Báo lỗi, 1,3 s sau<br/>chuyển sang xếp câu"]
  B -->|ok| C["Ghi (mp4/webm, tối đa 12 s)<br/>sttWarm làm nóng kết nối"]
  C --> D{"Bấm dừng"}
  D -->|"dưới 0,7 s"| D1["Nhắc đọc to cả câu, không gửi"]
  D -->|"từ 0,7 s"| E["POST /stt"]
  E --> F["Máy chủ: kiểm Origin, loại, cỡ,<br/>giới hạn IP, trần chi phí<br/>Deepgram Nova-3"]
  F -->|"{text, words[w, c]}"| G["gradeWords (mục 4)"]
  F -->|"429 / 502 / mạng lỗi"| H["'Chưa chấm được', bấm lại<br/>không tính lượt thử"]
```

Chưa có thời hạn chờ cho lệnh gửi `/stt` ở phía máy: mạng treo thì nút kẹt ở "Đang chấm…" đến khi trình duyệt tự báo lỗi.

## 4. Chấm điểm

```mermaid
flowchart TB
  A["Từ máy nghe được (w, độ tin cậy c)<br/>và câu mẫu"] --> B["Ghép theo thứ tự (LCS)<br/>trùng hẳn 2 điểm, gần giống 1 điểm"]
  B --> C["Xanh: trùng và c ≥ 0,6 → 1 điểm"]
  B --> D["Vàng: gần giống, hoặc c thấp → 0,6 điểm"]
  B --> E["Đỏ: không nghe thấy → 0 điểm"]
  C --> F["Điểm = tổng / số từ"]
  D --> F
  E --> F
  F --> G{"≥ 70%?"}
  G -->|có| H["≥ 90% 'Xuất sắc!', còn lại 'Tốt lắm!'"]
  G -->|không| I["tries + 1<br/>lần 3: kết thúc sai"]
  H --> J["Còn từ vàng/đỏ: giữ bảng, bé chạm từ để nghe,<br/>bấm 'Tiếp tục'. Không còn: tự đóng sau 1 s"]
```

"Gần giống": từ dài hơn 3 chữ sai 1 chữ (từ ≥ 6 chữ sai 2 chữ). Máy không ghi âm được thì chấm theo cả câu bằng `sim()`, cũng ngưỡng 70%, không tô màu từng từ.
