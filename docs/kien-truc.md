# Kiến trúc Đảo Khủng Long

## 1. Các phần trên máy bé

```mermaid
flowchart TB
  H["index.html<br/>trang, CSS, nạp theo thứ tự"]
  CH["chapters.js<br/>danh sách 40 chương"]
  Q["questions.js, bank.js<br/>ngân hàng câu hỏi"]
  K["kit.js<br/>khung chương 21-40"]
  CN["ch/chN.js<br/>code riêng của chương"]
  G["game.js<br/>luật, bảng câu hỏi, online"]
  V["3d/src/v1bridge.js<br/>window.V2"]
  H --> CH --> Q --> K --> CN --> G --> V
  V --> R["render/, world/, dinos/<br/>gộp mesh, LOD, da"]
```

- Chỉ chương đang mở tải `ch/chN.js` (và `kit.js` nếu là chương kiểu kit).
- Chương chỉ là các "móc" (`build`, `tick`, `cand`, `act`, `world`…); game.js gọi móc, không có `if (CH === N)`.
- Hình 3D theo ngân sách mức Thấp: ≤ 150 draw call, ≤ 150k tam giác, không shadow map.

## 2. Dữ liệu nằm đâu

```mermaid
flowchart LR
  B["Bé chơi"] --> L[("localStorage<br/>dinoSave:solo|duo|home[:cN]:mã bé")]
  B -->|"mã bé 7F3A-K9QD"| P["PUT /player"]
  B -->|"chúa đảo, 30 s/lần + khi rời"| I["PUT /island"]
  B -->|"tổ riêng"| H["PUT /home/me"]
  B -->|"điểm tuần"| W["POST /board-put"]
  P --> DO[("Durable Object<br/>SQLite")]
  I --> DO
  H --> DO
  W --> DO
```

- Máy là bản chính; mạng chỉ sao lưu và chia sẻ. Worker không tới được thì game vẫn chơi bình thường.
- Mã bé (dạng `7F3A-K9QD`) là chìa khóa khôi phục hồ sơ. Tổ công khai chỉ lộ mã băm `hid`, không lộ mã bé.
- Của cải của tổ (kho ngoài, két) do Worker tính; máy gửi lên bị bỏ qua.

## 3. Chơi online

```mermaid
sequenceDiagram
  participant A as Chúa đảo
  participant W as Worker (Relay)
  participant B as Bạn vào sau
  A->>W: nối /ws/đảo?id=tên đảo
  W-->>A: open (giữ được mã = chúa đảo)
  B->>W: nối /ws/đảo?id=ngẫu nhiên
  W-->>B: open
  B->>W: conn (tới chúa đảo)
  W->>A: conn
  A->>W: ack
  Note over B: tải ảnh chụp đảo từ GET /island
  loop khi chơi
    A->>W: d (vị trí, việc)
    W->>B: d
  end
```

- Mỗi chương một đảo chung (`kidstway-dinoisland-v2-cN`); đảo riêng có mã riêng; tối đa 10 bé, 24 kết nối.
- Relay chỉ chuyển tin. Chúa đảo giữ trạng thái thật và đẩy ảnh chụp lên máy chủ (`PUT /island`) để người sau vào tải về (`GET /island`).
- Chế độ "Cùng wifi" dùng PeerJS (không qua Worker).
- Câu của đột kích Tổ do máy chủ ra đề và chấm (`/raid`).

## 4. Mở game khi mất mạng

```mermaid
flowchart LR
  U["Mở /dino/"] --> SW{"service worker"}
  SW -->|"trang, code: mạng trước<br/>chậm quá 3-4 s thì dùng bản lưu"| N["Mạng"]
  SW -->|"ảnh, phông, three.js:<br/>bản lưu trước"| C["Cache"]
  SW -.->|"không đụng"| S["sync.tway.dev"]
```

Thêm module 3D hay file chương mới: thêm vào `V2MODS` (3D) rồi tăng `V` trong `dino/sw.js`; file chương có `mod: 1` thì sw tự lưu.

## 5. Giọng đọc và chấm nói

Xem [cau-hoi-va-cham-diem.md](cau-hoi-va-cham-diem.md). Tóm tắt: `/tts` đọc câu hỏi (lưu đệm vĩnh viễn, có trần chi phí mỗi ngày), `/stt` nghe bé nói (Deepgram Nova-3), game chấm từng từ.
