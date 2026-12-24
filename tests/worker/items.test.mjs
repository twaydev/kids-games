// Dọn túi đồ các bé trên đảo chung (đồ bị lẫn giữa các bé trước bản sửa 11/12/2026): /board/items-reset
import { describe, it, expect } from 'vitest';
import { env, runInDurableObject } from 'cloudflare:test';
import worker from '../../cloud/worker.js';
import { BASE, O, EP } from './helpers.mjs';

let ipN = 1;
const call = (url, init = {}, over = {}) => worker.fetch(new Request(BASE + url, { ...init, headers: { origin: O, 'cf-connecting-ip': '10.9.0.' + (ipN++ % 250), ...(init.headers || {}) } }), { ...env, ...over }, { waitUntil() {} });
const put = (url, body) => call(url, { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
const get = async url => (await call(url)).json();
const ISL = 'kidstway-dinoisland-v2';
const gap = name => runInDurableObject(env.STORE.get(env.STORE.idFromName(name)), o => { o.last = 0; });
const reset = (ir, key = 'secret-key') => call('/board/items-reset?ir=' + ir, { method: 'POST', headers: { 'x-log-key': key } }, { LOG_KEY: 'secret-key' });
const prof = (code, items, ir) => ({ v: 1, ep: EP, t: Date.now(), code, name: 'Bé ' + code, kind: 'rex', col: 0, stars: 5, items, ...(ir ? { ir } : {}) });

describe('items-reset', () => {
  it('làm trống túi đồ một lần theo dấu; máy cũ gửi đồ cũ lên thì bị bỏ; đồ kiếm sau dọn được giữ', async () => {
    await put('/player/AAAA-1111', prof('AAAA-1111', ['hat', 'crown']));
    await put('/island/' + ISL, { v: 1, ep: EP, t: Date.now(), ch: 1, players: [{ code: 'AAAA-1111', name: 'Bé A', items: ['hat', 'crown'] }] });

    expect((await reset('items-test', 'sai-khoa')).status).toBe(403);
    const r = await (await reset('items-test')).json();
    expect(r).toMatchObject({ players: 1, reset: 1, island: 'reset' });
    expect(await get('/player/AAAA-1111')).toMatchObject({ items: [], ir: 'items-test', stars: 5 });
    expect((await get('/island/' + ISL)).players[0]).toMatchObject({ items: [], ir: 'items-test' });

    // Chạy lại cùng dấu (mỗi lần triển khai): không xoá thêm
    await gap('player:AAAA-1111');
    await put('/player/AAAA-1111', prof('AAAA-1111', ['boots'], 'items-test'));
    expect(await (await reset('items-test')).json()).toMatchObject({ reset: 0, same: 1, island: 'same' });
    expect((await get('/player/AAAA-1111')).items).toEqual(['boots']);

    // Máy chưa cập nhật (không có dấu) gửi đồ cũ: bỏ phần đồ cũ, giữ dấu; đồ bé kiếm sau lần dọn (đôi ủng) vẫn còn
    await gap('player:AAAA-1111');
    await put('/player/AAAA-1111', prof('AAAA-1111', ['hat', 'crown']));
    expect(await get('/player/AAAA-1111')).toMatchObject({ items: ['boots'], ir: 'items-test' });

    // Ảnh chụp đảo: bé đã dọn mà máy chủ đảo chưa biết dấu thì bỏ đồ; bé mới vào đảo giữ đồ
    await gap(ISL);
    await put('/island/' + ISL, { v: 1, ep: EP, t: Date.now(), ch: 1, players: [{ code: 'AAAA-1111', items: ['hat'] }, { code: 'BBBB-2222', items: ['scarf'] }] });
    const pl = (await get('/island/' + ISL)).players;
    expect(pl[0]).toMatchObject({ code: 'AAAA-1111', items: [] });
    expect(pl[1]).toMatchObject({ code: 'BBBB-2222', items: ['scarf'] });
  });

  it('bé không có trên đảo chung thì không bị đụng tới', async () => {
    await put('/player/CCCC-3333', prof('CCCC-3333', ['bag']));
    await reset('items-test2');
    expect((await get('/player/CCCC-3333')).items).toEqual(['bag']);
  });
});
