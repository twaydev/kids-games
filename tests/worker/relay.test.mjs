import { describe, it, expect } from 'vitest';
import { SELF } from 'cloudflare:test';
import { connect, island, BASE } from './helpers.mjs';

describe('relay WebSocket /ws/:island', () => {
  it('requires an upgrade, an allowed Origin, a valid island and a valid peer id', async () => {
    const room = island();
    expect((await SELF.fetch(`${BASE}/ws/${room}?id=a`, { headers: { origin: 'https://kids.tway.dev' } })).status).toBe(426);
    expect((await connect(room, 'a', 'https://evil.com')).res.status).toBe(403);
    expect((await connect(room, 'a', '')).res.status).toBe(403);
    expect((await connect('random-room', 'a')).res.status).toBe(404);
    expect((await connect(`${room}-lan`, 'a')).res.status).toBe(404);
    expect((await connect(room, '')).res.status).toBe(400);
    expect((await connect(room, 'bad.id')).res.status).toBe(400);
    expect((await connect(room, 'x'.repeat(81))).res.status).toBe(400);
  });

  it('accepts private island rooms', async () => {
    const c = await connect('kidstway-dinoisland-v2-p-ABCD23', 'host1');
    expect(await c.next()).toEqual({ op: 'open', id: 'host1' });
    c.close();
  });

  it('sends open, then "taken" + close 4001 for a duplicate live id', async () => {
    const room = island();
    const a = await connect(room, room); // host claims the id = island name
    expect(a.res.status).toBe(101);
    expect(await a.next()).toEqual({ op: 'open', id: room });
    const b = await connect(room, room);
    expect(await b.next()).toEqual({ op: 'taken' });
    await new Promise(r => setTimeout(r, 50));
    expect(b.closed()?.code).toBe(4001);
    a.close();
  });

  it('conn/ack, data both ways, x close; "from" is stamped and "to" removed', async () => {
    const room = island();
    const host = await connect(room, 'host'), guest = await connect(room, 'guest');
    await host.next(); await guest.next();

    guest.send({ op: 'conn', to: 'host', cid: 'c1', meta: { name: 'Bin' } });
    expect(await host.next()).toEqual({ op: 'conn', cid: 'c1', meta: { name: 'Bin' }, from: 'guest' });
    host.send({ op: 'ack', to: 'guest', cid: 'c1' });
    expect(await guest.next()).toEqual({ op: 'ack', cid: 'c1', from: 'host' });

    guest.send({ op: 'd', to: 'host', cid: 'c1', m: { x: 1, y: 2 } });
    expect(await host.next()).toEqual({ op: 'd', cid: 'c1', m: { x: 1, y: 2 }, from: 'guest' });
    host.send({ op: 'd', to: 'guest', cid: 'c1', m: [1, 'two'] });
    expect(await guest.next()).toEqual({ op: 'd', cid: 'c1', m: [1, 'two'], from: 'host' });

    // a spoofed "from" is overwritten
    guest.send({ op: 'd', to: 'host', cid: 'c1', m: 0, from: 'host' });
    expect((await host.next()).from).toBe('guest');

    host.send({ op: 'x', to: 'guest', cid: 'c1' });
    expect(await guest.next()).toEqual({ op: 'x', cid: 'c1', from: 'host' });
    host.close(); guest.close();
  });

  it('answers nopeer for conn to a missing peer; drops other ops silently', async () => {
    const room = island();
    const g = await connect(room, 'g'); await g.next();
    g.send({ op: 'conn', to: 'ghost', cid: 'c9' });
    expect(await g.next()).toEqual({ op: 'nopeer', cid: 'c9', id: 'ghost' });
    g.send({ op: 'd', to: 'ghost', cid: 'c9', m: 1 });
    expect(await g.none()).toBe(true);
    g.close();
  });

  it('ignores junk: bad JSON, missing "to", oversize messages', async () => {
    const room = island();
    const a = await connect(room, 'a'), b = await connect(room, 'b');
    await a.next(); await b.next();
    a.send('not json'); a.send({ op: 'd', m: 1 }); a.send({ op: 'd', to: 5 });
    a.send({ op: 'd', to: 'b', m: 'x'.repeat(32_000) });
    expect(await b.none()).toBe(true);
    a.send({ op: 'd', to: 'b', m: 'ok' });
    expect((await b.next()).m).toBe('ok');
    a.close(); b.close();
  });

  it('broadcasts "gone" when a peer leaves, and its id becomes free', async () => {
    const room = island();
    const a = await connect(room, 'a'), b = await connect(room, 'b'), c = await connect(room, 'c');
    await a.next(); await b.next(); await c.next();
    a.close();
    expect(await b.next()).toEqual({ op: 'gone', id: 'a' });
    expect(await c.next()).toEqual({ op: 'gone', id: 'a' });
    b.send({ op: 'conn', to: 'a', cid: 'z' });
    expect((await b.next()).op).toBe('nopeer');
    const a2 = await connect(room, 'a');
    expect(await a2.next()).toEqual({ op: 'open', id: 'a' });
    a2.close(); b.close(); c.close();
  });

  it('auto-responds to ping with pong', async () => {
    const c = await connect(island(), 'p'); await c.next();
    c.send('{"op":"ping"}');
    expect(await c.next()).toEqual({ op: 'pong' });
    c.close();
  });

  it('caps a room at 24 connections (roomfull), freeing a slot on leave', async () => {
    const room = island(), socks = [];
    for (let i = 0; i < 24; i++) { const s = await connect(room, 'p' + i); expect((await s.next()).op).toBe('open'); socks.push(s); }
    const over = await connect(room, 'p24');
    expect(await over.next()).toEqual({ op: 'roomfull' });
    await new Promise(r => setTimeout(r, 50));
    expect(over.closed()?.code).toBe(4001);
    socks.pop().close();
    await socks[0].next(); // gone
    const late = await connect(room, 'p25');
    expect((await late.next()).op).toBe('open');
    late.close(); socks.forEach(s => s.close());
  });
});
