// Локальная демо-модель партии мафии для визуального прототипа.
// Это НЕ перенос правил старой игры (game.js) — правила будут перенесены на сервер
// на этапе 7. Здесь только поведение, достаточное, чтобы интерфейс «жил»:
// фазы с таймером, роли, ночные действия, выставление, голосование, ведущий.
// Все функции чистые: (state, ...) → новый state; время и случайность передаются явно.

export const MAX_SEATS = 12;
export const MIN_PLAYERS = 4;
export const DURATION = { lobby: 15, night: 30, day: 60, vote: 20 }; // секунды
const TIMED = ['lobby', 'night', 'day', 'vote'];
const MAFIA_ROLES = ['mafia', 'don'];

export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const pick = (arr, rng) => arr[Math.floor(rng() * arr.length)];
const clone = (s) => (typeof structuredClone === 'function' ? structuredClone(s) : JSON.parse(JSON.stringify(s)));
export const isMafia = (p) => !!p && MAFIA_ROLES.includes(p.role);

export function rolesFor(n) {
  const mafia = Math.max(1, Math.floor(n / 4));
  const roles = [];
  for (let i = 0; i < mafia; i++) roles.push(i === 0 && n >= 8 ? 'don' : 'mafia');
  if (n >= 5) roles.push('sheriff');
  if (n >= 6) roles.push('doctor');
  while (roles.length < n) roles.push('civilian');
  return roles;
}

function shuffle(arr, rng) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

export function createGame({ id, name, seats = MAX_SEATS, players = [], meId, hostId, botHost = false, now = 0 }) {
  const size = Math.min(MAX_SEATS, Math.max(MIN_PLAYERS, seats));
  const s = {
    id, name, seats: size, meId, hostId, botHost,
    players: players.slice(0, size).map((p, i) => newPlayer(p, i + 1)),
    phase: 'lobby', round: 0, endsAt: botHost ? now + DURATION.lobby * 1000 : null, pausedLeft: null,
    votes: {}, night: {}, chat: [], winner: null, msgSeq: 0,
  };
  return sys(s, 'chat.welcome', { name });
}

function newPlayer(p, seat) {
  return { id: p.id, name: p.name, vip: !!p.vip, bot: !!p.bot, seat, role: null, alive: true, kicked: false, muted: false, nominated: false };
}

function sys(s, key, vars = {}, to) {
  s.msgSeq += 1;
  s.chat.push({ id: s.msgSeq, type: 'system', key, vars, to });
  if (s.chat.length > 120) s.chat.splice(0, s.chat.length - 120);
  return s;
}

function enter(s, phase, now) {
  s.phase = phase;
  s.endsAt = TIMED.includes(phase) ? now + DURATION[phase] * 1000 : null;
  s.pausedLeft = null;
  return s;
}

export const alive = (s) => s.players.filter((p) => p.alive);
export const playerById = (s, id) => s.players.find((p) => p.id === id) || null;
export const isHost = (s, id) => s.hostId === id;

export function remaining(s, now) {
  if (!TIMED.includes(s.phase) || s.endsAt == null) return 0;
  if (s.pausedLeft != null) return s.pausedLeft;
  return Math.max(0, Math.ceil((s.endsAt - now) / 1000));
}

export function winnerOf(s) {
  const a = alive(s);
  const m = a.filter(isMafia).length;
  if (m === 0) return 'civilians';
  if (m >= a.length - m) return 'mafia';
  return null;
}

function finishIfWon(s) {
  const w = winnerOf(s);
  if (!w) return false;
  s.winner = w; s.phase = 'end'; s.endsAt = null; s.pausedLeft = null;
  sys(s, w === 'mafia' ? 'chat.winMafia' : 'chat.winCivilians');
  return true;
}

export function start(state, now, rng) {
  const s = clone(state);
  if (s.phase !== 'lobby' || s.players.length < MIN_PLAYERS) return state;
  const roles = shuffle(rolesFor(s.players.length), rng);
  s.players.forEach((p, i) => { Object.assign(p, { role: roles[i], alive: true, kicked: false, nominated: false }); });
  s.round = 1; s.votes = {}; s.night = {}; s.winner = null;
  enter(s, 'night', now);
  return sys(s, 'chat.night', { round: 1 });
}

function resolveNight(s, rng) {
  const a = alive(s);
  const mafiaAlive = a.filter(isMafia);
  let kill = s.night.kill;
  if (!kill || !playerById(s, kill)?.alive) {
    const targets = a.filter((p) => !isMafia(p));
    kill = mafiaAlive.length && targets.length ? pick(targets, rng).id : null;
  }
  const doctor = a.find((p) => p.role === 'doctor');
  let heal = s.night.heal;
  if (!heal && doctor && doctor.bot) heal = pick(a, rng).id;
  if (kill && kill !== heal) {
    const v = playerById(s, kill); v.alive = false;
    sys(s, 'chat.killed', { name: v.name });
  } else {
    sys(s, 'chat.nobodyKilled');
  }
  s.night = {};
}

function resolveVote(s, rng) {
  const a = alive(s);
  const nominees = a.filter((p) => p.nominated);
  const pool = nominees.length ? nominees : a;
  for (const p of a) {
    if (s.votes[p.id] || !p.bot) continue;
    const options = pool.filter((x) => x.id !== p.id);
    if (options.length) s.votes[p.id] = pick(options, rng).id;
  }
  const tally = {};
  for (const target of Object.values(s.votes)) tally[target] = (tally[target] || 0) + 1;
  const sorted = Object.entries(tally).sort((x, y) => y[1] - x[1]);
  if (sorted.length && (sorted.length === 1 || sorted[0][1] > sorted[1][1])) {
    const out = playerById(s, sorted[0][0]); out.alive = false;
    sys(s, 'chat.votedOut', { name: out.name, votes: sorted[0][1] });
  } else {
    sys(s, 'chat.voteTie');
  }
  s.players.forEach((p) => { p.nominated = false; });
  s.votes = {};
}

export function advance(state, now, rng) {
  const s = clone(state);
  if (s.phase === 'lobby') return s.players.length >= MIN_PLAYERS ? start(state, now, rng) : state;
  if (s.phase === 'night') {
    resolveNight(s, rng);
    if (finishIfWon(s)) return s;
    enter(s, 'day', now);
    return sys(s, 'chat.day', { round: s.round });
  }
  if (s.phase === 'day') {
    enter(s, 'vote', now);
    return sys(s, 'chat.vote');
  }
  if (s.phase === 'vote') {
    resolveVote(s, rng);
    if (finishIfWon(s)) return s;
    s.round += 1;
    enter(s, 'night', now);
    return sys(s, 'chat.night', { round: s.round });
  }
  return state;
}

export function tick(state, now, rng) {
  if (!TIMED.includes(state.phase) || state.endsAt == null || state.pausedLeft != null) return state;
  if (now < state.endsAt) return state;
  if (state.phase === 'lobby' && !state.botHost) return state;
  return advance(state, now, rng);
}

// Поведение ботов раз в секунду: реплики в чате днём и выставление кандидатов.
export function botStep(state, now, rng) {
  if (state.phase !== 'day' || state.pausedLeft != null) return state;
  const a = alive(state).filter((p) => p.bot && !p.muted);
  if (!a.length) return state;
  let s = state;
  if (rng() < 0.12) {
    const from = pick(a, rng);
    const other = pick(alive(state).filter((p) => p.id !== from.id), rng);
    s = act(s, { type: 'chat', by: from.id, text: { line: Math.floor(rng() * 1000), name: other?.name || '' } }, now, rng);
  }
  if (remaining(s, now) < DURATION.day / 2 && !alive(s).some((p) => p.nominated) && rng() < 0.3) {
    const by = pick(a, rng);
    const target = pick(alive(s).filter((p) => p.id !== by.id), rng);
    if (target) s = act(s, { type: 'nominate', by: by.id, target: target.id }, now, rng);
  }
  return s;
}

// Действие игрока или ведущего. Неверное действие возвращает исходный state без изменений.
export function act(state, action, now, rng = Math.random) {
  const { type, by, target } = action;
  const actor = playerById(state, by);
  const tgt = target ? playerById(state, target) : null;
  const host = isHost(state, by);
  let s;

  switch (type) {
    case 'chat': {
      const text = action.text;
      if (!text || (typeof text === 'string' && !text.trim())) return state;
      if (actor && (actor.muted || (!actor.alive && state.phase !== 'end' && state.phase !== 'lobby'))) return state;
      if (!actor && !host) return state;
      s = clone(state); s.msgSeq += 1;
      s.chat.push({ id: s.msgSeq, type: 'player', from: by, text: typeof text === 'string' ? text.trim().slice(0, 300) : text });
      if (s.chat.length > 120) s.chat.splice(0, s.chat.length - 120);
      return s;
    }
    case 'nominate': {
      if (state.phase !== 'day' || !actor?.alive || !tgt?.alive || tgt.nominated) return state;
      s = clone(state); playerById(s, target).nominated = true;
      return sys(s, 'chat.nominated', { by: actor.name, name: tgt.name });
    }
    case 'vote': {
      if (state.phase !== 'vote' || !actor?.alive || !tgt?.alive || state.votes[by]) return state;
      const anyNominee = state.players.some((p) => p.alive && p.nominated);
      if (anyNominee && !tgt.nominated) return state;
      s = clone(state); s.votes[by] = target;
      return s;
    }
    case 'night': {
      if (state.phase !== 'night' || !actor?.alive || !tgt?.alive) return state;
      s = clone(state);
      if (isMafia(actor)) { if (isMafia(tgt)) return state; s.night.kill = target; return s; }
      if (actor.role === 'doctor') { s.night.heal = target; return s; }
      if (actor.role === 'sheriff') {
        if (s.night.checked || target === by) return state;
        s.night.checked = target;
        return sys(s, 'chat.checkResult', { name: tgt.name, mafia: isMafia(tgt) }, by);
      }
      return state;
    }
    case 'join': {
      if (state.phase !== 'lobby' || state.players.length >= state.seats) return state;
      if (playerById(state, action.player.id)) return state;
      s = clone(state);
      s.players.push(newPlayer(action.player, firstFreeSeat(s)));
      return sys(s, 'chat.joined', { name: action.player.name });
    }
    default: break;
  }

  if (!host) return state;
  switch (type) {
    case 'start': return start(state, now, rng);
    case 'next': return advance(state, now, rng);
    case 'pause':
      if (!TIMED.includes(state.phase) || state.pausedLeft != null || state.endsAt == null) return state;
      s = clone(state); s.pausedLeft = remaining(state, now);
      return sys(s, 'chat.paused');
    case 'resume':
      if (state.pausedLeft == null) return state;
      s = clone(state); s.endsAt = now + state.pausedLeft * 1000; s.pausedLeft = null;
      return sys(s, 'chat.resumed');
    case 'addTime':
      if (!TIMED.includes(state.phase) || state.endsAt == null) return state;
      s = clone(state);
      if (s.pausedLeft != null) s.pausedLeft += 30; else s.endsAt += 30000;
      return s;
    case 'mute':
      if (!tgt) return state;
      s = clone(state); playerById(s, target).muted = !tgt.muted;
      return sys(s, tgt.muted ? 'chat.unmuted' : 'chat.muted', { name: tgt.name });
    case 'kick':
      if (!tgt || !tgt.alive) return state;
      s = clone(state);
      if (s.phase === 'lobby') { s.players = s.players.filter((p) => p.id !== target); return sys(s, 'chat.kicked', { name: tgt.name }); }
      Object.assign(playerById(s, target), { alive: false, kicked: true, nominated: false });
      sys(s, 'chat.kicked', { name: tgt.name });
      finishIfWon(s);
      return s;
    case 'restart':
      s = clone(state);
      s.players.forEach((p) => Object.assign(p, { role: null, alive: true, kicked: false, nominated: false, muted: false }));
      Object.assign(s, { phase: 'lobby', round: 0, endsAt: null, pausedLeft: null, votes: {}, night: {}, winner: null });
      return sys(s, 'chat.restarted');
    default: return state;
  }
}

function firstFreeSeat(s) {
  const taken = new Set(s.players.map((p) => p.seat));
  for (let i = 1; i <= s.seats; i++) if (!taken.has(i)) return i;
  return s.players.length + 1;
}

// Что видит конкретный зритель: свою роль, роли своей команды мафии, роли выбывших;
// ведущий и все после конца партии видят всё.
export function visibleRole(s, viewerId, p) {
  if (!p.role) return null;
  if (s.phase === 'end' || isHost(s, viewerId) || p.id === viewerId || !p.alive) return p.role;
  const viewer = playerById(s, viewerId);
  if (isMafia(viewer) && isMafia(p)) return p.role;
  return null;
}

// Какое действие доступно зрителю в текущей фазе (для кнопок).
export function availableAction(s, viewerId) {
  const me = playerById(s, viewerId);
  if (!me || !me.alive) return null;
  if (s.phase === 'day') return 'nominate';
  if (s.phase === 'vote') return s.votes[viewerId] ? null : 'vote';
  if (s.phase === 'night') {
    if (isMafia(me)) return 'kill';
    if (me.role === 'doctor') return 'heal';
    if (me.role === 'sheriff') return s.night.checked ? null : 'check';
  }
  return null;
}
