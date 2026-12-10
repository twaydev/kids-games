// questions.js - đọc ngân hàng câu hỏi của v1 (dino/questions.js nạp trước, đặt window.QBANK).
// v2 chỉ ĐỌC dữ liệu này, không sửa. Tạo câu: từ vựng (nghe gợi ý, chọn từ) và ngữ pháp (điền chỗ trống).
const LEVELS = ['starters', 'movers', 'flyers'];

function shuffle(list, random) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

export function createQuestionDeck(level = 'starters', random = Math.random) {
  const bank = window.QBANK?.[level];
  if (!bank) throw new Error('Thiếu ngân hàng câu hỏi: cần nạp ../dino/questions.js trước');
  const recent = [];
  const fresh = (kind, n) => {
    for (let t = 0; t < 20; t++) { const i = Math.floor(random() * n); if (!recent.includes(kind + i)) return i; }
    return Math.floor(random() * n);
  };
  return {
    level,
    next() {
      let q;
      if (bank.GRA?.length && random() < 0.3) {
        const i = fresh('g', bank.GRA.length), [sentence, answer, ...wrong] = bank.GRA[i];
        q = { id: 'g' + i, kind: 'grammar', prompt: sentence, say: sentence.replace('___', '...'),
              choices: shuffle([answer, ...wrong], random), answer };
      } else {
        const i = fresh('v', bank.VOC.length), [word, hint] = bank.VOC[i];
        const others = shuffle(bank.VOC.filter(v => v[0] !== word), random).slice(0, 2).map(v => v[0]);
        q = { id: 'v' + i, kind: 'vocab', prompt: hint, say: hint, choices: shuffle([word, ...others], random), answer: word };
      }
      recent.push(q.id); if (recent.length > 12) recent.shift();
      return q;
    },
  };
}

export { LEVELS };
