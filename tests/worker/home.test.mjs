// Tổ riêng của từng bé: /home/me/:code (chủ tổ), /home/me/:code/collect, /home/:hid (công khai)
import { describe, it, expect } from 'vitest';
import { env, runInDurableObject } from 'cloudflare:test';
import worker, { HOME, homeTick, homeCollect, homeClean, homeNew, homeId } from '../../cloud/worker.js';
import { BASE, O, EP } from './helpers.mjs';

let ipN = 1;
const call = (url, init = {}) => worker.fetch(new Request(BASE + url, { ...init, headers: { origin: O, 'cf-connecting-ip': '10.8.0.' + (ipN++ % 250), ...(init.headers || {}) } }), env, { waitUntil() {} });
const put = (code, body, headers = {}) => call('/home/me/' + code, { method: 'PUT', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) });
const body = (o = {}) => ({ v: 1, ep: EP, name: 'Bé An', kind: 'rex', col: 3, babies: [{ kind: 'tri', col: 2, s: .5 }], shelf: ['hat', 'crown'], bld: { orchard: 0, mine: 0, safe: 0, gate: 0 }, ...o });
// Mở khoá nhịp ghi 10 giây và lùi mốc thời gian của tổ (giả như đã trôi qua `h` giờ)
const obj = async code => env.HOME.get(env.HOME.idFromName('home:' + await homeId(code)));
const gap = async code => runInDurableObject(await obj(code), o => { o.last = 0; });
const ago = async (code, h) => runInDurableObject(await obj(code), async o => { const x = await o.load(); x.t -= h * 3600000; await o.save(x); });

describe('tổ riêng: lưu và xem', () => {
  it('tổ chưa có: chủ thấy bản mặc định, người khác thấy null, không tạo dữ liệu', async () => {
    const me = await (await call('/home/me/HOME-0001')).json();
    expect(me).toMatchObject({ v: 1, ep: EP, name: '', babies: [], bld: { orchard: 0, mine: 0, safe: 0, gate: 0 }, yard: { fruit: 0, gem: 0 }, bank: { fruit: 0, gem: 0 } });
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
    expect(me.bank).toEqual({ fruit: 0, gem: 0 });
    expect(me.name).toBe('bBé/b Bo');
    expect(me.kind).toBe('rexx');
    expect(me.col).toBe(99);
    expect(me.babies).toHaveLength(HOME.maxBabies);
    expect(me.babies[0].s).toBe(1.2);
    expect(me.shelf).toEqual(['hat', 'boots']);
  });

  it('công trình mỗi lần chỉ lên 1 cấp, không giảm', async () => {
    let me = await (await put('HOME-0004', body({ bld: { orchard: 3, mine: 2, safe: 1, gate: 0 } }))).json();
    expect(me.bld).toEqual({ orchard: 1, mine: 1, safe: 1, gate: 0 });
    await gap('HOME-0004');
    me = await (await put('HOME-0004', body({ bld: { orchard: 3, mine: 0, safe: 2, gate: 9 } }))).json();
    expect(me.bld).toEqual({ orchard: 2, mine: 1, safe: 2, gate: 1 });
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
    h.bld = { orchard: 3, mine: 3, safe: 0, gate: 0 };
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
