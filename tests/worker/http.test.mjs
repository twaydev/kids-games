import { describe, it, test, expect } from 'vitest';
import { env, runInDurableObject } from 'cloudflare:test';
import { req, island, O, EP } from './helpers.mjs';

const snap = (o = {}) => ({ v: 1, ep: EP, t: Date.now(), ch: 1, ...o });

describe('CORS / Origin allow-list', () => {
  const ok = ['https://kids.tway.dev', 'https://kids-games-twaydev.vercel.app', 'https://kids-games-git-my-branch-twaydev.vercel.app', 'http://localhost', 'http://localhost:5173'];
  const bad = ['https://evil.com', 'http://kids.tway.dev', 'https://kids.tway.dev.evil.com', 'https://a.b.vercel.app', 'https://my-branch-x.vercel.app', 'https://kids-games-evil.vercel.app', 'http://localhost.evil.com', 'null'];

  it.each(ok)('allows %s (echoed, PUT accepted)', async origin => {
    const r = await req('PUT', `/island/${island()}`, { body: snap(), origin });
    expect(r.status).toBe(200);
    expect(r.headers.get('access-control-allow-origin')).toBe(origin);
    expect(r.headers.get('vary')).toBe('Origin');
  });

  it.each(bad)('rejects PUT from %s and does not echo it', async origin => {
    const r = await req('PUT', `/island/${island()}`, { body: snap(), origin });
    expect(r.status).toBe(403);
    expect(r.headers.get('access-control-allow-origin')).toBe(O);
  });

  it('rejects PUT without Origin, but GET without Origin works', async () => {
    const id = island();
    expect((await req('PUT', `/island/${id}`, { body: snap(), origin: '' })).status).toBe(403);
    const g = await req('GET', `/island/${id}`, { origin: '' });
    expect(g.status).toBe(200);
    expect(await g.text()).toBe('null');
  });

  it('answers OPTIONS preflight with CORS headers', async () => {
    const r = await req('OPTIONS', '/island/anything', { origin: 'http://localhost:3000' });
    expect(r.status).toBe(200);
    expect(r.headers.get('access-control-allow-origin')).toBe('http://localhost:3000');
    expect(r.headers.get('access-control-allow-methods')).toBe('GET,PUT,POST,OPTIONS');
    expect(r.headers.get('access-control-allow-headers')).toBe('content-type');
  });
});

describe('island snapshots', () => {
  it('PUT then GET round-trips and stamps savedAt', async () => {
    const id = island(), body = snap({ ch: 3, sh: 7, items: [1, 2] });
    const p = await req('PUT', `/island/${id}`, { body });
    expect(p.status).toBe(200);
    expect(await p.text()).toBe('ok');
    const g = await req('GET', `/island/${id}`);
    expect(g.headers.get('content-type')).toBe('application/json');
    expect(g.headers.get('cache-control')).toBe('no-store');
    const got = await g.json();
    expect(got).toMatchObject(body);
    expect(typeof got.savedAt).toBe('number');
  });

  it('GET of an unknown island returns null', async () => {
    expect(await (await req('GET', `/island/${island()}`)).json()).toBeNull();
  });

  // Các ca kiểm tra tên đảo dùng IP riêng để không ăn vào giới hạn 120 lượt/phút của các test khác
  const IDS_IP = { 'cf-connecting-ip': '10.77.0.1' };
  // Ids built by dino/game.js: 'kidstway-dinoisland-v2' + ('-cN' chương N của đảo chung | '-p-' + mã đảo riêng 7 ký tự)
  it.each([
    'kidstway-dinoisland-v2', 'kidstway-dinoisland-v0', 'kidstway-dinoisland-v999',
    'kidstway-dinoisland-v2-p-ABCD23E', 'kidstway-dinoisland-v2-p-ZZZZ999', 'kidstway-dinoisland-v2-p-HJKNPQR',
    'kidstway-dinoisland-v2-c11', 'kidstway-dinoisland-v2-c20', 'kidstway-dinoisland-v2-c30', 'kidstway-dinoisland-v2-c40', 'kidstway-dinoisland-v2-c50',
  ])('accepts island id %s', async id => {
    expect((await req('GET', `/island/${id}`, { headers: IDS_IP })).status).toBe(200);
  });

  it.each([
    'random-island', 'kidstway-dinoisland', 'kidstway-dinoisland-v1000', 'kidstway-dinoisland-vx',
    'kidstway-dinoisland-v2-lan', // LAN room name (PeerJS), never stored
    'kidstway-dinoisland-v2-p-abcd23e', 'kidstway-dinoisland-v2-p-ABCD23', 'kidstway-dinoisland-v2-p-ABCD2345', // mã 6 ký tự cũ đã bỏ
    'kidstway-dinoisland-v2-p-ABCDI23', 'kidstway-dinoisland-v2-p-ABCDO23', 'kidstway-dinoisland-v2-p-ABCD012',
    'kidstway-dinoisland-v2-c1', 'kidstway-dinoisland-v2-c51', 'kidstway-dinoisland-v2-c02', 'kidstway-dinoisland-v2-c100',
    'KIDSTWAY-DINOISLAND-V2',
  ])('rejects island id %s with 404 (GET and PUT)', async id => {
    expect((await req('GET', `/island/${id}`, { headers: IDS_IP })).status).toBe(404);
    expect((await req('PUT', `/island/${id}`, { body: snap(), headers: IDS_IP })).status).toBe(404);
  });

  it('404s unknown paths and methods', async () => {
    expect((await req('GET', '/')).status).toBe(404);
    expect((await req('GET', '/island/')).status).toBe(404);
    expect((await req('GET', '/island/kidstway-dinoisland-v2/x')).status).toBe(404);
    expect((await req('POST', `/island/${island()}`, { body: snap() })).status).toBe(404);
    expect((await req('DELETE', `/island/${island()}`)).status).toBe(404);
  });

  it('rejects payloads over 64 KB with 413', async () => {
    const id = island();
    const r = await req('PUT', `/island/${id}`, { body: snap({ pad: 'a'.repeat(64_000) }) });
    expect(r.status).toBe(413);
    expect(await (await req('GET', `/island/${id}`)).json()).toBeNull();
    // just under the limit is fine
    expect((await req('PUT', `/island/${id}`, { body: snap({ pad: 'a'.repeat(63_000) }) })).status).toBe(200);
  });

  it.each([
    ['not json', '{oops', 'bad json'],
    ['wrong version', { v: 2, t: 1 }, 'bad data'],
    ['missing t', { v: 1 }, 'bad data'],
    ['t not a number', { v: 1, t: '1' }, 'bad data'],
    ['array', [1, 2], 'bad data'],
    ['null', 'null', 'bad data'],
  ])('rejects invalid payload (%s) with 400', async (_, body, msg) => {
    const r = await req('PUT', `/island/${island()}`, { body });
    expect(r.status).toBe(400);
    expect(await r.text()).toBe(msg);
  });
});

describe('player profiles', () => {
  it('PUT then GET round-trips; code is case-insensitive', async () => {
    const body = { v: 1, ep: EP, t: 1, name: 'Bin', stars: 5 };
    expect((await req('PUT', '/player/ab12-cd34', { body })).status).toBe(200);
    expect(await (await req('GET', '/player/AB12-CD34')).json()).toMatchObject(body);
  });

  it('players and islands are separate stores', async () => {
    expect(await (await req('GET', '/player/ZZZZ-0000')).json()).toBeNull();
  });

  it.each(['hello', 'ABCD1234', 'ABCD-12345', 'ABC-1234', 'AB_D-1234', 'ABCD--1234'])('rejects code %s with 404', async code => {
    expect((await req('GET', `/player/${code}`)).status).toBe(404);
    expect((await req('PUT', `/player/${code}`, { body: { v: 1, t: 1 } })).status).toBe(404);
  });

  it('rejects profiles over 8 KB with 413', async () => {
    const r = await req('PUT', '/player/BIGG-0001', { body: { v: 1, ep: EP, t: 1, x: 'a'.repeat(8_000) } });
    expect(r.status).toBe(413);
  });

  it('rate-limits writes to 1 per 10 s (no chapter exemption for players)', async () => {
    const p = '/player/RATE-0001';
    expect((await req('PUT', p, { body: { v: 1, ep: EP, t: 1, ch: 1 } })).status).toBe(200);
    const r = await req('PUT', p, { body: { v: 1, ep: EP, t: 2, ch: 2 } });
    expect(r.status).toBe(429);
    expect(await r.text()).toBe('slow down');
  });
});

describe('player profiles: two devices, one code', () => {
  const gap = code => runInDurableObject(env.STORE.get(env.STORE.idFromName('player:' + code)), o => { o.last = 0; });
  const get = async code => (await req('GET', '/player/' + code)).json();
  const put = async (code, body) => { await gap(code); return req('PUT', '/player/' + code, { body: { v: 1, ep: EP, code, ...body } }); };

  it('máy gửi bản cũ hơn không xoá sao, huy hiệu, đồ và số câu của máy mới', async () => {
    const c = 'TWO0-0001';
    expect((await put(c, { t: 2000, name: 'Bin', stars: 120, bd: [1, 2, 3], items: ['hat', 'crown'],
      st: { n: 50, ok: 40, d: { '2026-12-19': [30, 25], '2026-12-20': [20, 15] } }, sk: { n: 5, last: '2026-12-20', best: 5 } })).status).toBe(200);
    // máy kia mở lại sau nhiều ngày, gửi bù bản cũ
    expect((await put(c, { t: 1000, name: 'Bin cũ', stars: 40, bd: [1, 4], items: ['boots'],
      st: { n: 10, ok: 8, d: { '2026-12-18': [10, 8] } }, sk: { n: 2, last: '2026-12-18', best: 2 } })).status).toBe(200);
    const d = await get(c);
    expect(d).toMatchObject({ t: 2000, name: 'Bin', stars: 120, bd: [1, 2, 3, 4], sk: { n: 5, last: '2026-12-20' } });
    expect(d.items.sort()).toEqual(['boots', 'crown', 'hat']);
    expect(d.st).toMatchObject({ n: 50, ok: 40, d: { '2026-12-18': [10, 8], '2026-12-19': [30, 25], '2026-12-20': [20, 15] } });
  });

  it('bản mới hơn thắng ở phần lên xuống được: tiêu sao, đổi tên', async () => {
    const c = 'TWO0-0002';
    await put(c, { t: 1000, name: 'A', stars: 100, bd: [1] });
    await put(c, { t: 2000, name: 'B', stars: 70, bd: [1] });   // xây vườn hết 30 sao
    expect(await get(c)).toMatchObject({ t: 2000, name: 'B', stars: 70 });
  });

  it('cùng ngày: số câu đúng mỗi ngày lấy số lớn hơn, bảng xếp hạng không tụt', async () => {
    const c = 'TWO0-0003';
    await put(c, { t: 1000, st: { n: 30, ok: 30, d: { '2026-12-20': [30, 30] } } });
    await put(c, { t: 2000, st: { n: 5, ok: 5, d: { '2026-12-20': [5, 5] } } });
    expect((await get(c)).st.d['2026-12-20']).toEqual([30, 30]);
  });

  it('sau lần dọn túi đồ, đồ cũ không quay lại qua bước gộp', async () => {
    const c = 'TWO0-0004';
    await put(c, { t: 2000, items: ['boots'], ir: 'r1' });     // máy đã biết lần dọn r1, kiếm được đôi ủng
    await put(c, { t: 1000, items: ['hat'] });                  // máy chưa biết lần dọn gửi đồ cũ
    expect(await get(c)).toMatchObject({ items: ['boots'], ir: 'r1' });
  });
});

describe('island write rate limit', () => {
  it('second write within 10 s of the same chapter gets 429; stored data unchanged', async () => {
    const id = island();
    expect((await req('PUT', `/island/${id}`, { body: snap({ sh: 1 }) })).status).toBe(200);
    expect((await req('PUT', `/island/${id}`, { body: snap({ sh: 2 }) })).status).toBe(429);
    expect((await (await req('GET', `/island/${id}`)).json()).sh).toBe(1);
  });

  it('a chapter change is always written', async () => {
    const id = island();
    expect((await req('PUT', `/island/${id}`, { body: snap({ ch: 1 }) })).status).toBe(200);
    expect((await req('PUT', `/island/${id}`, { body: snap({ ch: 2 }) })).status).toBe(200);
    expect((await (await req('GET', `/island/${id}`)).json()).ch).toBe(2);
  });

  it('identical content within 10 s is 429 (rate check runs before the "same" check)', async () => {
    const id = island();
    expect((await req('PUT', `/island/${id}`, { body: snap({ sh: 1 }) })).status).toBe(200);
    expect((await req('PUT', `/island/${id}`, { body: snap({ sh: 1 }) })).status).toBe(429);
  });

  it('after the gap: identical content (ignoring t) answers "same" without rewriting; new content is written', async () => {
    const id = island();
    await req('PUT', `/island/${id}`, { body: snap({ sh: 1, t: 1 }) });
    const first = await (await req('GET', `/island/${id}`)).json();
    const expire = () => runInDurableObject(env.STORE.get(env.STORE.idFromName(id)), o => { o.last = 0; });
    await expire();
    const r = await req('PUT', `/island/${id}`, { body: snap({ sh: 1, t: 2 }) });
    expect(await r.text()).toBe('same');
    expect(await (await req('GET', `/island/${id}`)).json()).toEqual(first);
    await expire();
    expect(await (await req('PUT', `/island/${id}`, { body: snap({ sh: 2 }) })).text()).toBe('ok');
  });

  // KNOWN BUG: the chapter-change exemption compares with the last stored chapter only, so alternating
  // ch 1,2,1,2,... counts every write as a "chapter change" and is never rate-limited.
  // test.fails keeps the suite green; when the worker is fixed this starts "failing" -> drop .fails.
  test.fails('alternating chapters should still be rate-limited (bypass bug)', async () => {
    const id = island();
    const codes = [];
    for (let i = 0; i < 8; i++) codes.push((await req('PUT', `/island/${id}`, { body: snap({ ch: 1 + (i % 2), sh: i }) })).status);
    expect(codes).toContain(429);
  });

  it('documents current behaviour: alternating chapters are all accepted', async () => {
    const id = island();
    for (let i = 0; i < 8; i++) expect((await req('PUT', `/island/${id}`, { body: snap({ ch: 1 + (i % 2), sh: i }) })).status).toBe(200);
  });
});

describe('board', () => {
  it('keeps the chosen dino kind and colour from PUT /player on the leaderboard', async () => {
    const today = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
    const body = { v: 1, ep: EP, t: Date.now(), code: 'CL0R-4321', name: 'Màu Test', lv: 'movers', kind: 'tri', col: 4, st: { d: { [today]: [5, 3] }, ms: 0 } };
    expect((await req('PUT', '/player/CL0R-4321', { body })).status).toBe(200);
    let row;
    for (let i = 0; i < 40 && !row; i++) {
      await new Promise(r => setTimeout(r, 50));
      const b = await (await req('GET', '/board?me=' + 'f'.repeat(24))).json();
      row = (b.stars || []).find(x => x.a === 'Màu Test');
    }
    expect(row).toMatchObject({ k: 'tri', c: 4, lv: 'movers', v: 30 });
  });
});

describe('reset toàn bộ dữ liệu (mốc DATA_EPOCH)', () => {
  it('dữ liệu không mang mốc mới (máy chưa cập nhật game) bị từ chối 409, không ghi đè', async () => {
    const id = island();
    expect((await req('PUT', `/island/${id}`, { body: { v: 1, t: 1, ch: 1 } })).status).toBe(409);
    expect((await req('PUT', `/island/${id}`, { body: { v: 1, ep: 'cu', t: 1, ch: 1 } })).status).toBe(409);
    expect(await (await req('GET', `/island/${id}`)).json()).toBeNull();
    expect((await req('PUT', '/player/EPOC-0001', { body: { v: 1, t: 1, name: 'Cũ' } })).status).toBe(409);
    expect(await (await req('GET', '/player/EPOC-0001')).json()).toBeNull();
  });

  it('dữ liệu đã lưu từ trước lần reset coi như không có và bị xoá khi đọc tới', async () => {
    const id = island();
    await runInDurableObject(env.STORE.get(env.STORE.idFromName(id)), async o => { await o.ctx.storage.put('snap', JSON.stringify({ v: 1, t: 1, ch: 3 })); o.cache = undefined; });
    expect(await (await req('GET', `/island/${id}`)).json()).toBeNull();
    expect(await runInDurableObject(env.STORE.get(env.STORE.idFromName(id)), o => o.ctx.storage.get('snap'))).toBeUndefined();
  });

  it('bảng xếp hạng bỏ và xoá bản ghi trước lần reset', async () => {
    const st = env.TTS.get(env.TTS.idFromName('tts-v1'));
    await runInDurableObject(st, async o => { await o.ctx.storage.put('b:' + 'a'.repeat(24), { a: 'Bé Cũ', k: 'rex', c: 0, lv: 'starters', wk: '2000-01-01', ws: 0, sk: 9, ms: 50, t: Date.now() }); o.board = null; });
    const b = await (await req('GET', '/board')).json();
    expect(JSON.stringify(b)).not.toContain('Bé Cũ');
    expect(await runInDurableObject(st, o => o.ctx.storage.get('b:' + 'a'.repeat(24)))).toBeUndefined();
  });
});

describe('đảo chung theo chương', () => {
  it('nhận tên đảo của từng chương (-c2..-c50), từ chối chương ngoài 1-50', async () => {
    expect((await req('PUT', '/island/kidstway-dinoisland-v2-c3', { body: snap({ ch: 3 }) })).status).toBe(200);
    expect((await req('PUT', '/island/kidstway-dinoisland-v2-c10', { body: snap({ ch: 10 }) })).status).toBe(200);
    const ip = { 'cf-connecting-ip': '10.77.0.2' };
    expect((await req('PUT', '/island/kidstway-dinoisland-v2-c11', { body: snap({ ch: 11 }), headers: ip })).status).toBe(200);
    expect((await req('PUT', '/island/kidstway-dinoisland-v2-c51', { body: snap({ ch: 51 }), headers: ip })).status).toBe(404);
    expect((await req('PUT', '/island/kidstway-dinoisland-v2-c1', { body: snap() })).status).toBe(404);
  });
  it('/rooms trả số bạn đang ở đảo chung của cả 10 chương', async () => {
    const r = await req('GET', '/rooms');
    expect(r.status).toBe(200);
    const d = await r.json();
    expect(Object.keys(d).sort((a, b) => a - b)).toEqual(['1', '2', '3', '4', '5', '6', '7', '8', '9', '10']);
    expect(Object.values(d).every(n => Number.isInteger(n) && n >= 0)).toBe(true);
  });
  it('/rooms?n= đếm đúng số chương game có, tối đa 50', async () => {
    expect(Object.keys(await (await req('GET', '/rooms?n=12')).json())).toHaveLength(12);
    expect(Object.keys(await (await req('GET', '/rooms?n=500')).json())).toHaveLength(50);
  });
});
