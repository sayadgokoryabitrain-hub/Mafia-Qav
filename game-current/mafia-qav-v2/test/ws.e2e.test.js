'use strict';
// Сквозной тест: настоящий сервер + настоящие WebSocket-клиенты (встроенный WebSocket Node 22).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'); const os = require('os'); const path = require('path');
const { startServer } = require('../src/server');

const ENV = { ALLOW_DEV_AUTH: '1', APP_ENV: 'test' };
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'mqav-e2e-'));

function client(port, devId) {
  const sock = new WebSocket(`ws://127.0.0.1:${port}/ws`);
  const inbox = []; const waiters = [];
  sock.onmessage = (e) => {
    const m = JSON.parse(e.data); inbox.push(m);
    for (const w of [...waiters]) if (w.pred(m)) { waiters.splice(waiters.indexOf(w), 1); w.ok(m); }
  };
  let rid = 0;
  const c = {
    sock, inbox,
    open: () => new Promise((ok, no) => { sock.onopen = ok; sock.onerror = no; }),
    wait: (pred, ms = 3000) => new Promise((ok, no) => {
      const hit = inbox.find(pred); if (hit) return ok(hit);
      const w = { pred, ok }; waiters.push(w);
      setTimeout(() => no(new Error('timeout ' + devId)), ms);
    }),
    req: (m) => { const r = ++rid; sock.send(JSON.stringify({ ...m, rid: r })); return c.wait((x) => x.rid === r); },
    lastSnap: () => [...inbox].reverse().find((x) => x.t === 'snapshot'),
    close: () => sock.close(),
  };
  return c;
}
async function connect(port, devId) {
  const c = client(port, devId); await c.open();
  c.sock.send(JSON.stringify({ t: 'hello', devId, name: devId }));
  await c.wait((m) => m.t === 'welcome');
  return c;
}

test('4 игрока, старт, переподключение, дубли, перезапуск сервера', async () => {
  const dataDir = tmp();
  let srv = await startServer({ port: 0, dataDir, env: ENV, log: () => {} });
  const players = [];
  for (let i = 1; i <= 4; i++) players.push(await connect(srv.port, 'dev_p' + i));
  const { roomId } = await players[0].req({ t: 'create' });
  for (const p of players) assert.ok((await p.req({ t: 'join', roomId })).ok);

  // неавторизованный клиент отклоняется
  const bad = client(srv.port, 'bad'); await bad.open();
  bad.sock.send(JSON.stringify({ t: 'hello', devId: 'hacker' }));
  assert.equal((await bad.wait((m) => m.t === 'error')).error, 'auth_failed');

  assert.ok((await players[0].req({ t: 'act', roomId, action: { id: 'start1', type: 'start' } })).ok);
  await players[3].wait((m) => m.t === 'snapshot' && m.room.status === 'game');

  // повторная отправка (например, после обрыва сети) не дублирует действие
  const dup = await players[0].req({ t: 'act', roomId, action: { id: 'start1', type: 'start' } });
  assert.ok(dup.ok && dup.duplicate);

  // клиент не может подделать «тик» и действовать от чужого имени
  assert.equal((await players[1].req({ t: 'act', roomId, action: { id: 't', type: 'tick' } })).error, 'forbidden');

  // переподключение: новый сокет того же игрока сразу получает состояние
  players[2].close();
  const back = await connect(srv.port, 'dev_p3');
  const snap = await back.wait((m) => m.t === 'snapshot');
  assert.equal(snap.room.status, 'game'); assert.equal(snap.room.players.length, 4);

  // перезапуск сервера: состояние сохраняется
  const seq = snap.room.seq;
  for (const p of [...players, back, bad]) p.close();
  await srv.close();
  srv = await startServer({ port: 0, dataDir, env: ENV, log: () => {} });
  const again = await connect(srv.port, 'dev_p1');
  const s2 = await again.wait((m) => m.t === 'snapshot');
  assert.equal(s2.room.id, roomId); assert.equal(s2.room.status, 'game'); assert.ok(s2.room.seq >= seq);
  again.close();
  await srv.close();
});

test('dev-вход запрещён в production', () => {
  const { makeAuth } = require('../src/auth');
  assert.throws(() => makeAuth({ ALLOW_DEV_AUTH: '1', APP_ENV: 'production' }));
  const auth = makeAuth({ APP_ENV: 'production' });
  assert.equal(auth({ devId: 'dev_x' }), null);
});

test('подпись Telegram initData проверяется', () => {
  const crypto = require('crypto');
  const { checkInitData } = require('../src/auth');
  const token = '123:TEST'; const now = Math.floor(Date.now() / 1000);
  const p = new URLSearchParams({ auth_date: String(now), user: JSON.stringify({ id: 42, first_name: 'Ani' }) });
  const dcs = [...p.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => `${k}=${v}`).join('\n');
  const secret = crypto.createHmac('sha256', 'WebAppData').update(token).digest();
  p.set('hash', crypto.createHmac('sha256', secret).update(dcs).digest('hex'));
  assert.deepEqual(checkInitData(p.toString(), token), { id: 'tg42', name: 'Ani' });
  p.set('user', JSON.stringify({ id: 43, first_name: 'Evil' }));
  assert.equal(checkInitData(p.toString(), token), null);
});
