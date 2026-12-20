'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createRoom, apply, phaseKey } = require('../src/room');

const T0 = 1_000_000;
function lobbyWith(n) {
  let st = createRoom('r1', {}, T0);
  for (let i = 1; i <= n; i++) st = apply(st, { id: 'j' + i, type: 'join', by: 'p' + i, name: 'P' + i }, T0).state;
  return st;
}
const tick = (st, t) => apply(st, { id: 'tick:' + phaseKey(st), type: 'tick', phaseKey: phaseKey(st) }, t);

test('старт только у хоста и от 4 игроков', () => {
  assert.equal(apply(lobbyWith(3), { id: 's', type: 'start', by: 'p1' }, T0).error, 'not_enough_players');
  assert.equal(apply(lobbyWith(4), { id: 's', type: 'start', by: 'p2' }, T0).error, 'not_host');
  const r = apply(lobbyWith(4), { id: 's', type: 'start', by: 'p1' }, T0);
  assert.ok(r.ok); assert.equal(r.state.phase.name, 'day_talk'); assert.equal(r.state.phase.endsAt, T0 + 60000);
});

test('повторное действие с тем же id не применяется дважды', () => {
  const st = lobbyWith(1);
  const r = apply(st, { id: 'j1', type: 'join', by: 'pX', name: 'X' }, T0);
  assert.ok(r.duplicate); assert.equal(r.state.players.length, 1); assert.equal(r.state.seq, st.seq);
});

test('исходное состояние не изменяется (чистая функция)', () => {
  const st = lobbyWith(4); const before = JSON.stringify(st);
  apply(st, { id: 's', type: 'start', by: 'p1' }, T0);
  assert.equal(JSON.stringify(st), before);
});

test('тик раньше дедлайна отклоняется, устаревший тик игнорируется', () => {
  let st = apply(lobbyWith(4), { id: 's', type: 'start', by: 'p1' }, T0).state;
  assert.equal(tick(st, T0 + 1000).error, 'too_early');
  const oldKey = phaseKey(st);
  st = tick(st, T0 + 60000).state;
  assert.equal(st.phase.name, 'speech');
  assert.equal(apply(st, { id: 'old', type: 'tick', phaseKey: oldKey }, T0 + 999999).error, 'stale_phase');
});

test('речи по очереди, досрочный пас только у говорящего', () => {
  let st = apply(lobbyWith(4), { id: 's', type: 'start', by: 'p1' }, T0).state;
  st = tick(st, T0 + 60000).state;
  assert.equal(st.phase.speaker, 'p1');
  assert.equal(apply(st, { id: 'x', type: 'pass', by: 'p2', phaseKey: phaseKey(st) }, T0).error, 'not_your_turn');
  st = apply(st, { id: 'x', type: 'pass', by: 'p1', phaseKey: phaseKey(st) }, T0 + 61000).state;
  assert.equal(st.phase.speaker, 'p2');
});

test('голосование: один голос на игрока, выбывает лидер', () => {
  let st = apply(lobbyWith(4), { id: 's', type: 'start', by: 'p1' }, T0).state;
  let t = T0;
  while (st.phase.name !== 'vote') { t = st.phase.endsAt; st = tick(st, t).state; }
  const k = phaseKey(st);
  st = apply(st, { id: 'v1', type: 'vote', by: 'p1', target: 'p4', phaseKey: k }, t).state;
  assert.equal(apply(st, { id: 'v1b', type: 'vote', by: 'p1', target: 'p3', phaseKey: k }, t).error, 'already_voted');
  assert.equal(apply(st, { id: 'v4', type: 'vote', by: 'p4', target: 'p4', phaseKey: k }, t).error, 'bad_target');
  st = apply(st, { id: 'v2', type: 'vote', by: 'p2', target: 'p4', phaseKey: k }, t).state;
  st = apply(st, { id: 'v3', type: 'vote', by: 'p3', target: 'p1', phaseKey: k }, t).state;
  st = tick(st, st.phase.endsAt).state;
  assert.equal(st.players.find((p) => p.id === 'p4').alive, false);
  assert.equal(st.phase.name, 'night');
});

test('после старта новые игроки не входят, повторный вход участника — без изменений', () => {
  const st = apply(lobbyWith(4), { id: 's', type: 'start', by: 'p1' }, T0).state;
  assert.equal(apply(st, { id: 'j9', type: 'join', by: 'p9' }, T0).error, 'game_started');
  const r = apply(st, { id: 'j1-again', type: 'join', by: 'p1' }, T0);
  assert.ok(r.ok); assert.equal(r.changed, false);
});
