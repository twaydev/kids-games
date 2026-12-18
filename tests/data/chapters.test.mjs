// dino/chapters.js: danh sách chương dùng chung cho game, trang tiến độ, trang từ vựng và service worker.
// Mỗi chương phải đủ thông tin cho bản đồ, có ảnh; chương có code riêng (mod) phải có file dino/ch/chN.js đăng ký đúng số.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
import { read } from './load.mjs';

const DINO = new URL('../../dino/', import.meta.url);
const ctx = vm.createContext({ location: { search: '' } });
vm.runInContext(read('chapters.js'), ctx);
const CHS = ctx.DINO_CHAPTERS;

test('chapters.js: số chương liền nhau từ 1, mỗi chương đủ tên, huy hiệu, thông tin bản đồ, ảnh', () => {
  const ns = Object.keys(CHS).map(Number);
  assert.deepEqual(ns, ns.map((_, i) => i + 1), 'số chương phải là 1, 2, 3… liền nhau');
  assert.equal(ctx.DINO_MAXCH, ns.length);
  for (const n of ns) {
    const c = CHS[n], w = `chương ${n}`;
    for (const k of ['n', 'end', 'badge']) assert.ok(typeof c[k] === 'string' && c[k], `${w}: thiếu ${k}`);
    assert.match(c.info?.c || '', /^#[0-9a-f]{6}$/i, `${w}: màu bản đồ`);
    assert.ok(Array.isArray(c.info.how) && c.info.how.length, `${w}: các bước`);
    assert.ok(c.info.sk && c.info.rw, `${w}: kỹ năng, phần thưởng`);
    if (c.goal) assert.ok(c.goalOn >= 1 && c.gl, `${w}: goalOn, gl`);
    assert.ok(fs.existsSync(new URL(`img/ch${n}.jpg`, DINO)), `${w}: thiếu img/ch${n}.jpg`);
  }
  assert.ok(ctx.DINO_CAPE >= 1 && ctx.DINO_CAPE <= ns.length, 'DINO_CAPE');
  assert.ok(CHS[ctx.DINO_CAPE].cert, 'chương nhận áo choàng phải có giấy khen');
});

test('chapters.js: chương có mod có file dino/ch/chN.js gọi DinoCh(N, …); không có file thừa', () => {
  // home.js là Tổ riêng (?home=1), không phải chương: kiểm tra riêng ở test bên dưới
  const files = fs.readdirSync(new URL('ch/', DINO)).filter(f => f.endsWith('.js') && f !== 'home.js');
  for (const f of files) {
    const n = +f.match(/^ch(\d+)\.js$/)?.[1];
    assert.ok(CHS[n]?.mod, `dino/ch/${f} không có chương mod tương ứng trong chapters.js`);
  }
  for (const n of Object.keys(CHS).filter(n => CHS[n].mod)) {
    const src = read(`ch/ch${n}.js`);
    const reg = vm.createContext({});
    vm.runInContext(read('chapters.js') + '\n' + src, reg);
    assert.equal(typeof reg.DCH?.[n], 'function', `ch/ch${n}.js phải gọi DinoCh(${n}, G => ({…}))`);
  }
});

test('sw.js lưu sẵn chapters.js, ảnh và file chương lấy từ chapters.js', () => {
  const sw = read('sw.js');
  assert.match(sw, /importScripts\('\/dino\/chapters\.js'\)/);
  assert.match(sw, /'\/dino\/chapters\.js'/);
  assert.match(sw, /CHMODS/);
});

test('ch/home.js (Tổ riêng) gọi DinoCh("home", …) và sw.js lưu sẵn để mở khi mất mạng', () => {
  const reg = vm.createContext({});
  vm.runInContext(read('chapters.js') + '\n' + read('ch/home.js'), reg);
  assert.equal(typeof reg.DCH?.home, 'function');
  assert.match(read('sw.js'), /'\/dino\/ch\/home\.js'/);
});
