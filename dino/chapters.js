/* Danh sách chương của Đảo Khủng Long: MỘT chỗ duy nhất cho tên, mục tiêu, thông tin bản đồ, huy hiệu.
   Dùng chung cho game (game.js), trang tiến độ (progress.html), trang từ vựng (words.html) và service worker (sw.js).

   Thêm chương mới: thêm một mục vào CHAPTERS (số chương nối tiếp), ảnh img/chN.jpg. Chương có code riêng thì đặt
   mod: 1 và viết dino/ch/chN.js, đăng ký bằng DinoCh(N, G => ({ ...móc })). File chương chỉ được tải khi mở đúng
   chương đó (index.html nạp nó ngay trước game.js); sw.js tự lưu sẵn mọi file chương có mod: 1.
   Các móc (hook) game.js gọi và cổng G: xem dino/ch/README.md.

   Mỗi mục:
     n      tên chương              end   câu khi xong chương     gl  tên mục tiêu     goal/goalOn  số mục tiêu (1 máy / online)
     beach, jungle, ...             cờ cách chơi cũ của chương 2–10, game.js đọc (sẽ bỏ dần khi tách từng chương ra dino/ch/)
     mod    1 = có file dino/ch/chN.js         mis  [biểu tượng, chữ] trên thẻ nhiệm vụ (chương 1–10 ở bảng MIS của game.js)
     cert   chữ trên giấy khen khi xong chương này (không có = không phát giấy khen)
     badge  tên huy hiệu            info  thông tin trên bản đồ: c màu, how các bước, sk kỹ năng, rw phần thưởng */
(function (W) {
  const CHAPTERS = {
    1: { n: "Đồng cỏ Khởi đầu", gob: 1, end: "Cả nhà khủng long đã lớn!", badge: "Người nuôi khủng long", info: {c: "#5cb85c",how: ["Bắt mồi, hái quả, uống nước: trả lời đúng câu tiếng Anh", "Tìm tổ trứng, đọc to một câu để ấp trứng", "Nuôi khủng long con lớn lên"],sk: "Từ vựng, ngữ pháp, đọc, nói",rw: "Huy hiệu Người nuôi khủng long"} },
    2: { n: "Bãi biển San hô", mod: 1, gob: 1, listen: true, goal: 10, goalOn: 10, gl: "Vỏ sò", end: "Lâu đài cát đã xong!", badge: "Đôi tai vàng", info: {c: "#3fa9d9",how: ["Bắt mồi bằng cách nghe rồi chọn từ", "Nhặt 10 vỏ sò để xây lâu đài cát", "Thủy triều lên: cả đội trả lời đúng 3 câu"],sk: "Nghe, màu sắc, động vật biển",rw: "Phao bơi"} },
    3: { n: "Rừng rậm Kho báu", mod: 1, gob: 1, goal: 3, goalOn: 5, gl: "Kho báu", end: "Tìm được hết kho báu!", badge: "Thợ săn kho báu", info: {c: "#2e8b57",how: ["Đọc bản đồ kho báu bằng tiếng Anh", "Đi tới đúng chỗ (behind, next to, under…) rồi bấm Đào", "Tìm đủ 3 kho báu"],sk: "Đọc chỉ dẫn, giới từ vị trí",rw: "Mũ thám hiểm"} },
    4: { n: "Làng Nấm", mod: 1, gob: 1, goal: 5, goalOn: 8, gl: "Việc làng", end: "Nhà nấm của khủng long con đã xong!", badge: "Bạn của làng", info: {c: "#d9534f",how: ["Đọc việc dân làng nhờ", "Nhìn đồng hồ, làm đúng chỗ, đúng giờ", "Xong 5 việc để dựng nhà nấm"],sk: "Giờ giấc, việc hằng ngày",rw: "Đồng hồ đeo tay"} },
    5: { n: "Thung lũng Trái cây", mod: 1, gob: 1, goal: 4, goalOn: 6, gl: "Giỏ quả", end: "Đủ trái cây cho bữa tiệc!", badge: "Bàn tay xanh", info: {c: "#f0a030",how: ["Ra chợ trả lời đúng để mua hạt giống", "Gieo hạt, tưới cây bằng câu đúng, đuổi chim", "Thu hoạch 4 giỏ quả cho bữa tiệc"],sk: "Đếm, some/any, giá tiền",rw: "Giỏ trái cây"} },
    6: { n: "Núi Tuyết", mod: 1, gob: 1, goal: 6, goalOn: 10, gl: "Nhà băng", end: "Nhà băng xây xong trước bão!", badge: "Kiến trúc sư băng", info: {c: "#5aaee0",how: ["Xếp chữ thành câu đúng để đẽo khối băng", "Xây xong nhà băng trước bão tuyết", "Trời lạnh: đứng gần lửa trại để sưởi"],sk: "Viết câu, quần áo, thời tiết",rw: "Áo len"} },
    7: { n: "Thị trấn Khủng long", mod: 1, gob: 1, goal: 5, goalOn: 8, gl: "Bưu kiện", end: "Giao hết bưu kiện rồi!", badge: "Người đưa thư nhanh nhất", info: {c: "#8e6ac8",how: ["Lấy bưu kiện ở post office", "Đọc địa chỉ: tên nơi, nghề nghiệp, vị trí", "Giao đúng nhà 5 bưu kiện"],sk: "Nơi chốn, nghề nghiệp, chỉ đường",rw: "Mũ bưu tá"} },
    8: { n: "Hang Pha lê", mod: 1, gob: 1, goal: 5, goalOn: 5, gl: "Cột pha lê", end: "Cả hang sáng rực rồi!", badge: "Ngọn đuốc sáng", info: {c: "#6a4fb3",how: ["Hang tối: trả lời đúng để giữ đuốc sáng", "Nhìn hình, so sánh các viên pha lê", "Thắp sáng 5 cột pha lê"],sk: "So sánh hơn, nhất",rw: "Đèn đội đầu"} },
    9: { n: "Đảo Bay trên mây", mod: 1, gob: 1, goal: 4, goalOn: 4, gl: "Mảnh sao", end: "Đài quan sát sao đã sáng!", badge: "Nhà du hành mây", info: {c: "#ff7ab6",how: ["Chọn câu đúng để khinh khí cầu cất cánh", "Bay tới 4 đảo nhỏ, lấy mảnh sao", "Gió đổi chiều: chọn đúng hướng"],sk: "Kế hoạch, tương lai, phương hướng",rw: "Đôi cánh giấy"} },
    10: { n: "Núi Lửa", mod: 1, gob: 1, goal: 6, goalOn: 10, gl: "Tường đá", end: "Cả đội đã thắng Rồng lửa!", badge: "Người hùng Đảo Khủng Long", cert: "đã hoàn thành cả 10 chương và cùng cả đội đánh bại Rồng lửa", info: {c: "#e8552f",how: ["Trả lời câu ôn tập để xây tường đá", "Cả đội đấu Rồng lửa 3 vòng: Từ vựng, Nghe, Xếp câu", "Nhận giấy khen người hùng"],sk: "Ôn tập tất cả",rw: "Vương miện lửa + giấy khen"} },
    11: { n: "Nông trại Bình minh", mod: 1, goal: 6, goalOn: 10, gl: "Thú về chuồng", mis: ["🐄", "Lùa thú lạc về chuồng"], end: "Cả đàn thú đã về chuồng!", badge: "Bạn của nông trại", info: {c: "#e0a040",how: ["Đọc thẻ: con vật nào, đang làm gì, ở đâu", "Tìm đúng con, trả lời đúng để nó đi theo", "Dẫn 6 con thú lạc về chuồng"],sk: "Con vật nông trại, đang làm gì (is eating)",rw: "Mũ rơm"} },
    12: { n: "Phòng khám Khủng long", mod: 1, goal: 5, goalOn: 8, gl: "Bệnh nhân khỏi", mis: ["🩺", "Chữa bệnh cho khủng long"], end: "Cả đảo khỏe mạnh rồi!", badge: "Bác sĩ nhí", info: {c: "#e05a6a",how: ["Tìm khủng long bị ốm, nghe kể rồi chọn chỗ đau", "Về phòng khám lấy đúng thuốc ở tủ thuốc", "Mang thuốc tới chữa khỏi 5 bệnh nhân"],sk: "Bộ phận cơ thể, bệnh, lời khuyên (should)",rw: "Ống nghe"} },
    13: { n: "Đại hội Thể thao", mod: 1, goal: 3, goalOn: 5, gl: "Lần về top 3", mis: ["🏃", "Về top 3 cuộc đua"], end: "Bạn là nhà vô địch!", badge: "Nhà vô địch", info: {c: "#3a9ad8",how: ["Tới sân vận động, vào vạch xuất phát", "Chạy qua cổng, trả lời đúng để tăng tốc", "Về top 3 trong 3 cuộc đua"],sk: "Thể thao, số thứ tự, nhanh/chậm",rw: "Giày thể thao"} },
    14: { n: "Trường Khủng long", mod: 1, goal: 5, goalOn: 8, gl: "Việc thầy nhờ", mis: ["🏫", "Mang đồ tới đúng phòng học"], end: "Cả trường cảm ơn bạn!", badge: "Học trò chăm", info: {c: "#f0b030",how: ["Đọc việc thầy Tê giác nhờ", "Đếm đồ ở kệ trước trường", "Mang tới đúng phòng học, nhớ nội quy"],sk: "Trường lớp, số tới 100, must/mustn't",rw: "Cặp sách"} },
    15: { n: "Bảo tàng Hóa thạch", mod: 1, goal: 4, goalOn: 4, gl: "Bộ xương", mis: ["🦴", "Đào xương, ghép bộ xương"], end: "Bảo tàng đủ 4 bộ xương rồi!", badge: "Nhà cổ sinh vật", info: {c: "#c8a060",how: ["Tìm gò đất có xương lộ ra, đào lấy xương", "Mang xương về bảo tàng (museum)", "Trả lời đúng để ghép đủ 4 bộ xương"],sk: "Quá khứ đơn, was/were, khủng long",rw: "Kính lúp"} },
    16: { n: "Tiệc Sinh nhật Bà", mod: 1, goal: 5, goalOn: 8, gl: "Người tới tiệc", mis: ["🎂", "Chọn quà, mời cả nhà dự tiệc"], end: "Cả nhà đã về mừng sinh nhật Bà!", badge: "Cháu ngoan", info: {c: "#f08ab8",how: ["Tới bàn quà cạnh bàn tiệc, nghe lời nhắn và chọn đúng quà", "Mang quà tới đúng người trong nhà (theo cột sáng)", "Trả lời đúng để mời người đó về dự tiệc"],sk: "Gia đình, whose / 's, would like",rw: "Nơ cài"} },
    17: { n: "Đêm nhạc Khủng long", mod: 1, goal: 5, goalOn: 8, gl: "Nhạc công", mis: ["🎵", "Lắng nghe, tìm nhạc công khắp đảo"], end: "Ban nhạc đã đủ, buổi hòa nhạc bắt đầu!", badge: "Nhạc trưởng nhí", info: {c: "#7a5ad8",how: ["Nghe lời nhạc trưởng: cần bạn chơi nhạc cụ nào", "Lắng tai: càng gần bạn đang tập đàn càng nghe to, có nốt nhạc bay", "Trả lời đúng để mời bạn đó lên sân khấu"],sk: "Nhạc cụ, can, so sánh hơn, trạng từ",rw: "Tai nghe"} },
    18: { n: "Sa mạc Nắng", mod: 1, goal: 5, goalOn: 8, gl: "Ốc đảo", mis: ["🏜️", "Theo lời chỉ đường, đào tìm mạch nước"], end: "Sa mạc có lại nước rồi!", badge: "Nhà thám hiểm sa mạc", info: {c: "#e0a040",how: ["Nghe lời chỉ đường: đi về hướng nào, tìm dấu hiệu gì", "Tới đúng dấu hiệu, đào tìm nước và trả lời đúng", "Bình nước vơi dần: về ốc đảo uống nước khi sắp hết"],sk: "Hướng north/south/east/west, giới từ, so sánh",rw: "Bình nước da"} },
    19: { n: "Rừng Đêm Kể chuyện", mod: 1, goal: 6, goalOn: 8, gl: "Trang truyện", mis: ["📖", "Theo đom đóm tìm trang truyện"], end: "Câu chuyện đã trọn vẹn, chúc ngủ ngon!", badge: "Người kể chuyện", info: {c: "#3a4a8a",how: ["Theo đàn đom đóm và cột sáng tới lồng đèn đang sáng", "Đọc hoặc nghe trang truyện", "Trả lời đúng câu hỏi để ghép trang vào quyển truyện của bác Cú"],sk: "Đọc hiểu truyện, quá khứ đơn",rw: "Mũ ngủ"} },
    20: { n: "Đảo Bão", mod: 1, goal: 6, goalOn: 8, gl: "Hải đăng", mis: ["⛈️", "Thắp hải đăng, đấu Bạch tuộc Bão"], end: "Bão tan rồi! Cả đội đã thắng Bạch tuộc Bão!", badge: "Người hùng Biển cả", cert: "đã hoàn thành cả 20 chặng và cùng cả đội đánh bại Bạch tuộc Bão", info: {c: "#4a5a8a",how: ["Thắp sáng các ngọn hải đăng bằng câu ôn tập", "Cả đội đấu Bạch tuộc Bão 3 vòng: Từ vựng, Nghe, Xếp câu", "Nhận giấy khen người hùng phần 2"],sk: "Ôn tập tất cả",rw: "Đinh ba + giấy khen"} }
  };
  W.DINO_CHAPTERS = CHAPTERS;
  W.DINO_MAXCH = Object.keys(CHAPTERS).length;
  /* Áo choàng siêu nhân: thưởng khi có đủ huy hiệu các chương 1..CAPE (giữ lời hứa "hoàn thành cả 10 chương" khi có thêm chương) */
  W.DINO_CAPE = 10;

  /* Đăng ký code riêng của chương: dino/ch/chN.js gọi DinoCh(N, G => ({...})). */
  W.DinoCh = (n, factory) => { (W.DCH = W.DCH || {})[n] = factory; };

  /* Chương đang mở theo ?ch= (đúng như game.js đọc). Đảo riêng khóa chương thì game.js tự chuyển trang sau. */
  W.dinoChOf = () => {
    try { const u = +new URLSearchParams(W.location.search).get('ch'); if (CHAPTERS[u]) return u; } catch (e) {}
    return 1;
  };
})(globalThis);
