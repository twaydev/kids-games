// Đột kích Tổ riêng: /raid/(find|start|answer|end)/:code. Máy chủ ra đề (lính gác hỏi 3 câu), chấm, chia của,
// giữ khiên, giới hạn lượt, nhật ký và Đòi lại.
import { describe, it, expect } from 'vitest';
import { env, runInDurableObject } from 'cloudflare:test';
import worker, { HOME, homeId, raidQs, raidHit, raidGain, homeNew, vnDay } from '../../cloud/worker.js';
import { BASE, O, EP, connect } from './helpers.mjs';

let ipN = 1;
const waits = [];
const call = (url, init = {}) => worker.fetch(new Request(BASE + url, { ...init, headers: { origin: O, 'cf-connecting-ip': '10.9.0.' + (ipN++ % 250), ...(init.headers || {}) } }), env, { waitUntil(p) { waits.push(p); } });
const settle = () => Promise.all(waits.splice(0));
const obj = async code => env.HOME.get(env.HOME.idFromName('home:' + await homeId(code)));
const gap = async code => runInDurableObject(await obj(code), o => { o.last = 0; });
const ago = async (code, h) => runInDurableObject(await obj(code), async o => { const x = await o.load(); x.t -= h * 3600000; await o.save(x); });
const ansOf = async code => runInDurableObject(await obj(code), async o => (await o.load()).raid.t.ans);
const mk = async (code, name, lv = 'starters') => {
  await gap(code);
  const r = await call('/home/me/' + code, { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ v: 1, ep: EP, name, kind: 'rex', col: 1, lv, babies: [], shelf: [], bld: { orchard: 0, mine: 0, safe: 0, gate: 0 } }) });
  await settle(); return r.json();
};
const raid = (code, op, b) => call('/raid/' + op + '/' + code, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b || {}) }).then(r => r.json());
// trả lời cả 3 câu: `right` câu đầu đúng, còn lại sai
async function play(code, target, right, rev) {
  const s = await raid(code, 'start', { target, rev });
  if (s.err) return s;
  expect(s.qs).toHaveLength(3);
  expect(JSON.stringify(s)).not.toMatch(/"ans"/);       // vé không lộ đáp án
  const ans = await ansOf(code);
  for (let n = 0; n < 3; n++) {
    const q = s.qs[n], k = n < right ? ans[n] : q.opts.find(o => o !== ans[n]);
    const a = await raid(code, 'answer', { id: s.id, n, k });
    expect(a.ans).toBe(ans[n]);
    expect(a.ok).toBe(n < right);
  }
  return raid(code, 'end', { id: s.id });
}

describe('đột kích tổ bạn', () => {
  it('cướp bé thật: thắng thì một bé chuyển hẳn sang tổ kẻ cướp, chủ tổ mất bé và thấy trong nhật ký, không có Đòi lại bé', async () => {
    const A = 'RAID-011A', B = 'RAID-011B';
    const put = async (code, name, babies) => { await gap(code); const r = await call('/home/me/' + code, { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ v: 1, ep: EP, name, kind: 'rex', col: 1, lv: 'starters', babies, shelf: [], bld: { orchard: 0, mine: 0, safe: 0, gate: 0 } }) }); await settle(); return r.json(); };
    const a = await put(A, 'An', [{ kind: 'rex', col: 0, s: .5 }]);
    const b = await put(B, 'Bi', [{ kind: 'tri', col: 1, s: .5 }, { kind: 'long', col: 2, s: .8 }, { kind: 'ptero', col: 3, s: .4 }]);
    const e = await play(A, b.id, 3);
    expect(e.win).toBe(true);
    expect(e.baby).toMatchObject({ kind: expect.any(String), col: expect.any(Number), s: expect.any(Number) });
    expect(e.me.babies.map(x => x.kind)).toEqual(['rex', e.baby.kind]);          // bé bắt được nằm cuối chuồng kẻ cướp
    expect(e.me.bv).toBe(1);
    const bm = await (await call('/home/me/' + B)).json();
    expect(bm.babies.length).toBe(2); expect(bm.babies.map(x => x.kind)).not.toContain(e.baby.kind); expect(bm.bv).toBe(1);
    expect(bm.raid.log[0].baby).toEqual({ kind: e.baby.kind, col: e.baby.col });
    // máy của Bi còn thấy ba bé (chưa kịp tải lại) gửi lên: bé đã bị bắt không sống lại
    await gap(B);
    const stale = await (await call('/home/me/' + B, { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ v: 1, ep: EP, name: 'Bi', kind: 'rex', col: 1, lv: 'starters', babies: [{ kind: 'tri', col: 1, s: .5 }, { kind: 'long', col: 2, s: .8 }, { kind: 'ptero', col: 3, s: .4 }], bv: 0, known: 3, shelf: [], bld: bm.bld }) })).json();
    await settle();
    expect(stale.babies.length).toBe(2);
  });

  it('ghép cặp, lính gác hỏi 3 câu, đúng 2/3 thì lấy 30% kho ngoài, tổ bị cướp có khiên và nhật ký', async () => {
    const A = 'RAID-000A', B = 'RAID-000B';
    const a = await mk(A, 'An'), b = await mk(B, 'Bi');
    await ago(B, 100);                                    // kho ngoài của Bi đầy: 30 quả
    const f = await raid(A, 'find');
    expect(f.list.map(x => x.hid)).toContain(b.id);
    expect(f.list.map(x => x.hid)).not.toContain(a.id);   // không gợi ý tổ của mình
    expect(f.raid.left).toBe(3);
    expect(JSON.stringify(f)).not.toContain(B);           // không lộ mã bé
    const e = await play(A, b.id, 2);
    expect(e).toMatchObject({ win: true, ok: 2, got: { fruit: 9, gem: 0 } });
    expect(e.me.bank.fruit).toBe(HOME.gift.fruit + 9);
    expect(e.me.raid.left).toBe(2);
    const bm = await (await call('/home/me/' + B)).json();
    expect(bm.yard.fruit).toBe(21);
    expect(bm.raid.shield).toBeGreaterThan(7 * 3600000);
    expect(bm.raid.log[0]).toMatchObject({ hid: a.id, name: 'An', got: { fruit: 9, gem: 0 }, back: 1 });
    const pub = await (await call('/home/' + b.id)).json();
    expect(pub.shield).toBeGreaterThan(0);
    // có khiên: không ai vào được, cũng không còn trong gợi ý
    const C = 'RAID-000C'; await mk(C, 'Ca');
    expect(await raid(C, 'start', { target: b.id })).toEqual({ err: 'shield' });
    expect((await raid(C, 'find')).list.map(x => x.hid)).not.toContain(b.id);
  });

  it('sai 2/3 thì không mất gì, chủ tổ được +1 đá quý; mỗi câu chỉ trả lời một lần; không cướp lại cùng tổ trong 24 giờ', async () => {
    const A = 'RAID-001A', B = 'RAID-001B';
    await mk(A, 'An'); const b = await mk(B, 'Bi');
    await ago(B, 100);
    const s = await raid(A, 'start', { target: b.id });
    const ans = await ansOf(A);
    await raid(A, 'answer', { id: s.id, n: 0, k: ans[0] });
    expect(await raid(A, 'answer', { id: s.id, n: 0, k: ans[0] })).toEqual({ err: 'done' });
    for (const n of [1, 2]) await raid(A, 'answer', { id: s.id, n, k: 'xxx' });
    const e = await raid(A, 'end', { id: s.id });
    expect(e).toMatchObject({ win: false, ok: 1, got: { fruit: 0, gem: 0 } });
    const bm = await (await call('/home/me/' + B)).json();
    expect(bm.yard.fruit).toBe(30);
    expect(bm.bank.gem).toBe(HOME.gift.gem + 1);
    expect(bm.raid.shield).toBe(0);
    expect(bm.raid.log[0]).toMatchObject({ name: 'An', got: null, back: 0 });
    expect(await raid(A, 'start', { target: b.id })).toEqual({ err: 'again' });
    expect(await raid(A, 'end', { id: s.id })).toEqual({ err: 'ticket' });   // vé đã dùng
  });

  it('mỗi bé đi cướp 3 lần/ngày; một tổ bị cướp tối đa 2 lần/ngày', async () => {
    const A = 'RAID-002A', T = ['RAID-002B', 'RAID-002C', 'RAID-002D', 'RAID-002E'];
    await mk(A, 'An'); const ts = []; for (const c of T) ts.push(await mk(c, c.slice(-1)));
    for (let i = 0; i < 3; i++) expect((await play(A, ts[i].id, 0)).win).toBe(false);
    expect(await raid(A, 'start', { target: ts[3].id })).toEqual({ err: 'tired' });
    // tổ E bị 2 bé khác đột kích (thua) thì đủ lượt trong ngày
    for (const c of ['RAID-002F', 'RAID-002G']) { await mk(c, 'X'); expect((await play(c, ts[3].id, 0)).win).toBe(false); }
    await mk('RAID-002H', 'Y');
    expect(await raid('RAID-002H', 'start', { target: ts[3].id })).toEqual({ err: 'full' });
  });

  it('Đòi lại: bé bị cướp đột kích lại một lần, bỏ qua khiên và lượt trong ngày', async () => {
    const A = 'RAID-003A', B = 'RAID-003B';
    const a = await mk(A, 'An'), b = await mk(B, 'Bi');
    await ago(B, 100); await ago(A, 100);
    expect((await play(A, b.id, 3)).win).toBe(true);
    // An vừa cướp xong thì Bi cướp lại; An không có khiên nhưng Bi dùng Đòi lại (không tính lượt)
    const e = await play(B, a.id, 2, true);
    expect(e.win).toBe(true);
    expect(e.got.fruit).toBe(9);
    expect(e.me.raid.left).toBe(3);
    expect(e.me.raid.log[0]).toMatchObject({ hid: a.id, back: 0, used: 1 });
    expect(await raid(B, 'start', { target: a.id, rev: true })).toEqual({ err: 'norev' }); // chỉ một lần
  });

  it('chặn: chưa có tổ, tự cướp mình, sai Origin, GET', async () => {
    expect(await raid('RAID-004A', 'find')).toEqual({ err: 'nohome' });
    const a = await mk('RAID-004A', 'An');
    expect(await raid('RAID-004A', 'start', { target: a.id })).toEqual({ err: 'bad' });
    expect((await call('/raid/find/RAID-004A', { method: 'POST', headers: { origin: 'https://evil.example' } })).status).toBe(403);
    expect((await call('/raid/find/RAID-004A')).status).toBe(404);
    expect((await call('/raid/steal/RAID-004A', { method: 'POST' })).status).toBe(404);
  });

  it('hàm thuần: đề có đáp án trong phương án, không trùng; của cướp vượt két thì nằm ở kho ngoài; khiên chặn cả khi đang chơi dở', () => {
    for (const lv of HOME.lv) {
      const { qs, ans } = raidQs(lv);
      qs.forEach((q, i) => { expect(q.opts).toContain(ans[i]); expect(new Set(q.opts).size).toBe(4); });
    }
    const h = { ...homeNew(0), yard: { fruit: 30, gem: 9 } };
    const r = raidHit({ ...h, def: { shield: 1e15 } }, { win: true, hid: 'x', name: 'A' }, 1000);
    expect(r.win).toBe(false);
    expect(raidHit(h, { win: true, hid: 'x', name: 'A' }, 1000).got).toEqual({ fruit: 9, gem: 2 });
    const g = raidGain({ ...homeNew(0), bank: { fruit: 35, gem: 0 } }, { fruit: 9, gem: 2 });
    expect(g.bank.fruit).toBe(40); expect(g.yard.fruit).toBe(4); expect(g.bank.gem).toBe(2);
    expect(vnDay(Date.UTC(2026, 11, 18, 17, 30))).toBe('2026-12-19');   // 0 giờ 30 ở Việt Nam đã sang ngày mới
  });
});

describe('thăm tổ bạn: tặng quà, phòng Relay của tổ, chủ đang ở nhà', () => {
  it('tặng 3 quả từ két mình sang két bạn, 1 lần/ngày mỗi tổ, 3 lần/ngày; nhật ký ghi quà', async () => {
    const A = 'GIFT-000A', B = 'GIFT-000B';
    await mk(A, 'An'); const b = await mk(B, 'Bi');
    const g = await raid(A, 'gift', { target: b.id });
    expect(g.gift).toEqual({ fruit: 3 });
    expect(g.me.bank.fruit).toBe(HOME.gift.fruit - 3);
    const bm = await (await call('/home/me/' + B)).json();
    expect(bm.bank.fruit).toBe(HOME.gift.fruit + 3);
    expect(bm.raid.log[0]).toMatchObject({ name: 'An', gift: { fruit: 3 }, back: 0 });
    expect(bm.raid.log[0].got).toBeUndefined();
    expect(await raid(A, 'gift', { target: b.id })).toEqual({ err: 'gave' });
    for (const c of ['GIFT-001C', 'GIFT-001D']) { const t = await mk(c, 'Bạn ' + c.slice(-1)); expect((await raid(A, 'gift', { target: t.id })).gift).toBeTruthy(); }
    const e = await mk('GIFT-001E', 'Em');
    expect(await raid(A, 'gift', { target: e.id })).toEqual({ err: 'gifts' });
    // ngày mới: tặng lại được
    await runInDurableObject(await obj(A), async o => { const x = await o.load(); x.gift.day = '2000-01-01'; await o.save(x); });
    expect((await raid(A, 'gift', { target: b.id })).gift).toBeTruthy();
  });

  it('hết quả trong két, tổ không có, tự tặng mình: không trừ gì', async () => {
    const A = 'GIFT-002A', a = await mk(A, 'An'), B = 'GIFT-002B', b = await mk(B, 'Bi');
    expect(await raid(A, 'gift', { target: a.id })).toEqual({ err: 'bad' });
    expect(await raid(A, 'gift', { target: 'f'.repeat(24) })).toEqual({ err: 'gone' });
    const me = await (await call('/home/me/' + A)).json();
    expect(me.bank.fruit).toBe(HOME.gift.fruit);             // tổ bạn không có: trả lại quả
    await runInDurableObject(await obj(A), async o => { const x = await o.load(); x.bank.fruit = 2; await o.save(x); });
    expect(await raid(A, 'gift', { target: b.id })).toEqual({ err: 'poor' });
    expect(await raid('GIFT-002Z', 'gift', { target: b.id })).toEqual({ err: 'nohome' });
  });

  it('phòng Relay kidstway-home-<mã tổ> mở được; gợi ý đột kích báo chủ tổ đang ở nhà', async () => {
    const A = 'GIFT-003A', B = 'GIFT-003B';
    await mk(A, 'An'); const b = await mk(B, 'Bi');
    expect((await connect('kidstway-home-' + 'z'.repeat(24), 'own')).res.status).toBe(404);
    const f0 = await raid(A, 'find');
    expect(f0.list.find(x => x.hid === b.id)).toMatchObject({ home: 0 });
    const own = await connect('kidstway-home-' + b.id, 'own');
    expect(await own.next()).toEqual({ op: 'open', id: 'own' });
    const f1 = await raid(A, 'find');
    expect(f1.list[0]).toMatchObject({ hid: b.id, home: 1 });   // chủ đang ở nhà lên đầu
    const v = await connect('kidstway-home-' + b.id, 'v1'); await v.next();
    v.send({ op: 'conn', to: 'own', cid: 'c', n: 'An' });
    expect(await own.next()).toMatchObject({ op: 'conn', from: 'v1', n: 'An' });
    own.close(); v.close();
  });
});
