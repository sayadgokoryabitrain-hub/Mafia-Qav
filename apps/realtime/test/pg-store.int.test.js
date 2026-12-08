'use strict';
// Интеграционные тесты с настоящим PostgreSQL. Запускаются, когда задан DATABASE_URL
// и установлен драйвер pg (в CI — сервис postgres:16). Локально без базы — пропускаются.
const test = require('node:test');
const assert = require('node:assert/strict');

let pg = null; try { pg = require('pg'); } catch (e) {}
const URL = process.env.DATABASE_URL;
const skip = !URL || !pg ? 'нужны DATABASE_URL и пакет pg' : false;

const { PgStore } = require('../src/pg-store');
const { RoomHub } = require('../src/hub');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const FAST = { durations: { day_talk: 0.4, speech: 0.3, vote: 0.3, night: 0.3 } };

async function clean() {
  const c = new pg.Client({ connectionString: URL }); await c.connect();
  await c.query('TRUNCATE room_actions, rooms CASCADE'); await c.end();
}
const store = () => new PgStore({ connectionString: URL, retryBaseMs: 20 });

async function startedRoom(hub) {
  const st = await hub.createRoom(FAST);
  for (let i = 1; i <= 4; i++) await hub.dispatch(st.id, { id: 'j' + i, type: 'join', by: 'p' + i, name: 'P' + i });
  await hub.dispatch(st.id, { id: 's', type: 'start', by: 'p1' });
  return st.id;
}

test('Postgres: партия переживает перезапуск, таймер продолжает идти из базы', { skip }, async () => {
  await clean();
  const s1 = store(); const h1 = new RoomHub({ store: s1 }); await h1.init();
  const id = await startedRoom(h1);
  const seq = h1.get(id).seq;
  await h1.stop(); await s1.close();

  const s2 = store(); const h2 = new RoomHub({ store: s2 }); await h2.init();
  assert.equal(h2.get(id).seq, seq);
  assert.equal(h2.get(id).players.length, 4);
  await wait(600);
  assert.equal(h2.get(id).phase.name, 'speech');
  const c = new pg.Client({ connectionString: URL }); await c.connect();
  const { rows } = await c.query('SELECT count(*)::int AS n FROM room_actions WHERE room_id = $1', [id]);
  await c.end();
  assert.ok(rows[0].n >= 6);   // 4 входа + старт + тик — каждое действие в журнале
  await h2.stop(); await s2.close();
});

test('Postgres: одновременные дубли одного действия — одна запись', { skip }, async () => {
  await clean();
  const s = store(); const h = new RoomHub({ store: s }); await h.init();
  const st = await h.createRoom();
  const rs = await Promise.all(Array.from({ length: 10 }, () => h.dispatch(st.id, { id: 'same', type: 'join', by: 'p1', name: 'A' })));
  assert.equal(rs.filter((r) => r.changed).length, 1);
  const c = new pg.Client({ connectionString: URL }); await c.connect();
  const { rows } = await c.query('SELECT count(*)::int AS n FROM room_actions WHERE room_id = $1', [st.id]);
  await c.end();
  assert.equal(rows[0].n, 1);
  await h.stop(); await s.close();
});

test('Postgres: замок одного инстанса — второй ждёт, пока первый не отпустит', { skip }, async () => {
  const a = store(); const b = store();
  assert.equal(await a.tryAcquireInstanceLock(), true);
  assert.equal(await b.tryAcquireInstanceLock(), false);
  await a.close();
  assert.equal(await b.tryAcquireInstanceLock(), true);
  await b.close();
});

test('Postgres: база оборвала соединения пула — следующий ход проходит', { skip }, async () => {
  await clean();
  const s = store(); const h = new RoomHub({ store: s }); await h.init();
  const st = await h.createRoom();
  await h.dispatch(st.id, { id: 'j1', type: 'join', by: 'p1', name: 'A' });
  const admin = new pg.Client({ connectionString: URL }); await admin.connect();
  const k = await admin.query("SELECT count(pg_terminate_backend(pid))::int AS n FROM pg_stat_activity WHERE application_name = 'mqav-pool'");
  await admin.end();
  assert.ok(k.rows[0].n >= 1);
  await wait(100);
  const r = await h.dispatch(st.id, { id: 'j2', type: 'join', by: 'p2', name: 'B' });
  assert.ok(r.ok && r.changed);
  assert.equal((await s.loadRoom(st.id)).players.length, 2);
  await h.stop(); await s.close();
});

test('Postgres: смена деплоя — новый сервер в standby, пока старый не завершится', { skip }, async () => {
  await clean();
  const { startServer } = require('../src/server');
  const env = { DATABASE_URL: URL, APP_ENV: 'test', ALLOW_DEV_AUTH: '1' };
  const A = await startServer({ port: 0, env, log: () => {} });
  assert.equal(A.status, 'ready');
  const pB = startServer({ port: 0, env, log: () => {} });   // ждёт замок
  await wait(500);
  await A.close();                                           // SIGTERM старого → замок свободен
  const B = await pB;
  assert.equal(B.status, 'ready');
  await B.close();
});
