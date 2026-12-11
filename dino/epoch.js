/* Mốc dữ liệu của game. Đổi giá trị E (và DATA_EPOCH trong cloud/worker.js cho khớp) là reset toàn bộ:
   mỗi máy khi mở trang lần đầu sau đó xoá sạch dữ liệu game cũ trong trình duyệt (mọi khoá bắt đầu bằng "dino"),
   còn máy chủ coi đảo, hồ sơ bé, bảng xếp hạng cũ như không có và từ chối dữ liệu không mang mốc mới.
   Lần reset 11/12/2026: xoá cả tên và mã của bé (người dùng chốt). */
(function(){var E='2026-12-11';window.DINO_EPOCH=E;try{if(localStorage.getItem('dinoEpoch')!==E){
  Object.keys(localStorage).forEach(function(k){if(k.indexOf('dino')===0)localStorage.removeItem(k)});
  try{Object.keys(sessionStorage).forEach(function(k){if(k.indexOf('dino')===0)sessionStorage.removeItem(k)})}catch(e){}
  localStorage.setItem('dinoEpoch',E)}}catch(e){}})();
