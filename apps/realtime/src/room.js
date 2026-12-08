'use strict';
// Состояние комнаты как чистая функция: apply(state, action, now) → результат.
// Никаких таймеров и сокетов внутри: время приходит снаружи, дедлайн фазы хранится
// в самом состоянии (phase.endsAt). Поэтому после перезапуска сервера партия
// продолжается с того же места — достаточно загрузить состояние из базы.
//
// ВАЖНО: фазы ниже — упрощённая схема для прототипа (этап 4), чтобы проверить
// инфраструктуру: сохранение, таймеры, идемпотентность, переподключение.
// Настоящие правила Mafia QAV (роли, ночь, ведущий, спортивные правила, переголосование)
// переносятся из mafia_cup/server/game.js на этапе 5 БЕЗ изменений.

const SEEN_LIMIT = 500;   // сколько последних id действий помним для защиты от дублей

const DEFAULTS = {
  minPlayers: 4,
  maxPlayers: 12,
  durations: { day_talk: 60, speech: 45, vote: 30, night: 30 },   // секунды
};

function createRoom(id, settings = {}, now = Date.now()) {
  const s = { ...DEFAULTS, ...settings, durations: { ...DEFAULTS.durations, ...(settings.durations || {}) } };
  return {
    id, schema: 1, seq: 0, status: 'lobby', createdAt: now, updatedAt: now,
    settings: s, players: [], round: 0, phase: null, votes: {}, seen: [], log: [],
  };
}

const phaseKey = (st) => (st.phase ? `${st.round}:${st.phase.name}:${st.phase.turn || 0}` : 'lobby');
const alive = (st) => st.players.filter((p) => p.alive);
const clone = (o) => JSON.parse(JSON.stringify(o));

function setPhase(st, name, now, turn = 0) {
  const sec = st.settings.durations[name];
  st.phase = { name, turn, startedAt: now, endsAt: now + sec * 1000 };
  if (name === 'speech') st.phase.speaker = alive(st)[turn] ? alive(st)[turn].id : null;
  if (name === 'vote') st.votes = {};
}

function nextPhase(st, now) {
  const p = st.phase;
  if (p.name === 'day_talk') return setPhase(st, 'speech', now, 0);
  if (p.name === 'speech') {
    if (p.turn + 1 < alive(st).length) return setPhase(st, 'speech', now, p.turn + 1);
    return setPhase(st, 'vote', now);
  }
  if (p.name === 'vote') {
    resolveVote(st);
    if (checkEnd(st, now)) return;
    return setPhase(st, 'night', now);
  }
  if (p.name === 'night') { st.round += 1; return setPhase(st, 'day_talk', now); }
}

function resolveVote(st) {
  const tally = {};
  for (const target of Object.values(st.votes)) tally[target] = (tally[target] || 0) + 1;
  const ranked = Object.entries(tally).sort((a, b) => b[1] - a[1]);
  if (!ranked.length || (ranked[1] && ranked[1][1] === ranked[0][1])) {
    st.log.push({ kind: 'vote_tie' });   // упрощение прототипа; реальное переголосование — этап 5
    return;
  }
  const out = st.players.find((p) => p.id === ranked[0][0]);
  if (out) { out.alive = false; st.log.push({ kind: 'eliminated', id: out.id }); }
}

function checkEnd(st, now) {
  if (alive(st).length < 2) { st.status = 'ended'; st.phase = null; st.endedAt = now; return true; }
  return false;
}

// Главная функция. action = { id, type, by, phaseKey?, target?, name? }
// Возвращает { ok, state, changed, duplicate?, error? }. Исходный state не меняется.
function apply(state, action, now = Date.now()) {
  if (!action || typeof action.id !== 'string' || !action.id) return fail(state, 'no_action_id');
  if (state.seen.includes(action.id)) return { ok: true, duplicate: true, changed: false, state };

  const st = clone(state);
  const me = st.players.find((p) => p.id === action.by);
  const needPhase = ['vote', 'pass', 'tick'].includes(action.type);
  if (needPhase && action.phaseKey !== phaseKey(st)) return fail(state, 'stale_phase');

  switch (action.type) {
    case 'join': {
      if (me) return { ok: true, changed: false, state };   // повторный вход = переподключение, ничего не меняем
      if (st.status !== 'lobby') return fail(state, 'game_started');
      if (st.players.length >= st.settings.maxPlayers) return fail(state, 'room_full');
      st.players.push({ id: action.by, name: String(action.name || '').slice(0, 32), alive: true, joinedAt: now });
      break;
    }
    case 'leave': {
      if (!me) return fail(state, 'not_in_room');
      if (st.status === 'lobby') st.players = st.players.filter((p) => p.id !== action.by);
      else me.alive = false;   // выход во время игры = выбывание (правило уточняется на этапе 5)
      break;
    }
    case 'start': {
      if (st.status !== 'lobby') return fail(state, 'game_started');
      if (!me || st.players[0].id !== action.by) return fail(state, 'not_host');
      if (st.players.length < st.settings.minPlayers) return fail(state, 'not_enough_players');
      st.status = 'game'; st.round = 1; setPhase(st, 'day_talk', now);
      break;
    }
    case 'vote': {
      if (st.phase.name !== 'vote') return fail(state, 'not_vote_phase');
      if (!me || !me.alive) return fail(state, 'cannot_vote');
      const target = st.players.find((p) => p.id === action.target && p.alive);
      if (!target || target.id === me.id) return fail(state, 'bad_target');
      if (st.votes[me.id]) return fail(state, 'already_voted');
      st.votes[me.id] = target.id;
      break;
    }
    case 'pass': {   // говорящий досрочно заканчивает речь
      if (st.phase.name !== 'speech' || st.phase.speaker !== action.by) return fail(state, 'not_your_turn');
      nextPhase(st, now);
      break;
    }
    case 'tick': {   // планировщик: дедлайн фазы наступил
      if (st.status !== 'game') return fail(state, 'not_in_game');
      if (now < st.phase.endsAt) return fail(state, 'too_early');
      nextPhase(st, now);
      break;
    }
    default: return fail(state, 'unknown_action');
  }

  st.seen.push(action.id);
  if (st.seen.length > SEEN_LIMIT) st.seen = st.seen.slice(-SEEN_LIMIT);
  st.seq += 1; st.updatedAt = now;
  return { ok: true, changed: true, state: st };
}

function fail(state, error) { return { ok: false, changed: false, error, state }; }

// Что видит клиент (служебные поля скрыты).
function publicView(st) {
  return {
    id: st.id, seq: st.seq, status: st.status, round: st.round, phaseKey: phaseKey(st),
    phase: st.phase, players: st.players.map(({ id, name, alive: a }) => ({ id, name, alive: a })),
    votedCount: Object.keys(st.votes).length,
  };
}

module.exports = { createRoom, apply, phaseKey, publicView, DEFAULTS };
