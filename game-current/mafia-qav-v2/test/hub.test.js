'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'); const os = require('os'); const path = require('path');
const { RoomHub } = require('../src/hub');
const { FileStore } = require('../src/store');
const { phaseKey } = require('../src/room');

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'mqav-'));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const FAST = { durations: { day_talk: 0.3, speech: 0.2, vote: 0.2, night: 0.2 } };

async function startedRoom(hub) {
  const st = await hub.createRoom(FAST);
  for (let i = 1; i <= 4; i++) await hub.dispatch(st.id, { id: 'j' + i, type: 'join', by: 'p' + i, name: 'P' + i });
  await hub.dispatch(st.id, { id: 's', type: 'start', by: 'p1' });
  return st.id;
}

test('партия переживает перезапуск сервера и продолжается с той же фазы', async () => {
  const dir = tmp();
  const hub1 = new RoomHub({ store: new FileStore(dir) });
  await hub1.init();
  const id = await startedRoom(hub1);
  const before = hub1.get(id);
  assert.equal(before.phase.name, 'day_talk');
  await hub1.stop();   // «падение» процесса: будильники пропали, в памяти ничего не осталось

  const hub2 = new RoomHub({ store: new FileStore(dir) });
  await hub2.init();
  const after = hub2.get(id);
  assert.equal(after.seq, before.seq);
  assert.equal(phaseKey(after), phaseKey(before));
  assert.equal(after.players.length, 4);
  await wait(450);   // дедлайн из базы → новый будильник переключает фазу
  assert.equal(hub2.get(id).phase.name, 'speech');
  await hub2.stop();
});

test('просроченная за время простоя фаза переключается сразу после старта', async () => {
  const dir = tmp();
  let clock = Date.now();
  const hub1 = new RoomHub({ store: new FileStore(dir), now: () => clock });
  await hub1.init();
  const id = await startedRoom(hub1);
  await hub1.stop();
  clock += 10 * 60 * 1000;   // сервер лежал 10 минут
  const hub2 = new RoomHub({ store: new FileStore(dir), now: () => clock });
  await hub2.init();
  await wait(30);
  assert.notEqual(hub2.get(id).phase.name, 'day_talk');
  await hub2.stop();
});

test('одновременные дубли одного действия применяются один раз', async () => {
  const hub = new RoomHub({ store: new FileStore(tmp()) });
  await hub.init();
  const st = await hub.createRoom();
  const results = await Promise.all(Array.from({ length: 10 }, () => hub.dispatch(st.id, { id: 'same', type: 'join', by: 'p1', name: 'A' })));
  assert.equal(results.filter((r) => r.changed).length, 1);
  assert.equal(hub.get(st.id).players.length, 1);
  await hub.stop();
});

test('несколько комнат работают независимо', async () => {
  const hub = new RoomHub({ store: new FileStore(tmp()) });
  await hub.init();
  const a = await startedRoom(hub);
  const b = await hub.createRoom(FAST);
  await hub.dispatch(b.id, { id: 'jb', type: 'join', by: 'q1', name: 'Q' });
  assert.equal(hub.get(a).status, 'game');
  assert.equal(hub.get(b.id).status, 'lobby');
  assert.equal(hub.get(b.id).players.length, 1);
  await hub.stop();
});

test('сбой записи в хранилище не меняет состояние в памяти', async () => {
  const store = new FileStore(tmp());
  const hub = new RoomHub({ store });
  await hub.init();
  const st = await hub.createRoom();
  store.saveRoom = async () => { throw new Error('disk full'); };
  await assert.rejects(hub.dispatch(st.id, { id: 'j', type: 'join', by: 'p1' }));
  assert.equal(hub.get(st.id).players.length, 0);
  await hub.stop();
});
