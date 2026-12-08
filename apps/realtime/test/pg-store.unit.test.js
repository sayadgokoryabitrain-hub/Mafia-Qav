'use strict';
// PgStore без настоящей базы: имитация драйвера pg для проверки повторов и идемпотентности.
const test = require('node:test');
const assert = require('node:assert/strict');
const { PgStore, isTransient } = require('../src/pg-store');

// Мини-«база»: одна таблица rooms и room_actions в памяти; сценарии сбоев задаются хуком.
function fakePg(db, hooks = {}) {
  class Client {
    constructor() { this.tx = null; }
    async query(sql, p = []) {
      if (hooks.beforeQuery) await hooks.beforeQuery(sql, this);
      if (/^BEGIN/.test(sql)) { this.tx = { rooms: new Map(db.rooms), actions: new Map(db.actions) }; return {}; }
      if (/^ROLLBACK/.test(sql)) { this.tx = null; return {}; }
      if (/^COMMIT/.test(sql)) {
        db.rooms = this.tx.rooms; db.actions = this.tx.actions; this.tx = null;
        if (hooks.afterCommit) await hooks.afterCommit();
        return {};
      }
      const t = this.tx || db;
      if (/^UPDATE rooms/.test(sql)) {
        const r = t.rooms.get(p[0]);
        if (!r || r.seq !== p[5]) return { rowCount: 0 };
        t.rooms.set(p[0], { seq: p[2], state: p[1] }); return { rowCount: 1 };
      }
      if (/^INSERT INTO room_actions/.test(sql)) {
        const k = p[0] + '|' + p[1];
        if (t.actions.has(k)) { const e = new Error('duplicate key'); e.code = '23505'; throw e; }
        t.actions.set(k, p[2]); return { rowCount: 1 };
      }
      if (/^SELECT r.seq/.test(sql)) {
        const r = db.rooms.get(p[0]);
        return { rows: r ? [{ seq: r.seq, has: db.actions.get(p[0] + '|' + p[1]) === r.seq }] : [] };
      }
      throw new Error('unexpected sql: ' + sql);
    }
    release(broken) { db.released.push(!!broken); }
  }
  class Pool {
    on() {}
    async connect() { if (hooks.connect) await hooks.connect(); return new Client(); }
    async query(sql, p) { return new Client().query(sql, p); }
    async end() {}
  }
  return { Pool, Client };
}
const newDb = (seq = 1) => ({ rooms: new Map([['r1', { seq }]]), actions: new Map(), released: [] });
const st = (seq) => ({ id: 'r1', seq, status: 'game', phase: null });
const mk = (db, hooks) => new PgStore({ connectionString: 'postgres://fake', pg: fakePg(db, hooks), retryBaseMs: 1 });

test('обычный commit: состояние и действие записаны одной транзакцией', async () => {
  const db = newDb(1);
  await mk(db).commit(st(2), { prevSeq: 1, action: { id: 'a1' }, at: 0 });
  assert.equal(db.rooms.get('r1').seq, 2);
  assert.equal(db.actions.get('r1|a1'), 2);
});

test('конфликт seq: откат, ROOM_CONFLICT, база не изменена', async () => {
  const db = newDb(5);
  await assert.rejects(mk(db).commit(st(2), { prevSeq: 1, action: { id: 'a1' }, at: 0 }), (e) => e.code === 'ROOM_CONFLICT');
  assert.equal(db.rooms.get('r1').seq, 5);
  assert.equal(db.actions.size, 0);
});

test('повтор действия с тем же id: откат всей транзакции (комната не меняется)', async () => {
  const db = newDb(1); db.actions.set('r1|a1', 1);
  await assert.rejects(mk(db).commit(st(2), { prevSeq: 1, action: { id: 'a1' }, at: 0 }), (e) => e.code === '23505');
  assert.equal(db.rooms.get('r1').seq, 1);
});

test('временная ошибка соединения → повтор и успех', async () => {
  const db = newDb(1); let n = 0;
  const s = mk(db, { connect: async () => { if (n++ === 0) { const e = new Error('reset'); e.code = 'ECONNRESET'; throw e; } } });
  await s.commit(st(2), { prevSeq: 1, action: { id: 'a1' }, at: 0 });
  assert.equal(db.rooms.get('r1').seq, 2);
});

test('обрыв ПОСЛЕ успешного COMMIT → повтор распознаёт, что всё уже записано', async () => {
  const db = newDb(1); let once = true;
  const s = mk(db, { afterCommit: async () => { if (once) { once = false; const e = new Error('Connection terminated unexpectedly'); throw e; } } });
  await s.commit(st(2), { prevSeq: 1, action: { id: 'a1' }, at: 0 });   // не бросает
  assert.equal(db.rooms.get('r1').seq, 2);
  assert.equal(db.actions.get('r1|a1'), 2);
});

test('сломанное соединение выбрасывается из пула, исправное — возвращается', async () => {
  const db = newDb(1); let n = 0;
  const s = mk(db, { beforeQuery: async (sql) => { if (/^UPDATE/.test(sql) && n++ === 0) { const e = new Error('x'); e.code = '57P01'; throw e; } } });
  await s.commit(st(2), { prevSeq: 1, action: { id: 'a1' }, at: 0 });
  assert.deepEqual(db.released, [true, false]);
});

test('постоянная ошибка не повторяется бесконечно', async () => {
  const db = newDb(1); let n = 0;
  const s = mk(db, { connect: async () => { n++; const e = new Error('down'); e.code = 'ECONNREFUSED'; throw e; } });
  await assert.rejects(s.commit(st(2), { prevSeq: 1, action: { id: 'a1' }, at: 0 }));
  assert.equal(n, 4);   // 1 попытка + 3 повтора
});

test('классификация ошибок', () => {
  assert.ok(isTransient({ code: '40001' }));
  assert.ok(isTransient({ message: 'Connection terminated unexpectedly' }));
  assert.ok(!isTransient({ code: '23505' }));
  assert.ok(!isTransient({ code: 'ROOM_CONFLICT' }));
});
