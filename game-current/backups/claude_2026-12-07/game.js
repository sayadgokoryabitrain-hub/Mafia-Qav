// Логика одного стола: лобби → игра → итоги.
'use strict';
const config = require('./config');

const T = config.fast
  ? { roles: 3, free: 6, speech: 4, vote: 6, lastword: 3, defense: 4, night: 6, morning: 2, ended: 5 }
  : { roles: 10, free: 60, speech: 45, vote: 25, lastword: 20, defense: 30, night: 30, morning: 7, ended: 15 };

const ROLE_NAMES = {
  mafia: 'Мафия', don: 'Дон', doctor: 'Доктор', sheriff: 'Шериф', civilian: 'Мирный житель',
};
const isMafia = (r) => r === 'mafia' || r === 'don';

// Сколько каких ролей при N игроках
// Классический баланс: 4 — мафия, доктор, 2 мирных; 5 — + шериф; 6–8 — дон + мафия; 9–11 — дон + 2; 12 — дон + 3
function classicBalance(n) {
  const mafia = n <= 5 ? 1 : n <= 8 ? 2 : n <= 11 ? 3 : 4;
  return { mafia, don: mafia >= 2, doctor: true, sheriff: n >= 5 };
}
// свой баланс создателя стола (проверяем, чтобы игра была честной)
function normBalance(b, n) {
  const c = classicBalance(n);
  if (!b) return c;
  let mafia = Math.max(1, Math.min(Math.floor(Number(b.mafia) || 1), Math.ceil(n / 2) - 1 || 1));
  const r = { mafia, don: !!b.don && mafia >= 1, doctor: !!b.doctor, sheriff: !!b.sheriff };
  // мирных (включая доктора и шерифа) должно быть больше, чем мафии
  while (r.mafia > 1 && r.mafia >= n - r.mafia) r.mafia--;
  if (r.mafia + (r.doctor ? 1 : 0) + (r.sheriff ? 1 : 0) > n) { r.sheriff = false; if (r.mafia + (r.doctor ? 1 : 0) > n) r.doctor = false; }
  return r;
}
function roleSet(n, balance) {
  const b = balance || classicBalance(n);
  const roles = [];
  for (let i = 0; i < b.mafia; i++) roles.push(i === 0 && b.don ? 'don' : 'mafia');
  if (b.doctor) roles.push('doctor');
  if (b.sheriff) roles.push('sheriff');
  while (roles.length < n) roles.push('civilian');
  return roles.slice(0, n);
}

function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

class Table {
  constructor({ id, name, hostId, max, password, revealRoles, hub }) {
    this.balanceMode = 'classic';   // 'classic' | 'custom'
    this.customBalance = null;
    this.openVote = true;           // голоса видны во время голосования
    this.mafiaNight = true;         // ночью мафия видит и слышит друг друга
    this.id = id;
    this.name = name;
    this.hostId = hostId;
    this.max = max;
    this.password = password || '';
    this.revealRoles = !!revealRoles;   // показывать роль убитых и выгнанных (настройка создателя стола)
    this.hub = hub;
    this.order = [];           // порядок мест
    this.players = new Map();  // id → состояние игрока за столом
    this.spectators = new Set(); // невидимые наблюдатели-модераторы
    this.status = 'lobby';
    this.resetGame();
  }

  resetGame() {
    clearTimeout(this.timer);
    this.phase = null;
    this.phaseEnds = 0;
    this.day = 0;
    this.speaker = null;
    this.speechQueue = [];
    this.eliminated = null;
    this.votes = {};
    this.voteRound = 0;        // 1 — голосование, 2 — переголосование при ничьей, 3 — «выгнать всех / оставить всех»
    this.candidates = null;    // игроки с ничьей (за них идёт оправдание и переголосование)
    this.defenseQueue = [];
    this.lastQueue = [];       // кто ещё должен сказать последнее слово
    this.lastAfter = null;
    this.freeSkip = new Set();
    this.journal = [];
    this.night = { mafia: {}, doctor: null, sheriff: null, don: null };
    this.lastHealed = null;
    this.log = [];
    this.winner = null;
    for (const p of this.players.values()) {
      p.alive = true; p.role = null; p.checks = [];
    }
  }

  // ---------- игроки ----------
  get count() { return this.order.length; }
  aliveIds() { return this.order.filter((id) => this.players.get(id).alive); }
  roleOf(id) { const p = this.players.get(id); return p && p.role; }

  addPlayer(uid) {
    if (this.players.has(uid)) { this.players.get(uid).connected = true; clearTimeout(this.players.get(uid).dropTimer); return true; }
    if (this.status !== 'lobby') return false;
    if (this.count >= this.max) return false;
    this.players.set(uid, { id: uid, alive: true, role: null, connected: true, checks: [] });
    this.order.push(uid);
    this.addLog(`${this.hub.name(uid)} сел за стол`);
    return true;
  }

  removePlayer(uid) {
    const p = this.players.get(uid);
    if (!p) return;
    clearTimeout(p.dropTimer);
    if (this.status === 'game' && p.alive) {
      p.alive = false;
      this.addLog(`${this.hub.name(uid)} покинул игру${this.revealRoles ? ' (' + ROLE_NAMES[p.role] + ')' : ''}`);
      if (this.speaker === uid) { if (this.phase === 'defense') this.skipPhase(); else this.nextSpeaker(); }
      if (this.checkWin()) return this.finishAfterLeave(uid);
    }
    if (this.status === 'game' && this.phase === 'lastword' && this.eliminated === uid) this.skipPhase();   // ушёл во время последнего слова
    if (this.status === 'game') { // в игре место сохраняем как «вышел», но убираем из стола
      this.players.delete(uid);
      this.order = this.order.filter((x) => x !== uid);
    } else {
      this.players.delete(uid);
      this.order = this.order.filter((x) => x !== uid);
      this.addLog(`${this.hub.name(uid)} вышел`);
    }
    if (this.hostId === uid && this.order.length) this.hostId = this.order[0];
    this.broadcast();
  }

  finishAfterLeave(uid) {
    this.players.delete(uid);
    this.order = this.order.filter((x) => x !== uid);
    if (this.hostId === uid && this.order.length) this.hostId = this.order[0];
    this.broadcast();
  }

  // Потеря связи: в лобби ждём 15 с, в игре 45 с
  disconnected(uid) {
    const p = this.players.get(uid);
    if (!p) return;
    p.connected = false;
    const wait = this.status === 'lobby' ? 15000 : 45000;
    p.dropTimer = setTimeout(() => {
      if (!p.connected) { this.removePlayer(uid); this.hub.leftTable(uid, this.id); }
    }, wait);
    this.broadcast();
  }

  // ---------- игра ----------
  start(byId) {
    if (byId !== this.hostId) return 'Начать может только создатель стола';
    if (this.status !== 'lobby') return 'Игра уже идёт';
    if (this.count < config.minPlayers) return `Нужно минимум ${config.minPlayers} игрока`;
    const tired = this.order.filter((id) => !this.hub.energyOk(id));
    if (tired.length) return `Нет энергии у игроков: ${tired.map((id) => this.hub.name(id)).join(', ')}. Пусть пополнят или подождут`;
    this.resetGame();
    this.status = 'game';

    // Раздача ролей с учётом карт ролей из магазина
    const roles = roleSet(this.count, this.balance());
    const ids = shuffle([...this.order]);
    const assigned = new Map();
    for (const want of ['mafia', 'sheriff', 'doctor']) {
      for (const uid of ids) {
        if (assigned.has(uid)) continue;
        if (!this.hub.hasRoleCard(uid, want)) continue;
        let idx = roles.indexOf(want);
        if (want === 'mafia' && idx < 0) idx = roles.indexOf('don');
        if (idx < 0) break;
        assigned.set(uid, roles[idx]);
        roles.splice(idx, 1);
        this.hub.useRoleCard(uid, want);
        break; // одна карта на роль
      }
    }
    shuffle(roles);
    for (const uid of ids) if (!assigned.has(uid)) assigned.set(uid, roles.pop());
    for (const [uid, role] of assigned) this.players.get(uid).role = role;

    for (const uid of this.order) this.hub.spendEnergy(uid);   // каждая партия — 1 энергия (у Premium не тратится)
    this.addLog(`Игра началась! Игроков: ${this.count}`);
    this.setPhase('roles', T.roles, () => this.startDay());
    this.hub.tablesChanged();
    return null;
  }

  balance() { return this.balanceMode === 'custom' ? normBalance(this.customBalance, this.count) : classicBalance(this.count); }

  setPhase(name, seconds, next) {
    clearTimeout(this.timer);
    this.phase = name;
    this.phaseEnds = Date.now() + seconds * 1000;
    this.nextFn = next;
    this.timer = setTimeout(() => next(), seconds * 1000);
    this.broadcast();
  }

  skipPhase() { // досрочное завершение фазы
    if (this.nextFn) { clearTimeout(this.timer); const f = this.nextFn; this.nextFn = null; f(); }
  }

  startDay() {
    this.day += 1;
    this.freeSkip = new Set();
    this.addLog(`День ${this.day}. Балаган — говорят все!`);
    this.setPhase('free', T.free, () => this.startSpeeches());
  }

  startSpeeches() {
    const alive = this.aliveIds();
    const shift = (this.day - 1) % alive.length; // каждый день начинает следующий
    this.speechQueue = alive.slice(shift).concat(alive.slice(0, shift));
    this.addLog('Речи по очереди');
    this.nextSpeaker();
  }

  nextSpeaker() {
    while (this.speechQueue.length) {
      const id = this.speechQueue.shift();
      const p = this.players.get(id);
      if (p && p.alive) {
        this.speaker = id;
        const t = T.speech;
        this.setPhase('speech', t, () => this.nextSpeaker());
        return;
      }
    }
    this.speaker = null;
    this.startVote();
  }

  // «Пропустить балаган»: если больше половины живых за — сразу к речам
  skipFree(uid) {
    if (this.phase !== 'free') return;
    const p = this.players.get(uid); if (!p || !p.alive) return;
    if (this.freeSkip.has(uid)) this.freeSkip.delete(uid); else this.freeSkip.add(uid);
    const need = Math.floor(this.aliveIds().length / 2) + 1;
    if (this.freeSkip.size >= need) { this.addLog('Балаган пропущен по голосованию'); this.skipPhase(); }
    else this.broadcast();
  }

  pass(uid) { // «Пас» — закончить речь раньше
    if ((this.phase === 'speech' || this.phase === 'defense') && this.speaker === uid) this.skipPhase();
    else if (this.phase === 'lastword' && this.eliminated === uid) this.skipPhase();
  }

  // round 1 — обычное голосование; 2 — переголосование только между игроками с ничьей; 3 — «выгнать всех или оставить всех»
  startVote(round = 1, candidates = null) {
    this.votes = {};
    this.voteRound = round;
    if (candidates) candidates = candidates.filter((id) => this.players.get(id)?.alive);
    if (round > 1 && (!candidates || candidates.length < 2)) {   // кто-то из ничьей ушёл — решать нечего
      this.candidates = null;
      this.addLog('Город никого не выгнал.');
      return this.startNight();
    }
    this.candidates = candidates;
    const names = candidates ? candidates.map((id) => this.hub.name(id)).join(', ') : '';
    if (round === 1) { this.addLog('Голосование'); return this.setPhase('vote', T.vote, () => this.endVote()); }
    if (round === 2) { this.addLog(`Переголосование: ${names}`); return this.setPhase('vote', T.vote, () => this.endVote()); }
    this.addLog(`Снова ничья: ${names}. Выгнать их или оставить?`);
    this.setPhase('voteall', T.vote, () => this.endVoteAll());
  }

  vote(uid, target) {
    const p = this.players.get(uid);
    if (!p || !p.alive) return;
    if (this.phase === 'voteall') {
      if (target !== 'all' && target !== 'none') return;
    } else if (this.phase === 'vote') {
      const t = this.players.get(target);
      if (target !== 'skip' && (!t || !t.alive || target === uid)) return;
      if (target !== 'skip' && this.candidates && !this.candidates.includes(target)) return;   // переголосование — только за игроков с ничьей
    } else return;
    this.votes[uid] = target;
    if (Object.keys(this.votes).length >= this.aliveIds().length) this.skipPhase();
    else this.broadcast();
  }

  endVote() {
    const counts = {};
    for (const [voter, target] of Object.entries(this.votes)) {
      if (target === 'skip' || !this.players.get(voter)?.alive || !this.players.get(target)?.alive) continue;
      counts[target] = (counts[target] || 0) + 1;
    }
    const summary = Object.entries(counts).map(([id, c]) => `${this.hub.name(id)} — ${c}`).join(', ');
    const voteList = this.aliveIds().map((id) => [id, this.votes[id] || null]);
    const detail = voteList.map(([a, b]) => `${this.hub.name(a)} → ${b === 'skip' ? 'воздержался' : b ? this.hub.name(b) : 'не голосовал'}`).join(', ');
    this.addLog('Кто как голосовал: ' + detail);
    const max = Math.max(0, ...Object.values(counts));
    const top = Object.keys(counts).filter((id) => counts[id] === max);
    if (!max) {
      this.journal.push({ day: this.day, type: 'vote', round: this.voteRound, votes: voteList, out: null });
      this.addLog(`Голоса: ${summary || 'никто не голосовал'}. Город никого не выгнал.`);
      this.candidates = null;
      return this.startNight();
    }
    if (top.length > 1) {   // ничья
      this.journal.push({ day: this.day, type: 'vote', round: this.voteRound, votes: voteList, out: null, tie: top });
      this.addLog(`Голоса: ${summary}. Ничья!`);
      if (this.voteRound === 1) return this.startDefense(top);
      return this.startVote(3, top);
    }
    this.journal.push({ day: this.day, type: 'vote', round: this.voteRound, votes: voteList, out: top[0], role: this.revealRoles ? this.roleOf(top[0]) : null });
    this.addLog(`Голоса: ${summary}.`);
    this.eliminate([top[0]]);
  }

  // ничья в первом голосовании: каждый из них говорит, почему он не мафия
  startDefense(ids) {
    this.candidates = ids;
    this.defenseQueue = ids.slice();
    this.addLog(`Ничья между: ${ids.map((id) => this.hub.name(id)).join(', ')}. Каждый говорит оправдательную речь.`);
    this.nextDefender();
  }

  nextDefender() {
    while (this.defenseQueue.length) {
      const id = this.defenseQueue.shift();
      if (this.players.get(id)?.alive) {
        this.speaker = id;
        return this.setPhase('defense', T.defense, () => this.nextDefender());
      }
    }
    this.speaker = null;
    this.startVote(2, this.candidates);
  }

  // вторая ничья: выгнать всех нужно больше половины живых, иначе остаются все
  endVoteAll() {
    const ids = (this.candidates || []).filter((id) => this.players.get(id)?.alive);
    const voteList = this.aliveIds().map((id) => [id, this.votes[id] || null]);
    const yes = voteList.filter(([, v]) => v === 'all').length;
    const no = voteList.filter(([, v]) => v === 'none').length;
    const need = Math.floor(this.aliveIds().length / 2) + 1;
    this.addLog(`Выгнать: ${yes}, оставить: ${no} (нужно ${need}).`);
    if (yes >= need && ids.length) {
      this.journal.push({ day: this.day, type: 'vote', round: 3, votes: voteList, out: null, outs: ids, roles: this.revealRoles ? ids.map((id) => this.roleOf(id)) : null });
      return this.eliminate(ids);
    }
    this.journal.push({ day: this.day, type: 'vote', round: 3, votes: voteList, out: null });
    this.addLog('Город оставил их в игре. Никто не выбывает.');
    this.candidates = null;
    this.startNight();
  }

  // выбывают по голосованию (один или несколько) — затем каждый говорит последнее слово
  eliminate(ids) {
    this.candidates = null;
    for (const id of ids) {
      const p = this.players.get(id); if (!p) continue;
      p.alive = false;
      this.addLog(`Город выгоняет ${this.hub.name(id)}${this.revealRoles ? ' — это ' + ROLE_NAMES[p.role] : ''}.`);
    }
    if (this.checkWin()) return;
    this.startLastWords(ids, () => this.startNight());
  }

  startLastWords(ids, after) {
    this.lastQueue = ids.slice();
    this.lastAfter = after;
    this.nextLastWord();
  }

  nextLastWord() {
    while (this.lastQueue.length) {
      const id = this.lastQueue.shift();
      if (!this.players.has(id)) continue;   // успел выйти из игры
      this.eliminated = id;
      this.addLog(`Последнее слово — ${this.hub.name(id)}`);
      return this.setPhase('lastword', T.lastword, () => this.nextLastWord());
    }
    this.eliminated = null;
    const f = this.lastAfter; this.lastAfter = null;
    if (f) f();
  }

  startNight() {
    this.night = { mafia: {}, doctor: null, sheriff: null, don: null };
    this.addLog('Город засыпает. Просыпается мафия…');
    this.setPhase('night', T.night, () => this.endNight());
  }

  nightAction(uid, target) {
    if (this.phase !== 'night') return;
    const p = this.players.get(uid), t = this.players.get(target);
    if (!p || !p.alive || !t || !t.alive) return;
    const r = p.role;
    if (isMafia(r)) {
      if (isMafia(t.role)) return;
      this.night.mafia[uid] = target;
    }
    if (r === 'doctor') { if (target === this.lastHealed) return; this.night.doctor = target; }
    if (r === 'sheriff') { if (target === uid || this.night.sheriff) return; this.night.sheriff = target; p.checks.push({ id: target, mafia: isMafia(t.role) }); }
    this.broadcast();
    if (this.nightDone()) this.skipPhase();
  }

  donCheck(uid, target) {
    if (this.phase !== 'night') return;
    const p = this.players.get(uid), t = this.players.get(target);
    if (!p || p.role !== 'don' || !p.alive || !t || this.night.don) return;
    this.night.don = target;
    p.checks.push({ id: target, sheriff: t.role === 'sheriff' });
    this.broadcast();
    if (this.nightDone()) this.skipPhase();
  }

  nightDone() {
    for (const id of this.aliveIds()) {
      const r = this.roleOf(id);
      if (isMafia(r) && !this.night.mafia[id]) return false;
      if (r === 'don' && !this.night.don) return false;
      if (r === 'doctor' && !this.night.doctor) return false;
      if (r === 'sheriff' && !this.night.sheriff) return false;
    }
    return true;
  }

  endNight() {
    // Цель мафии — большинство, при равенстве решает дон
    const counts = {};
    let donPick = null;
    for (const [voter, target] of Object.entries(this.night.mafia)) {
      if (!this.players.get(voter)?.alive || !this.players.get(target)?.alive) continue;
      counts[target] = (counts[target] || 0) + 1;
      if (this.roleOf(voter) === 'don') donPick = target;
    }
    let victim = null, max = 0, tie = false;
    for (const [id, c] of Object.entries(counts)) {
      if (c > max) { max = c; victim = id; tie = false; } else if (c === max) tie = true;
    }
    if (tie) victim = donPick && counts[donPick] === max ? donPick : null;

    this.lastHealed = this.night.doctor;
    let text;
    this.journal.push({ day: this.day, type: 'night', killed: victim && victim !== this.night.doctor ? victim : null, saved: !!victim && victim === this.night.doctor,
      role: victim && victim !== this.night.doctor && this.revealRoles ? this.roleOf(victim) : null });
    if (!victim) text = 'Этой ночью мафия никого не убила.';
    else if (victim === this.night.doctor) text = 'Мафия стреляла, но доктор успел спасти жертву!';
    else {
      const p = this.players.get(victim);
      p.alive = false;
      text = `Этой ночью убит(а) ${this.hub.name(victim)}${this.revealRoles ? ' — это ' + ROLE_NAMES[p.role] : ''}.`;
    }
    this.addLog('Город просыпается. ' + text);
    if (this.checkWin()) return;
    const killed = victim && victim !== this.night.doctor ? victim : null;
    if (!killed) return this.setPhase('morning', T.morning, () => this.startDay());
    // утром убитый ночью получает последнее слово (как и выгнанный днём)
    this.setPhase('morning', T.morning, () => this.startLastWords([killed], () => this.startDay()));
  }

  checkWin() {
    const alive = this.aliveIds();
    const maf = alive.filter((id) => isMafia(this.roleOf(id))).length;
    const civ = alive.length - maf;
    let winner = null;
    if (maf === 0) winner = 'civilians';
    else if (maf >= civ) winner = 'mafia';
    if (!winner) return false;
    this.finish(winner);
    return true;
  }

  finish(winner) {
    clearTimeout(this.timer);
    this.winner = winner;
    this.status = 'ended';
    this.speaker = null;
    this.addLog(winner === 'mafia' ? 'Победила МАФИЯ!' : 'Победили МИРНЫЕ ЖИТЕЛИ!');
    const results = [];
    for (const id of this.order) {
      const p = this.players.get(id);
      const won = (winner === 'mafia') === isMafia(p.role);
      results.push({ id, won, role: p.role, alive: p.alive });
    }
    this.hub.reward(results);
    this.setPhase('ended', T.ended, () => {
      this.status = 'lobby';
      this.resetGame();
      this.addLog('Стол снова в лобби. Можно начинать новую игру.');
      this.broadcast();
      this.hub.tablesChanged();
    });
    this.hub.tablesChanged();
  }

  // ---------- что видит каждый ----------
  // ночью мафия (если включено) видит и слышит своих
  mafiaNightIds(forId) {
    if (!this.mafiaNight || this.status !== 'game' || this.phase !== 'night') return null;
    const me = this.players.get(forId);
    const ids = this.aliveIds().filter((id) => isMafia(this.roleOf(id)));
    if (this.spectators.has(forId)) return ids;
    if (!me || !me.alive || !isMafia(me.role) || ids.length < 2) return null;
    return ids;
  }

  speakers() {
    if (this.status === 'lobby') return this.order.slice();   // в лобби все общаются, пока не началась игра
    if (this.status !== 'game') return this.status === 'ended' ? this.order : [];
    if (this.phase === 'free') return this.aliveIds();
    if (this.phase === 'speech' || this.phase === 'defense') return [this.speaker];
    if (this.phase === 'lastword') return [this.eliminated];
    return [];
  }

  cams() {
    if (this.status === 'ended' || this.status === 'lobby') return this.order.slice();
    if (this.status !== 'game') return [];
    if (this.phase === 'night') return [];
    const list = this.aliveIds();
    if (this.phase === 'lastword' && this.eliminated) list.push(this.eliminated);
    return list;
  }

  view(forId) {
    const me = this.players.get(forId);
    const myRole = me && me.role;
    const reveal = (p) =>
      this.status === 'ended' || p.id === forId || (!p.alive && this.revealRoles) || (isMafia(myRole) && isMafia(p.role)) || this.spectators.has(forId);
    const players = this.order.map((id) => {
      const p = this.players.get(id);
      const u = this.hub.publicUser(id);
      return { ...u, alive: p.alive, connected: p.connected, role: this.status !== 'lobby' && reveal(p) ? p.role : null };
    });
    const v = {
      id: this.id, name: this.name, hostId: this.hostId, max: this.max, locked: !!this.password,
      status: this.status, phase: this.phase, phaseEnds: this.phaseEnds, now: Date.now(), day: this.day,
      speaker: this.speaker, eliminated: this.eliminated, players,
      speakers: this.mafiaNightIds(forId) || this.speakers(), cams: this.mafiaNightIds(forId) || this.cams(), mafiaNight: !!this.mafiaNightIds(forId), myRole, log: this.log.slice(-40), winner: this.winner,
      minPlayers: config.minPlayers, revealRoles: this.revealRoles,
      settings: { balanceMode: this.balanceMode, customBalance: this.customBalance, openVote: this.openVote, mafiaNight: this.mafiaNight, revealRoles: this.revealRoles },
      balance: this.balance(), journal: this.journal.slice(-60),
      freeSkip: this.freeSkip.size, mySkip: this.freeSkip.has(forId), skipNeed: Math.floor(this.aliveIds().length / 2) + 1,
      spectatorsCount: this.spectators.size, spectatorIds: [...this.spectators],
      spectator: !me && this.spectators.has(forId),
    };
    v.candidates = this.candidates; v.voteRound = this.voteRound;
    if (this.phase === 'vote' || this.phase === 'voteall') {
      v.myVote = this.votes[forId] || null;
      v.votedCount = Object.keys(this.votes).length;
      if (this.openVote) v.votes = { ...this.votes };   // открытое голосование: видно, кто за кого
    }
    if (this.phase === 'night' && me && me.alive) {
      if (isMafia(myRole)) {
        v.mafiaVotes = Object.fromEntries(Object.entries(this.night.mafia));
        v.myNight = this.night.mafia[forId] || null;
        if (myRole === 'don') v.donCheck = this.night.don;
      }
      if (myRole === 'doctor') { v.myNight = this.night.doctor; v.lastHealed = this.lastHealed; }
      if (myRole === 'sheriff') v.myNight = this.night.sheriff;
    }
    if (me && me.checks.length) v.checks = me.checks;
    return v;
  }

  summary() {
    return {
      id: this.id, name: this.name, count: this.count, max: this.max, status: this.status,
      locked: !!this.password, host: this.hub.name(this.hostId), hostAvatar: this.hub.publicUser(this.hostId)?.avatar || 'a1', revealRoles: this.revealRoles,
      hostVip: this.hub.isVip(this.hostId),
      hostAdmin: this.hub.isAdmin(this.hostId),
    };
  }

  addLog(text) { this.log.push({ t: Date.now(), text }); if (this.log.length > 200) this.log.shift(); }

  broadcast() {
    for (const id of this.order) this.hub.sendTo(id, { type: 'table', table: this.view(id) });
    for (const id of this.spectators) this.hub.sendTo(id, { type: 'table', table: this.view(id) });
  }

  // Каналы чата: в игре днём — общий, ночью — только мафия, мёртвые — между собой
  chatTargets(uid) {
    const r = this._chatTargets(uid);
    if (r) r.ids = [...r.ids, ...this.spectators];   // модерация видит все каналы, включая чат мафии
    return r;
  }
  _chatTargets(uid) {
    const p = this.players.get(uid);
    if (!p) return null;
    if (this.status !== 'game') return { channel: 'all', ids: this.order };
    if (!p.alive) return { channel: 'dead', ids: this.order.filter((id) => !this.players.get(id).alive) };
    if (this.phase === 'night') {
      if (!isMafia(p.role)) return null;
      return { channel: 'mafia', ids: this.order.filter((id) => isMafia(this.roleOf(id)) && this.players.get(id).alive) };
    }
    return { channel: 'all', ids: this.order };
  }
}

module.exports = { Table, ROLE_NAMES, roleSet, classicBalance, normBalance };
