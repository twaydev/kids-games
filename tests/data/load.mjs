// Nạp bank.js + questions.js bằng node:vm và ghép như index.html
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
const DINO = new URL('../../dino/', import.meta.url);
export const read = f => readFileSync(new URL(f, DINO), 'utf8');
export const LEVELS = ['starters', 'movers', 'flyers'];
export const KINDS = ['VOC', 'GRA', 'REA', 'SPK'];

export function load() {
  const ctx = vm.createContext({});
  ctx.window = ctx; // window = chính context
  vm.runInContext(read('bank.js') + read('questions.js') + '\n;globalThis.__LV=LV;', ctx);
  // Bản sao bộ gốc (trước khi ghép) để biết câu đến từ file nào
  const BANK = JSON.parse(JSON.stringify(ctx.__LV)), QBANK = JSON.parse(JSON.stringify(ctx.QBANK));
  const LV = ctx.__LV;
  for (const lv of LEVELS) { const q = QBANK[lv]; if (q) for (const k of KINDS) if (q[k]) LV[lv][k] = LV[lv][k].concat(q[k]); }
  return { BANK, QBANK, LV: JSON.parse(JSON.stringify(LV)), THEMES: QBANK.THEME || {} };
}

// Giống ttsPlay / tts_harvest.py norm()
export const norm = x => String(x || '').replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/_{2,}/g, 'blank')
  .replace(/[^A-Za-z0-9 .,!?'":;()\-]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 220);
