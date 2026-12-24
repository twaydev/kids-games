// Tổ riêng của từng bé: /home/me/:code (chủ tổ), /home/me/:code/(collect|feed|deco), /home/:hid (công khai)
import { describe, it, expect } from 'vitest';
import { env, runInDurableObject } from 'cloudflare:test';
import worker, { HOME, homeNest, raidHit, raidGain, raidBack, homeTick, homeCollect, homeClean, homeNew, homeId, homeFeed, homeBuy } from '../../cloud/worker.js';
import { BASE, O, EP } from './helpers.mjs';

let ipN = 1;
const call = (url, init = {}) => worker.fetch(new Request(BASE + url, { ...init, headers: { origin: O, 'cf-connecting-ip': '10.8.0.' + (ipN++ % 250), ...(init.headers || {}) } }), env, { waitUntil() {} });
const put = (code, body, headers = {}) => call('/home/me/' + code, { method: 'PUT', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) });
const body = (o = {}) => ({ v: 1, ep: EP, name: 'Bé An', kind: 'rex', col: 3, babies: [{ kind: 'tri', col: 2, s: .5 }], shelf: ['hat', 'crown'], bld: { orchard: 0, mine: 0, safe: 0, gate: 0 }, ...o });
// Mở khoá nhịp ghi 10 giây và lùi mốc thời gian của tổ (giả như đã trôi qua `h` giờ)
const obj = async code => env.HOME.get(env.HOME.idFromName('home:' + await homeId(code)));
const gap = async code => runInDurableObject(await obj(code), o => { o.last = 0; });
const zero = async code => runInDurableObject(await obj(code), async o => { const x = await o.load(); x.bank = { fruit: 0, gem: 0 }; await o.save(x); });
const ago = async (code, h) => runInDurableObject(await obj(code), async o => { const x = await o.load(); x.t -= h * 3600000; await o.save(x); });

describe('tổ riêng: lưu và xem', () => {
  it('tổ chưa có: chủ thấy bản mặc định, người khác thấy null, không tạo dữ liệu', async () => {
    const me = await (await call('/home/me/HOME-0001')).json();
    expect(me).toMatchObject({ v: 1, ep: EP, name: '', babies: [], bld: { orchard: 0, mine: 0, safe: 0, gate: 0 }, yard: { fruit: 0, gem: 0 }, bank: HOME.gift, deco: { fence: 0, lamp: 0, flag: 0, roof: 'green' } });
    expect(me.id).toMatch(/^[0-9a-f]{24}$/);
    expect(me.id).toBe(await homeId('home-0001'));
    expect(await (await call('/home/' + me.id)).json()).toBeNull();
  });

  it('chủ lưu tổ; bản công khai không có két và không lộ mã bé', async () => {
    const r = await put('HOME-0002', body());
    expect(r.status).toBe(200);
    const me = await r.json();
    expect(me).toMatchObject({ name: 'Bé An', kind: 'rex', col: 3, babies: [{ kind: 'tri', col: 2, s: .5 }], shelf: ['hat', 'crown'] });
    const pub = await (await call('/home/' + me.id)).json();
    expect(pub).toMatchObject({ v: 1, id: me.id, name: 'Bé An', babies: [{ kind: 'tri' }], yard: { fruit: 0, gem: 0 } });
    expect(pub.bank).toBeUndefined();
    expect(JSON.stringify(pub)).not.toContain('HOME-0002');
  });

  it('không nhận kho/két máy bé gửi lên; làm sạch tên, loài, đồ', async () => {
    const me = await (await put('HOME-0003', body({ yard: { fruit: 999, gem: 999 }, bank: { fruit: 999, gem: 999 }, name: '<b>Bé</b>   Bo', kind: 'REX<x>', col: 500,
      babies: Array.from({ length: 40 }, () => ({ kind: 'tri', col: 1, s: 9 })), shelf: ['hat', 'BAD ID', 'a'.repeat(20), 'boots'] }))).json();
    expect(me.yard).toEqual({ fruit: 0, gem: 0 });
    expect(me.bank).toEqual(HOME.gift); // chỉ có quà mở tổ
    expect(me.name).toBe('bBé/b Bo');
    expect(me.kind).toBe('rexx');
    expect(me.col).toBe(99);
    expect(me.babies).toHaveLength(HOME.nest.babies[0]); // cấp Tổ 1 chứa 30 bé
    expect(me.babies[0].s).toBe(HOME.feed.born); // bé mới về từ chương: tối đa 0.8, lớn thêm phải cho ăn
    expect(me.shelf).toEqual(['hat', 'boots']);
  });

  it('công trình mỗi lần chỉ lên 1 cấp, không giảm', async () => {
    let me = await (await put('HOME-0004', body({ bld: { orchard: 3, mine: 2, safe: 1, gate: 0 } }))).json();
    expect(me.bld).toEqual({ orchard: 1, mine: 1, safe: 1, gate: 0, kitchen: 0, tower: 0, store: 0, museum: 0 });
    await gap('HOME-0004');
    me = await (await put('HOME-0004', body({ bld: { orchard: 3, mine: 0, safe: 2, gate: 9 } }))).json();
    expect(me.bld).toEqual({ orchard: 2, mine: 1, safe: 2, gate: 1, kitchen: 0, tower: 0, store: 0, museum: 0 });
    expect(me.rate).toEqual({ fruit: HOME.rate.fruit[2], gem: HOME.rate.gem[1] });
  });

  it('ghi dồn dập bị 429; Origin lạ 403; mốc dữ liệu cũ 409; mã/hid sai dạng 404', async () => {
    expect((await put('HOME-0005', body())).status).toBe(200);
    expect((await put('HOME-0005', body({ name: 'khác' }))).status).toBe(429);
    expect((await put('HOME-0006', body(), { origin: 'https://evil.example' })).status).toBe(403);
    expect((await call('/home/me/HOME-0006/collect', { method: 'POST', headers: { origin: 'https://evil.example' } })).status).toBe(403);
    expect((await put('HOME-0007', body({ ep: '2020-01-01' }))).status).toBe(409);
    expect((await call('/home/me/not-a-code')).status).toBe(404);
    expect((await call('/home/ABCDEF')).status).toBe(404);
    expect((await call('/home/' + 'z'.repeat(24))).status).toBe(404);
    expect((await call('/home/me/HOME-0005/other', { method: 'POST' })).status).toBe(404);
    expect((await put('HOME-0008', 'x'.repeat(17000))).status).toBe(413);
  });
});

describe('của cải theo giờ và thu vào két', () => {
  it('kho ngoài đầy dần theo cấp vườn/mỏ và dừng ở sức chứa; thu vào két không vượt sức chứa két', async () => {
    const C = 'HOME-0010';
    await put(C, body());
    await zero(C); // bỏ quà mở tổ để đếm cho gọn
    await ago(C, 3);
    let me = await (await call('/home/me/' + C)).json();
    expect(me.yard).toEqual({ fruit: 6, gem: 0 }); // vườn cấp 0: 2 quả/giờ, chưa có mỏ
    await ago(C, 100);
    me = await (await call('/home/me/' + C)).json();
    expect(me.yard.fruit).toBe(HOME.yard.fruit[0]);
    const pub = await (await call('/home/' + me.id)).json();
    expect(pub.yard.fruit).toBe(HOME.yard.fruit[0]);
    // Két cấp 0 chứa 40 quả: thu 30, còn 0 ngoài sân
    const r = await (await call('/home/me/' + C + '/collect', { method: 'POST' })).json();
    expect(r.got).toEqual({ fruit: 30, gem: 0 });
    expect(r.bank.fruit).toBe(30);
    expect(r.yard.fruit).toBe(0);
    // Thêm 30 quả nữa: két chỉ còn chỗ cho 10, 20 ở lại sân
    await ago(C, 100);
    const r2 = await (await call('/home/me/' + C + '/collect', { method: 'POST' })).json();
    expect(r2.got.fruit).toBe(10);
    expect(r2.bank.fruit).toBe(40);
    expect(r2.yard.fruit).toBe(20);
    // Kho không bị máy bé ghi đè khi lưu tổ
    await gap(C);
    const me2 = await (await put(C, body({ name: 'Mới', yard: { fruit: 0, gem: 0 }, bank: { fruit: 999, gem: 0 } }))).json();
    expect(me2.bank.fruit).toBe(40);
    expect(me2.yard.fruit).toBe(20);
  });

  it('hàm tính thuần: giới hạn 7 ngày một lần, không trừ khi đang vượt sức chứa', () => {
    const h = homeNew(0);
    h.bld = { ...h.bld, orchard: 3, mine: 3 };
    const a = homeTick(h, 3600000);
    expect(a.yard).toEqual({ fruit: 8, gem: 3 });
    expect(a.t).toBe(3600000);
    const big = homeTick({ ...h, yard: { fruit: 500, gem: 0 } }, 3600000);
    expect(big.yard.fruit).toBe(500);
    const far = homeTick(h, 1e15);
    expect(far.yard).toEqual({ fruit: HOME.yard.fruit[3], gem: HOME.yard.gem[3] });
    const { h: c, got } = homeCollect({ ...a, yard: { fruit: 8.7, gem: 3.2 } });
    expect(got).toEqual({ fruit: 8, gem: 3 });
    expect(c.yard.fruit).toBeCloseTo(.7);
    // bld máy gửi rác: giữ cấp cũ
    expect(homeClean({ bld: { orchard: 'x', mine: -5 } }, a).bld).toEqual(a.bld);
  });
});

describe('cho khủng long con ăn và trang trí (tiêu của trong két)', () => {
  const post = (code, op, b) => call('/home/me/' + code + '/' + op, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) });
  const buyGap = async code => runInDurableObject(await obj(code), o => { o.lastBuy = 0; o.last = 0; });

  it('cho ăn: trừ 5 quả, bé lớn thêm 0.1; máy bé gửi độ lớn khác thì máy chủ giữ số của mình', async () => {
    const C = 'HOME-0020';
    await put(C, body({ babies: [{ kind: 'tri', col: 2, s: .5 }, { kind: 'rex', col: 0, s: .3 }] }));
    const r = await (await post(C, 'feed', { i: 1, kind: 'rex', col: 0 })).json();
    expect(r.err).toBeUndefined();
    expect(r.babies[1].s).toBe(.4);
    expect(r.bank.fruit).toBe(HOME.gift.fruit - HOME.feed.fruit);
    // cho nhầm con (danh sách đã đổi): không trừ gì
    await buyGap(C);
    const bad = await (await post(C, 'feed', { i: 1, kind: 'tri', col: 0 })).json();
    expect(bad.err).toBe('gone');
    expect(bad.bank.fruit).toBe(HOME.gift.fruit - HOME.feed.fruit);
    // máy bé lưu tổ với độ lớn cũ hoặc gian lận: giữ số của máy chủ
    await gap(C);
    const me = await (await put(C, body({ babies: [{ kind: 'tri', col: 2, s: 1.2 }, { kind: 'rex', col: 0, s: .3 }, { kind: 'ptero', col: 1, s: 1.1 }] }))).json();
    expect(me.babies.map(b => b.s)).toEqual([.5, .4, HOME.feed.born]);
    // cho ăn liền nhau quá nhanh: 429
    expect((await post(C, 'feed', { i: 0, kind: 'tri', col: 2 })).status).toBe(200);
    expect((await post(C, 'feed', { i: 0, kind: 'tri', col: 2 })).status).toBe(429);
  });

  it('hết quả thì không cho ăn được; lớn hẳn (1.0) thì thôi', () => {
    const h = { ...homeNew(0), babies: [{ kind: 'rex', col: 0, s: .95 }] };
    const a = homeFeed(h, 0, 'rex', 0);
    expect(a.h.babies[0].s).toBe(1);
    expect(homeFeed(a.h, 0, 'rex', 0).err).toBe('grown');
    expect(homeFeed({ ...h, bank: { fruit: 4, gem: 0 } }, 0, 'rex', 0).err).toBe('poor');
  });

  it('món ăn: cần Nhà bếp đủ cấp, tốn đúng của, bé ăn xong vui, bé lớn hẳn đi làm', () => {
    const t0 = 1_000_000, h = { ...homeNew(t0), babies: [{ kind: 'rex', col: 0, s: .3 }], bank: { fruit: 40, gem: 5 } };
    expect(homeFeed(h, 0, 'rex', 0, 'nope', t0).err).toBe('bad');
    expect(homeFeed(h, 0, 'rex', 0, 'stew', t0).err).toBe('kitchen');       // chưa có Nhà bếp
    const k1 = { ...h, bld: { ...h.bld, kitchen: 1 } };
    const a = homeFeed(k1, 0, 'rex', 0, 'stew', t0);
    expect(a.h.babies[0].s).toBe(.55); expect(a.h.bank.fruit).toBe(40 - 12); expect(a.h.babies[0].hp).toBe(t0 + HOME.joyMs);
    expect(homeFeed(k1, 0, 'rex', 0, 'cake', t0).err).toBe('kitchen');      // bánh cần cấp 2
    const k2 = { ...h, bld: { ...h.bld, kitchen: 2 } }, c = homeFeed(k2, 0, 'rex', 0, 'cake', t0);
    expect(c.h.babies[0].s).toBe(.7); expect(c.h.bank).toEqual({ fruit: 32, gem: 2 });
    expect(homeFeed({ ...k2, bank: { fruit: 40, gem: 2 } }, 0, 'rex', 0, 'cake', t0).err).toBe('poor');
    // bé lớn hẳn đi làm: 1 quả/giờ, đang vui thì 1.5; tối đa 10 bé
    const w = { ...homeNew(t0), babies: Array.from({ length: 12 }, () => ({ kind: 'rex', col: 0, s: 1 })), bld: { ...homeNew(t0).bld, orchard: 1 }, t: t0 };
    expect(homeTick(w, t0 + 3600000).yard.fruit).toBeCloseTo(HOME.rate.fruit[1] + 10, 5);
    const j = { ...w, babies: [{ kind: 'rex', col: 0, s: 1, hp: t0 + 9e6 }, { kind: 'rex', col: 0, s: .5 }] };
    expect(homeTick(j, t0 + 3600000).yard.fruit).toBeCloseTo(HOME.rate.fruit[1] + 1.5, 5);
  });

  it('cướp bé thật: thắng bắt một bé (ngẫu nhiên), không bé cuối, mỗi ngày một bé, không khi Đòi lại hay kẻ cướp hết chỗ; bv tăng', () => {
    const now = 5_000_000_000, hid = 'a'.repeat(24), ev = { win: true, hid, name: 'x', kind: 'rex', col: 0, room: true };
    const h = { ...homeNew(now), babies: [{ kind: 'rex', col: 0, s: 1 }, { kind: 'tri', col: 1, s: .5, hp: 99 }, { kind: 'long', col: 2, s: .3 }], yard: { fruit: 10, gem: 0 } };
    const r = raidHit(h, ev, now, () => .5);                                   // 3 bé, .5 -> bé thứ 2 (tri)
    expect(r.baby).toMatchObject({ kind: 'tri', col: 1, s: .5, hp: 99 });
    expect(r.h.babies.map(b => b.kind)).toEqual(['rex', 'long']);
    expect(r.h.bv).toBe(1); expect(r.h.def.babyDay).toBeTruthy(); expect(r.h.def.log[0].baby).toEqual({ kind: 'tri', col: 1 });
    expect(r.h.def.shield).toBeGreaterThan(now);                                // mất bé cũng bật khiên
    // hôm nay đã mất một bé rồi: không mất thêm (dù hết khiên)
    const again = raidHit({ ...r.h, def: { ...r.h.def, shield: 0, n: 0 } }, ev, now + 60_000, () => 0);
    expect(again.baby).toBeNull(); expect(again.h.babies.length).toBe(2);
    // hôm sau lại bị được
    expect(raidHit({ ...r.h, def: { ...r.h.def, shield: 0, n: 0 } }, ev, now + 86_400_000 + 60_000, () => 0).baby).toMatchObject({ kind: 'rex' });
    // không bao giờ cướp bé cuối cùng
    expect(raidHit({ ...h, babies: [h.babies[0]] }, ev, now).baby).toBeNull();
    expect(raidHit({ ...h, babies: [h.babies[0], h.babies[1]] }, ev, now, () => 0).h.babies.length).toBe(1);
    // lượt Đòi lại (của cải), thua, kẻ cướp hết chỗ: không bắt bé
    expect(raidHit(h, { ...ev, rev: true }, now).baby).toBeNull();
    expect(raidHit(h, { ...ev, win: false }, now).baby).toBeNull();
    expect(raidHit(h, { ...ev, room: false }, now).baby).toBeNull();
    // kẻ cướp nhận bé: vào cuối chuồng, bv tăng; hết chỗ thì không nhận
    const mine = { ...homeNew(now), babies: [{ kind: 'rex', col: 0, s: .4 }] }, g = raidGain(mine, { fruit: 0, gem: 0 }, r.baby);
    expect(g.babies.map(b => b.kind)).toEqual(['rex', 'tri']); expect(g.bv).toBe(1); expect(g.babies[1].s).toBe(.5);
    const full = { ...mine, babies: Array.from({ length: homeNest(mine.bld).max }, () => ({ kind: 'rex', col: 0, s: .5 })) };
    expect(raidGain(full, { fruit: 0, gem: 0 }, r.baby).babies.length).toBe(full.babies.length);
    // chuyển hỏng giữa chừng: bé về lại tổ cũ và lượt trong ngày được trả
    const back = raidBack(r.h, { baby: r.baby }).h;
    expect(back.babies.length).toBe(3); expect(back.def.babyDay).toBeUndefined(); expect(back.bv).toBe(2);
  });

  it('máy gửi bản cũ (bv lệch) không làm sống lại bé đã bị bắt; bé mới về vẫn được nhận', () => {
    const old = { ...homeNew(0), bv: 2, babies: [{ kind: 'rex', col: 0, s: 1 }, { kind: 'long', col: 2, s: .3 }] };
    const body = (o) => ({ v: 1, name: 'A', kind: 'rex', col: 0, shelf: [], bld: old.bld, lv: 'starters', ...o });
    const stale = [{ kind: 'rex', col: 0, s: 1 }, { kind: 'tri', col: 1, s: .5 }, { kind: 'long', col: 2, s: .3 }];   // máy còn thấy bé tri đã bị bắt
    expect(homeClean(body({ bv: 1, known: 3, babies: stale }), old).babies.map(b => b.kind)).toEqual(['rex', 'long']);
    expect(homeClean(body({ bv: 1, known: 3, babies: [...stale, { kind: 'ptero', col: 4, s: .35 }] }), old).babies.map(b => b.kind)).toEqual(['rex', 'long', 'ptero']);   // bé mới về sau phần đã biết
    expect(homeClean(body({ bv: 1, babies: stale }), old).babies.map(b => b.kind)).toEqual(['rex', 'long']);             // máy quá cũ (không có known): bỏ danh sách
    expect(homeClean(body({ bv: 2, known: 2, babies: [...old.babies, { kind: 'ptero', col: 4, s: .35 }] }), old).babies.map(b => b.kind)).toEqual(['rex', 'long', 'ptero']);   // bản mới nhất: như cũ
  });

  it('mua trang trí: trừ đúng giá, có rồi không mua lại, thiếu thì từ chối; người khác thấy trang trí', async () => {
    const C = 'HOME-0021';
    await put(C, body());
    const a = await (await post(C, 'deco', { id: 'lamp' })).json();
    expect(a.deco).toMatchObject({ lamp: 1, fence: 0 });
    expect(a.bank.gem).toBe(HOME.gift.gem - HOME.deco.lamp.gem);
    await buyGap(C);
    expect((await (await post(C, 'deco', { id: 'lamp' })).json()).err).toBe('owned');
    await buyGap(C);
    expect((await (await post(C, 'deco', { id: 'flag' })).json()).err).toBe('poor'); // còn 4 đá quý, cờ cần 8
    await buyGap(C);
    const roof = await (await post(C, 'deco', { id: 'roof', c: 'red' })).json();
    expect(roof.deco.roof).toBe('red');
    expect(roof.bank.fruit).toBe(HOME.gift.fruit - HOME.deco.roof.fruit);
    await buyGap(C);
    expect((await (await post(C, 'deco', { id: 'roof', c: 'pink' })).json()).err).toBe('owned');
    expect((await (await post(C, 'deco', { id: '__proto__' })).json()).err).toBeDefined();
    const pub = await (await call('/home/' + roof.id)).json();
    expect(pub.deco).toEqual({ fence: 0, lamp: 1, flag: 0, roof: 'red' });
    expect(pub.bank).toBeUndefined();
    // máy bé không tự ghi trang trí qua PUT
    await gap(C);
    const me = await (await put(C, body({ deco: { fence: 1, lamp: 1, flag: 1, roof: 'blue' } }))).json();
    expect(me.deco).toEqual({ fence: 0, lamp: 1, flag: 0, roof: 'red' });
    // GET hoặc khác Origin: không mua được
    expect((await call('/home/me/' + C + '/deco')).status).toBe(404);
    expect((await call('/home/me/' + C + '/deco', { method: 'POST', headers: { origin: 'https://evil.example' }, body: '{"id":"fence"}' })).status).toBe(403);
    expect(homeBuy(homeNew(0), 'fence').h.bank.fruit).toBe(HOME.gift.fruit - HOME.deco.fence.fruit);
  });

  it('tổ chưa lưu lần nào thì không cho ăn, không mua được', async () => {
    expect((await (await post('HOME-0022', 'deco', { id: 'lamp' })).json()).err).toBe('gone');
  });
  it('cấp Tổ do máy chủ tính từ tổng cấp công trình, chuồng chứa tăng theo cấp', async () => {
    const B = (o, m, s, g) => ({ orchard: o, mine: m, safe: s, gate: g });
    expect(homeNest(B(0, 0, 0, 0))).toMatchObject({ lv: 1, pts: 0, next: 3, max: 30, r: 26 });
    expect(homeNest(B(1, 1, 1, 0))).toMatchObject({ lv: 2, pts: 3, next: 7, max: 40 });
    expect(homeNest(B(2, 2, 2, 1))).toMatchObject({ lv: 3, pts: 7, max: 50 });
    expect(homeNest(B(3, 3, 3, 3))).toMatchObject({ lv: 4, pts: 12, next: 18, max: 60 });
    expect(homeNest(B(9, -1, 'x', 3)).pts).toBe(6); // cấp sai bị kẹp 0..3
    const body40 = bld => body({ babies: Array.from({ length: 70 }, () => ({ kind: 'tri', col: 1, s: .5 })), bld });
    const a = await (await put('HOME-0090', body40(B(0, 0, 0, 0)))).json();
    expect(a.babies).toHaveLength(30);
    expect(a.nest).toMatchObject({ lv: 1, max: 30 });
    const pub = await (await call('/home/' + a.id)).json();
    expect(pub.nest.lv).toBe(1);
    expect(homeClean({ babies: Array.from({ length: 70 }, () => ({ kind: 'tri', col: 1 })), bld: B(3, 3, 3, 3) }, { bld: B(3, 3, 3, 3), babies: [] }).babies).toHaveLength(60);
  });
  it('ba nhà mới chỉ xây được khi Tổ đủ cấp (ô vòng ngoài), nâng cấp thì bình thường; Tháp canh kéo dài khiên', () => {
    const base = Object.fromEntries(HOME.bld.map(k => [k, 0]));
    const want = { kitchen: 1, tower: 1, store: 1 };
    // Tổ cấp 1: chưa có ô nào
    expect(homeClean({ bld: want }, { bld: base, babies: [] }).bld).toMatchObject({ kitchen: 0, tower: 0, store: 0, museum: 0 });
    // 3 điểm (cấp 2): mở Nhà bếp; Tháp canh cần cấp 3, Kho đồ cần cấp 4
    const t2 = { ...base, orchard: 1, mine: 1, safe: 1 };
    expect(homeNest(t2).lv).toBe(2);
    expect(homeClean({ bld: { ...t2, ...want } }, { bld: t2, babies: [] }).bld).toMatchObject({ kitchen: 1, tower: 0, store: 0 });
    // đã xây thì nâng bình thường dù cấp Tổ không đổi
    const k1 = { ...t2, kitchen: 1 };
    expect(homeClean({ bld: { ...k1, kitchen: 3 } }, { bld: k1, babies: [] }).bld.kitchen).toBe(2);
    // cấp 4 (12 điểm): đủ ba ô
    const t4 = { ...base, orchard: 3, mine: 3, safe: 3, gate: 3 };
    expect(homeNest(t4).lv).toBe(4);
    expect(homeClean({ bld: { ...t4, ...want } }, { bld: t4, babies: [] }).bld).toMatchObject({ kitchen: 1, tower: 1, store: 1 });
    // khiên: 8 giờ, mỗi cấp Tháp canh thêm 2 giờ
    const h0 = { ...homeNew(0), yard: { fruit: 100, gem: 0 } }, now = 10 * 86400000;
    const r0 = raidHit(h0, { win: true, hid: 'a'.repeat(24), name: 'x', kind: 'rex', col: 0 }, now);
    expect(r0.h.def.shield - now).toBe(HOME.raid.shieldMs);
    const r2 = raidHit({ ...h0, bld: { ...h0.bld, tower: 2 } }, { win: true, hid: 'a'.repeat(24), name: 'x', kind: 'rex', col: 0 }, now);
    expect(r2.h.def.shield - now).toBe(HOME.raid.shieldMs + 2 * HOME.towerMs);
  });
  it('Bảo tàng huy hiệu mở ở cấp Tổ 5; huy hiệu được làm sạch, sắp xếp, bỏ trùng và có ở bản công khai', async () => {
    const base = Object.fromEntries(HOME.bld.map(k => [k, 0]));
    const t4 = { ...base, orchard: 3, mine: 3, safe: 3, gate: 3 };
    expect(homeClean({ bld: { ...t4, museum: 1 } }, { bld: t4, babies: [] }).bld.museum).toBe(0);   // cấp 4: chưa mở
    const t5 = { ...t4, kitchen: 3, tower: 3 };
    expect(homeNest(t5).lv).toBe(5);
    expect(homeClean({ bld: { ...t5, museum: 3 } }, { bld: t5, babies: [] }).bld.museum).toBe(1);
    const c = homeClean({ badges: [5, 1, 5, 'x', -3, 400, 2.9] }, { bld: base, babies: [] });
    expect(c.badges).toEqual([1, 2, 5, 99]);
    expect(homeClean({}, { bld: base, babies: [], badges: [7] }).badges).toEqual([7]);   // không gửi thì giữ bản cũ
    const me = await (await put('HOME-0091', body({ badges: [3, 1, 2] }))).json();
    expect(me.badges).toEqual([1, 2, 3]);
    expect((await (await call('/home/' + me.id)).json()).badges).toEqual([1, 2, 3]);
  });
});
