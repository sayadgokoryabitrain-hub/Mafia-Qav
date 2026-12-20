// Логика одного стола: лобби → игра → итоги.
'use strict';
const config = require('./config');

const T = config.fast
  ? { roles: 3, free: 6, speech: 4, vote: 6, lastword: 3, defense: 4, night: 6, morning: 2, ended: 5, zero: 6, intro: 3 }
  : { roles: 10, free: 60, speech: 45, vote: 25, lastword: 20, defense: 30, night: 30, morning: 7, ended: 15, zero: 60, intro: 10 };   // intro — длина ролика
// время фаз, которое создатель стола может менять в настройках: [мин, макс] секунд
const TIME_LIMITS = { speech: [15, 180], free: [0, 300], night: [10, 120], vote: [10, 90] };
const SHOUT_SEC = 5;   // выкрик: 5 секунд слова вне очереди, но за него сразу предупреждение
const FOUL_PHASES = new Set(['speech', 'defense', 'lastword', 'night', 'zero']);
const FOUL_COOLDOWN = 8000;   // не чаще одного нарушения за 8 с (одна фраза = одно нарушение)
const VOTE_STEP = config.fast ? 3 : 7;   // классика: сколько секунд идёт голосование за одну кандидатуру (с ведущим — пока он не нажмёт «Дальше»)
const CLASSIC_PLAYERS = 10;              // классическая мафия: максимум 10 игроков (+ ведущий, если игра с ведущим)

// сколько длится фаза, если ведущий ушёл и игра продолжается сама
const AUTO_SEC = { intro: T.intro, zero: T.zero, roles: T.roles, free: T.free, speech: T.speech, vote: T.vote, voteall: T.vote, lastword: T.lastword, defense: T.defense, night: T.night, morning: T.morning };
const PHASE_DONE = { zero: 'договорка окончена, начинаем день', roles: 'дальше', free: 'балаган окончен', speech: 'следующая речь', defense: 'следующее оправдание', vote: 'голосование окончено',
  voteall: 'голосование окончено', lastword: 'последнее слово окончено', night: 'город просыпается', morning: 'дальше' };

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
    this.mafiaNight = true;         // ночью мафия видит друг друга по камерам (говорить ночью нельзя никому)
    this.wear = {};                 // аксессуары на камере: { uid: { slot: { id, until } } } — не сбрасываются между партиями
    this.hostMode = false;          // игра с живым ведущим: создатель стола ведёт игру и сам переключает фазы
    this.approval = false;          // вход по заявкам: создатель стола принимает или отклоняет каждого
    this.requests = new Map();      // заявки: id → { id, name, avatar, at }
    this.times = {};                // своё время фаз: { speech, free, night, vote } (пусто — стандартное)
    this.sportMode = false;         // спортивные правила: договорная ночь, стрельба вслепую, фолы, чат закрыт во время игры
    this.gameType = 'city';         // 'classic' — классическая мафия (кандидатуры в речи, голосование по очереди) | 'city' — городская (голос за любого)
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
    this.candidates = null;    // игроки с ничьей (за них идёт оправдание и переголосование); в классике — выставленные кандидатуры
    this.nominees = [];        // классика: кого выставили в речах этого дня (по порядку)
    this.nominatedBy = {};     // классика: кто кого выставил (в одной речи — одна кандидатура)
    this.voteFor = null;       // классика: за чью кандидатуру голосуют прямо сейчас
    this.voteQueue = [];       // классика: чьи кандидатуры ещё впереди
    this.defenseQueue = [];
    this.lastQueue = [];       // кто ещё должен сказать последнее слово
    this.lastAfter = null;
    this.freeSkip = new Set();
    this.journal = [];
    this.hjournal = [];   // журнал ведущего: все ходы по порядку (видит только ведущий)
    this.night = { mafia: {}, doctor: null, sheriff: null, don: null };
    this.lastHealed = null;
    this.log = [];
    this.winner = null;
    this.modId = null;         // ведущий текущей партии (только в режиме «с ведущим»)
    this.fouls = {};           // нарушения: разговор не в свою очередь (1–2 предупреждения, 3 — речь −50%, 4 — вон из игры)
    this.foulAt = {};
    this.speechCut = new Set();  // у кого следующая речь короче вдвое
    this.shoutUntil = {};      // выкрик: до какого времени у игрока законное слово
    for (const p of this.players.values()) {
      p.alive = true; p.role = null; p.checks = [];
    }
  }

  // ---------- игроки ----------
  get count() { return this.order.length; }
  // мест для игроков: в классике не больше 10; ведущий сидит в центре и место игрока не занимает
  playerCap() { return this.gameType === 'classic' ? Math.min(CLASSIC_PLAYERS, this.max) : this.max; }
  capacity() { return this.playerCap() + (this.hostMode ? 1 : 0); }
  isFull() { return this.count >= this.capacity(); }
  // номер игрока за столом: ведущий номера не имеет, нумерация идёт без него (второй игрок становится №1 и т.д.)
  seatSkip() { return this.status === 'lobby' ? (this.hostMode ? this.hostId : null) : this.modId; }
  num(id) { const i = this.order.filter((x) => x !== this.seatSkip()).indexOf(id); return i < 0 ? 0 : i + 1; }
  // запись в журнал ведущего
  hl(text, kind = '') { (this.hjournal = this.hjournal || []).push({ day: this.day, phase: this.phase, kind, text, t: Date.now() }); if (this.hjournal.length > 400) this.hjournal.shift(); }
  nm(id) { const n = this.num(id); return (n ? '№' + n + ' ' : '') + this.hub.name(id); }
  aliveIds() { return this.order.filter((id) => id !== this.modId && this.players.get(id).alive); }
  // кто получает роль: все за столом, кроме ведущего
  gameIds() { return this.hostMode ? this.order.filter((id) => id !== this.hostId) : this.order.slice(); }
  // роли и ночь видят только наблюдатели — владелец проекта и главный администратор; остальная модерация — как обычный зритель
  seesAll(id) { return this.spectators.has(id) && !!(this.hub.seesRoles && this.hub.seesRoles(id)); }
  isMod(id) { return !!this.modId && id === this.modId; }
  roleOf(id) { const p = this.players.get(id); return p && p.role; }

  addPlayer(uid) {
    if (this.players.has(uid)) { this.players.get(uid).connected = true; clearTimeout(this.players.get(uid).dropTimer); return true; }
    if (this.status !== 'lobby') return false;
    if (this.isFull()) return false;
    this.players.set(uid, { id: uid, alive: true, role: null, connected: true, checks: [] });
    this.order.push(uid);
    this.addLog(`${this.hub.name(uid)} сел за стол`);
    return true;
  }

  removePlayer(uid) {
    const p = this.players.get(uid);
    if (!p) return;
    clearTimeout(p.dropTimer);
    delete this.wear[uid];
    if (this.status === 'game' && this.isMod(uid)) {   // ведущий ушёл — дальше игра идёт сама, по таймерам
      this.modId = null;
      this.addLog('Ведущий вышел — дальше игра идёт автоматически.');
      if (this.nextFn && this.phase && AUTO_SEC[this.phase]) this.setPhase(this.phase, ({ free: this.sec('free'), speech: this.sec('speech'), vote: this.sec('vote'), voteall: this.sec('vote'), night: this.sec('night') })[this.phase] || AUTO_SEC[this.phase], this.nextFn);
    } else if (this.status === 'game' && p.alive) {
      p.alive = false;
      this.addLog(`${this.hub.name(uid)} покинул игру${this.revealRoles ? ' (' + ROLE_NAMES[p.role] + ')' : ''}`);
      if (this.checkWin()) return this.finishAfterLeave(uid);
      if (this.speaker === uid && (this.phase === 'speech' || this.phase === 'defense')) this.skipPhase();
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
    if (this.hostId === uid && this.order.length) this.hostId = this.newHost();
    // все оставшиеся уже проголосовали / сделали ночные ходы — не ждём таймер
    if (this.status === 'game' && (this.phase === 'vote' || this.phase === 'voteall') && Object.keys(this.votes).filter((id) => this.players.get(id)?.alive).length >= this.aliveIds().length) return this.skipPhase();
    if (this.status === 'game' && this.phase === 'night' && !this.modId && this.nightDone()) return this.skipPhase();
    this.broadcast();
  }
  newHost() { return this.order.find((id) => !(this.hub.isBot && this.hub.isBot(id))) || this.order[0]; }   // хозяином стола не может стать бот

  finishAfterLeave(uid) {
    this.players.delete(uid);
    this.order = this.order.filter((x) => x !== uid);
    if (this.hostId === uid && this.order.length) this.hostId = this.newHost();
    this.broadcast();
  }

  // Потеря связи: в лобби ждём 15 с, в игре 45 с
  disconnected(uid) {
    const p = this.players.get(uid);
    if (!p) return;
    p.connected = false;
    clearTimeout(p.dropTimer);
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
    const gids = this.gameIds();
    if (gids.length < config.minPlayers) return `Нужно минимум ${config.minPlayers} игрока${this.hostMode ? ' (не считая ведущего)' : ''}`;
    const tired = gids.filter((id) => !this.hub.energyOk(id));
    if (tired.length) return `Нет энергии у игроков: ${tired.map((id) => this.hub.name(id)).join(', ')}. Пусть пополнят или подождут`;
    this.resetGame();
    this.status = 'game';
    this.modId = this.hostMode ? this.hostId : null;

    // Раздача ролей с учётом карт ролей из магазина (ведущий роль не получает)
    const roles = roleSet(gids.length, this.balance());
    const ids = shuffle([...gids]);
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

    for (const uid of gids) this.hub.spendEnergy(uid);   // каждая партия — 1 энергия (у Premium не тратится)
    this.addLog(`Игра началась! Игроков: ${gids.length}${this.modId ? ' · ведущий — ' + this.hub.name(this.modId) : ''}`);
    // сначала у всех играет интро-ролик («Добро пожаловать в наш город»), потом раздача карт
    this.setPhase('intro', T.intro, () => this.setPhase('roles', T.roles, () => this.startZeroNight()));   // договорка — и в обычных, и в спортивных правилах (при одной мафии пропускается)
    this.hub.tablesChanged();
    return null;
  }

  sec(k) { return this.times[k] !== undefined ? this.times[k] : T[k]; }
  setTimes(t) {   // проверяем границы, чтобы нельзя было поставить 0 секунд на речь или час на ночь
    for (const [k, [lo, hi]] of Object.entries(TIME_LIMITS)) {
      if (t[k] === undefined || t[k] === null || t[k] === '') continue;
      const v = Math.round(Number(t[k]));
      if (Number.isFinite(v)) this.times[k] = Math.max(lo, Math.min(hi, v));
    }
  }

  balance() { const n = this.status === 'game' ? this.playerCount() : this.gameIds().length; return this.balanceMode === 'custom' ? normBalance(this.customBalance, n) : classicBalance(n); }
  playerCount() { return this.order.filter((id) => id !== this.modId).length; }

  setPhase(name, seconds, next) {
    clearTimeout(this.timer);
    this.phase = name;
    this.phaseEnds = Date.now() + seconds * 1000;
    this.nextFn = next;
    // с ведущим фазы не идут по таймеру: ведущий сам нажимает «Дальше» (итоги партии — как обычно)
    if (this.modId && name !== 'ended' && name !== 'intro') this.phaseEnds = 0;   // ролик идёт по времени и с ведущим
    else this.timer = setTimeout(() => next(), seconds * 1000);
    this.broadcast();
  }

  // ---------- ведущий ----------
  hostNext(uid) {
    if (this.status !== 'game' || !this.isMod(uid)) return;
    this.addLog(`Ведущий: ${this.gameType === 'classic' && this.phase === 'vote' && this.voteFor ? 'следующая кандидатура' : PHASE_DONE[this.phase] || 'дальше'}`);
    this.skipPhase();
  }
  // ведущий выводит игрока из игры (нарушение правил). Это не голосование — последнего слова нет
  hostKill(uid, target) {
    if (this.status !== 'game' || !this.isMod(uid) || this.isMod(target)) return;
    const p = this.players.get(target);
    if (!p || !p.alive) return;
    p.alive = false;
    this.addLog(`Ведущий выводит из игры ${this.hub.name(target)}${this.revealRoles ? ' — это ' + ROLE_NAMES[p.role] : ''}.`);
    if (this.checkWin()) return;
    if (this.speaker === target && (this.phase === 'speech' || this.phase === 'defense')) return this.skipPhase();
    this.broadcast();
  }

  skipPhase() { // досрочное завершение фазы
    if (this.nextFn) { clearTimeout(this.timer); const f = this.nextFn; this.nextFn = null; f(); }
  }

  // Договорная ночь: мафия видит друг друга по камерам и жестами договаривается, кого убирать в какую ночь. Никто не умирает
  startZeroNight() {
    if (this.aliveIds().filter((id) => isMafia(this.roleOf(id))).length < 2) return this.startDay();   // мафия одна — договариваться не с кем
    this.addLog('Договорная ночь. Мафия открывает глаза и молча договаривается. Остальные спят.');
    this.setPhase('zero', T.zero, () => { this.addLog('Мафия засыпает.'); this.startDay(); });
  }

  // ---------- нарушения ----------
  // by: 'auto' — микрофон заметил речь не в свою очередь; 'host' — предупреждение от ведущего
  foul(target, by = 'auto') {
    if (this.status !== 'game' || this.isMod(target)) return;
    const p = this.players.get(target);
    if (!p || !p.alive) return;
    if (by === 'auto') {
      if (!this.sportMode || this.modId || this.speakers().includes(target)) return;   // с ведущим фолы даёт только он
      if (!FOUL_PHASES.has(this.phase)) return;   // считаем только во время чужой речи и ночью (не при раздаче, голосовании, утром)
      if (Date.now() - (this.foulAt[target] || 0) < FOUL_COOLDOWN) return;
    }
    this.foulAt[target] = Date.now();
    const n = (this.fouls[target] = (this.fouls[target] || 0) + 1);
    const who = this.hub.name(target);
    if (n <= 2) this.addLog(by === 'shout' ? `⚠️ ${who}: выкрик — предупреждение ${n} из 2.` : `⚠️ ${who}: предупреждение ${n} из 2 — нельзя говорить не в свою очередь.`);
    else if (n === 3) { this.speechCut.add(target); this.addLog(`⚠️ ${who}: третье нарушение — следующая речь короче вдвое.`); }
    else {
      p.alive = false;
      this.addLog(`⛔ ${who} удалён из игры: четвёртое нарушение${this.revealRoles ? ' (' + ROLE_NAMES[p.role] + ')' : ''}.`);
      if (this.checkWin()) return;   // последний мафиози удалён — мирные побеждают
      if ((this.phase === 'speech' || this.phase === 'defense') && this.speaker === target) return this.skipPhase();
    }
    if (by === 'shout' && n <= 3) return this.broadcast();   // за выкрик уведомление не нужно — игрок сам нажал кнопку
    this.hub.sendTo(target, { type: 'notice', text: n <= 2 ? `Предупреждение ${n} из 2: не говори, когда не твоя очередь.` : n === 3 ? 'Третье нарушение: твоя следующая речь будет короче вдвое. Четвёртое — удаление из игры.' : 'Ты удалён из игры за четыре нарушения.' });
    this.broadcast();
  }
  // ---------- аксессуары на камере ----------
  putOn(uid, item, minutes) {
    if (!this.players.has(uid)) return false;
    (this.wear[uid] = this.wear[uid] || {})[item.slot] = { id: item.id, until: Date.now() + minutes * 60000 };
    this.broadcast();
    setTimeout(() => this.broadcast(), minutes * 60000 + 500);   // время вышло — снимаем у всех на экране
    return true;
  }
  takeOff(uid, slot) { if (this.wear[uid] && this.wear[uid][slot]) { delete this.wear[uid][slot]; this.broadcast(); } }

  // ---------- выкрик ----------
  shouting(uid) { return (this.shoutUntil[uid] || 0) > Date.now() && (this.phase === 'speech' || this.phase === 'defense'); }
  shout(uid) {
    if (this.status !== 'game' || !(this.phase === 'speech' || this.phase === 'defense') || this.isMod(uid)) return;
    const p = this.players.get(uid);
    if (!p || !p.alive || this.speaker === uid || this.shouting(uid)) return;
    this.foul(uid, 'shout');   // выкрик стоит предупреждения (3-е — речь короче, 4-е — удаление)
    if (!p.alive || this.status !== 'game') return;   // четвёртое нарушение — выкрика уже не будет
    this.shoutUntil[uid] = Date.now() + SHOUT_SEC * 1000;
    this.addLog(`📣 ${this.hub.name(uid)} берёт выкрик (${SHOUT_SEC} с).`);
    this.broadcast();
    setTimeout(() => { if (this.status === 'game') this.broadcast(); }, SHOUT_SEC * 1000 + 50);   // время вышло — микрофон снова по очереди
  }

  hostFoul(uid, target) { if (this.isMod(uid)) this.foul(target, 'host'); }

  startDay() {
    this.hl(`День ${this.day + 1}`, 'head');
    this.day += 1;
    this.freeSkip = new Set();
    this.nominees = []; this.nominatedBy = {};
    this.addLog(`День ${this.day}. Балаган — говорят все!`);
    if (!this.sec('free')) { this.addLog('Балаган отключён создателем стола'); return this.startSpeeches(); }
    this.setPhase('free', this.sec('free'), () => this.startSpeeches());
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
        const t = this.speechCut.delete(id) ? Math.ceil(this.sec('speech') / 2) : this.sec('speech');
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
    if (this.freeSkip.size >= need && !this.modId) { this.addLog('Балаган пропущен по голосованию'); this.skipPhase(); }
    else this.broadcast();
  }

  pass(uid) { // «Пас» — закончить речь раньше
    if ((this.phase === 'speech' || this.phase === 'defense') && this.speaker === uid) this.skipPhase();
    else if (this.phase === 'lastword' && this.eliminated === uid) this.skipPhase();
  }

  // Классика: во время своей речи игрок выставляет кандидатуру («Прошу принять кандидатуру №3»).
  // Ведущий может выставить её за говорящего. В одной речи — одна кандидатура, забрать её нельзя
  nominate(uid, target) {
    if (this.status !== 'game' || this.gameType !== 'classic' || this.phase !== 'speech' || !this.speaker) return;
    const byMod = this.isMod(uid);
    const by = byMod ? this.speaker : uid;
    if (by !== this.speaker) return;
    const toast = (text) => this.hub.sendTo(uid, { type: 'toast', text });
    if (this.nominatedBy[by]) return toast('В одной речи можно выставить только одну кандидатуру');
    const t = this.players.get(target);
    if (!t || !t.alive || this.isMod(target) || target === by) return;
    if (this.nominees.includes(target)) return toast('Этот игрок уже выставлен');
    this.nominatedBy[by] = target;
    this.nominees.push(target);
    this.addLog(`🗳 ${this.nm(by)} выставляет кандидатуру ${this.nm(target)}${byMod ? ' (ведущий)' : ''}.`);
    this.hl(`🗳 ${this.nm(by)} выставил ${this.nm(target)}`, 'nom');
    this.broadcast();
  }

  // Классика: голосуем по очереди за каждую кандидатуру — «Кто за то, чтобы стол покинул №1?»
  // У каждого один голос. Кто не проголосовал — его голос уходит за последнюю кандидатуру
  nextVoteCandidate() {
    this.voteQueue = this.voteQueue.filter((id) => this.players.get(id)?.alive);
    if (!this.voteQueue.length) { this.voteFor = null; return this.endVote(); }
    const id = this.voteQueue.shift();
    if (!this.voteQueue.length) {   // последняя кандидатура
      const rest = this.aliveIds().filter((v) => !this.votes[v]);
      for (const v of rest) this.votes[v] = id;
      this.addLog(`Последняя кандидатура — ${this.nm(id)}: ${rest.length ? 'все, кто ещё не голосовал (' + rest.length + '), голосуют за неё' : 'все уже проголосовали'}.`);
      this.voteFor = null;
      return this.endVote();
    }
    this.voteFor = id;
    this.addLog(`Кто за то, чтобы стол покинул ${this.nm(id)}?`);
    this.setPhase('vote', VOTE_STEP, () => this.nextVoteCandidate());
  }

  // round 1 — обычное голосование; 2 — переголосование только между игроками с ничьей; 3 — «выгнать всех или оставить всех»
  startVote(round = 1, candidates = null) {
    this.votes = {};
    this.voteRound = round;
    this.voteFor = null; this.voteQueue = [];
    if (this.gameType === 'classic' && round === 1) {
      const noms = this.nominees.filter((id) => this.players.get(id)?.alive);
      if (!noms.length) {
        this.candidates = null;
        this.addLog('Кандидатур нет — голосования не будет.');
        return this.startNight();
      }
      if (noms.length === 1) {
        this.candidates = null;
        if (this.day === 1) {   // правило классики: в первый день одну кандидатуру не голосуют
          this.addLog(`Выставлена одна кандидатура (${this.nm(noms[0])}). В первый день голосование не проводится.`);
          return this.startNight();
        }
        this.addLog(`Единственная кандидатура — ${this.nm(noms[0])} покидает стол.`);
        this.journal.push({ day: this.day, type: 'vote', round: 1, votes: [], out: noms[0], single: true, role: this.revealRoles ? this.roleOf(noms[0]) : null });
        return this.eliminate([noms[0]]);
      }
      candidates = noms;
    }
    if (candidates) candidates = candidates.filter((id) => this.players.get(id)?.alive);
    if (round > 1 && (!candidates || candidates.length < 2)) {   // кто-то из ничьей ушёл — решать нечего
      this.candidates = null;
      this.addLog('Город никого не выгнал.');
      return this.startNight();
    }
    this.candidates = candidates;
    const names = candidates ? candidates.map((id) => this.hub.name(id)).join(', ') : '';
    if (this.gameType === 'classic' && round <= 2) {   // классика: по очереди за каждую кандидатуру
      this.addLog(`${round === 1 ? 'Голосование' : 'Переголосование'}. Кандидатуры: ${candidates.map((id) => this.nm(id)).join(', ')}`);
      this.voteQueue = candidates.slice();
      return this.nextVoteCandidate();
    }
    if (round === 1) { this.addLog('Голосование'); return this.setPhase('vote', this.sec('vote'), () => this.endVote()); }
    if (round === 2) { this.addLog(`Переголосование: ${names}`); return this.setPhase('vote', this.sec('vote'), () => this.endVote()); }
    this.addLog(`Снова ничья: ${names}. Выгнать их или оставить?`);
    this.setPhase('voteall', this.sec('vote'), () => this.endVoteAll());
  }

  vote(uid, target) {
    const p = this.players.get(uid);
    if (!p || !p.alive || this.isMod(uid) || this.isMod(target)) return;
    if (this.phase === 'vote' && this.gameType === 'classic' && this.voteFor) {
      if (this.votes[uid] || target !== this.voteFor) return;   // голос один и окончательный — только за текущую кандидатуру
      this.votes[uid] = target;
      if (this.aliveIds().every((id) => this.votes[id])) {   // проголосовали все — дальше ждать нечего
        clearTimeout(this.timer); this.nextFn = null;
        this.voteFor = null; this.voteQueue = [];
        return this.endVote();
      }
      return this.broadcast();
    }
    if (this.phase === 'voteall') {
      if (target !== 'all' && target !== 'none') return;
    } else if (this.phase === 'vote') {
      const t = this.players.get(target);
      if (target !== 'skip' && (!t || !t.alive || target === uid)) return;
      if (target !== 'skip' && this.candidates && !this.candidates.includes(target)) return;   // переголосование — только за игроков с ничьей
    } else return;
    this.votes[uid] = target;
    if (Object.keys(this.votes).filter((id) => this.players.get(id)?.alive).length >= this.aliveIds().length) this.skipPhase();   // все проголосовали — сразу итог (и с ведущим тоже)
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
    this.hl('🗳 Голосование: ' + voteList.map(([a, b]) => `${this.nm(a)} → ${b === 'skip' ? 'воздержался' : b === 'all' ? 'всех' : b === 'none' ? 'никого' : b ? this.nm(b) : '—'}`).join('; '), 'vote');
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
        return this.setPhase('defense', this.speechCut.delete(id) ? Math.ceil(T.defense / 2) : T.defense, () => this.nextDefender());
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
    this.hl(`Ночь ${this.day}`, 'head');
    this.setPhase('night', this.sec('night'), () => this.endNight());
  }

  nightAction(uid, target) {
    if (this.phase !== 'night') return;
    const p = this.players.get(uid), t = this.players.get(target);
    if (!p || !p.alive || !t || !t.alive || this.isMod(uid) || this.isMod(target)) return;
    const r = p.role;
    if (isMafia(r)) {
      if (isMafia(t.role)) return;
      if (this.sportMode && this.night.mafia[uid]) return;   // выстрел один и без права передумать
      if (this.night.mafia[uid] !== target) this.hl(`🔫 ${r === 'don' ? 'Дон' : 'Мафия'} ${this.nm(uid)} → ${this.nm(target)}`, 'mafia');
      this.night.mafia[uid] = target;
    }
    if (r === 'doctor') { if (target === this.lastHealed) return; if (this.night.doctor !== target) this.hl(`💉 Доктор ${this.nm(uid)} лечит ${this.nm(target)}`, 'doctor'); this.night.doctor = target; }
    if (r === 'sheriff') { if (target === uid || this.night.sheriff) return; this.night.sheriff = target; p.checks.push({ id: target, mafia: isMafia(t.role) }); this.hl(`🔍 Шериф ${this.nm(uid)} проверил ${this.nm(target)} — ${isMafia(t.role) ? 'МАФИЯ' : 'мирный'}`, 'sheriff'); }
    this.broadcast();
    if (this.nightDone() && !this.modId) this.skipPhase();
  }

  donCheck(uid, target) {
    if (this.phase !== 'night') return;
    const p = this.players.get(uid), t = this.players.get(target);
    if (!p || p.role !== 'don' || !p.alive || !t || this.isMod(target) || this.night.don) return;
    if (this.sportMode && !this.night.mafia[uid]) return;   // сначала выстрел, потом поиск шерифа
    this.night.don = target;
    p.checks.push({ id: target, sheriff: t.role === 'sheriff' });
    this.hl(`🎩 Дон ${this.nm(uid)} проверил ${this.nm(target)} — ${t.role === 'sheriff' ? 'ШЕРИФ' : 'не шериф'}`, 'don');
    this.broadcast();
    if (this.nightDone() && !this.modId) this.skipPhase();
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
    let miss = false;
    if (this.sportMode) {   // стрельба: все живые мафиози должны выстрелить в одного и того же, иначе промах
      const shooters = this.aliveIds().filter((id) => isMafia(this.roleOf(id)));
      const shots = shooters.map((id) => this.night.mafia[id]);
      const same = shots.length && shots.every((x) => x && x === shots[0]) && this.players.get(shots[0])?.alive;
      victim = same ? shots[0] : null;
      miss = !same && shots.some(Boolean);
    }

    this.lastHealed = this.night.doctor;
    let text;
    this.journal.push({ day: this.day, type: 'night', miss, killed: victim && victim !== this.night.doctor ? victim : null, saved: !!victim && victim === this.night.doctor,
      role: victim && victim !== this.night.doctor && this.revealRoles ? this.roleOf(victim) : null });
    if (!victim) text = miss ? 'Мафия промахнулась — этой ночью никто не убит.' : 'Этой ночью мафия никого не убила.';
    else if (victim === this.night.doctor) text = 'Мафия стреляла, но доктор успел спасти жертву!';
    else {
      const p = this.players.get(victim);
      p.alive = false;
      text = `Этой ночью убит(а) ${this.hub.name(victim)}${this.revealRoles ? ' — это ' + ROLE_NAMES[p.role] : ''}.`;
    }
    this.addLog('Город просыпается. ' + text);
    this.hl('☀️ ' + text, 'result');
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
      if (this.isMod(id)) continue;   // ведущий не выигрывает и не проигрывает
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
  // ночью мафия видит своих по камерам (если включено), в договорку — всегда; звука нет
  mafiaNightIds(forId) {
    if (this.status !== 'game') return null;
    if (this.phase === 'zero') {   // договорная ночь: мафия видит своих (молча), остальные — никого
      const ids = this.aliveIds().filter((id) => isMafia(this.roleOf(id)));
      const me = this.players.get(forId);
      return this.seesAll(forId) || this.isMod(forId) || (me && isMafia(me.role)) ? ids : [];
    }
    if (this.sportMode || !this.mafiaNight || this.phase !== 'night') return null;   // в спортивной ночи мафия друг друга не видит
    const me = this.players.get(forId);
    const ids = this.aliveIds().filter((id) => isMafia(this.roleOf(id)));
    if (this.spectators.has(forId)) return this.seesAll(forId) ? ids : null;
    if (!me || !me.alive || !isMafia(me.role) || ids.length < 2) return null;
    return ids;
  }

  // ведущего во время игры всегда видно и слышно (в том числе ночью — он объявляет фазы)
  withMod(list) { return this.modId && this.status === 'game' && !list.includes(this.modId) ? [...list, this.modId] : list; }

  // После балагана микрофон открыт только у того, чья речь (и у взявшего выкрик) — и в обычных, и в спортивных правилах
  openMics() { return this.speakers(); }

  speakers() {
    if (this.status === 'lobby') return this.order.slice();   // в лобби все общаются, пока не началась игра
    if (this.status !== 'game') return this.status === 'ended' ? this.order : [];
    if (this.phase === 'free') return this.aliveIds();
    if (this.phase === 'speech' || this.phase === 'defense') return [this.speaker, ...this.aliveIds().filter((id) => id !== this.speaker && this.shouting(id))];   // + те, кто взял выкрик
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
      this.status === 'ended' || p.id === forId || (!p.alive && this.revealRoles) || (isMafia(myRole) && isMafia(p.role)) || this.seesAll(forId) || this.isMod(forId);
    const players = this.order.map((id) => {
      const p = this.players.get(id);
      const u = this.hub.publicUser(id);
      const w = this.wear[id] ? Object.values(this.wear[id]).filter((x) => x.until > Date.now()).map((x) => x.id) : [];
      return { ...u, wear: w, alive: p.alive, connected: p.connected, role: this.status !== 'lobby' && reveal(p) ? p.role : null, mod: this.isMod(id) };
    });
    const v = {
      id: this.id, name: this.name, hostId: this.hostId, max: this.capacity(), locked: !!this.password, skin: this.skin || 'classic',
      gameType: this.gameType, nominees: this.nominees, nominatedBy: this.nominatedBy, voteFor: this.voteFor, voteLeft: this.voteQueue.length,
      status: this.status, phase: this.phase, phaseEnds: this.phaseEnds, now: Date.now(), day: this.day,
      speaker: this.speaker, eliminated: this.eliminated, players,
      speakers: this.withMod(this.openMics()),   // ночью и в договорку микрофоны закрыты у всех — мафия договаривается только жестами
      floor: this.withMod(this.speakers()), /* у кого законное слово — по нему считаются нарушения */ cams: this.withMod(this.mafiaNightIds(forId) || this.cams()), mafiaNight: !!(this.mafiaNightIds(forId) || []).length, myRole, log: this.log.slice(-40), winner: this.winner,
      minPlayers: config.minPlayers, revealRoles: this.revealRoles,
      settings: { balanceMode: this.balanceMode, customBalance: this.customBalance, openVote: this.openVote, mafiaNight: this.mafiaNight, revealRoles: this.revealRoles, hostMode: this.hostMode, sportMode: this.sportMode, gameType: this.gameType,
        times: { speech: this.sec('speech'), free: this.sec('free'), night: this.sec('night'), vote: this.sec('vote') } },
      hostMode: this.hostMode, sportMode: this.sportMode, modId: this.modId, fouls: this.fouls, myFouls: this.fouls[forId] || 0, shoutEnds: this.shouting(forId) ? this.shoutUntil[forId] : 0, shouters: this.aliveIds().filter((id) => this.shouting(id)), speechCut: this.speechCut.has(forId), isMod: this.isMod(forId), alive: this.aliveIds().length,
      balance: this.balance(), journal: this.journal.slice(-60),
      hostJournal: this.isMod(forId) || this.seesAll(forId) ? (this.hjournal || []).slice(-200) : null,
      approval: this.approval, requests: forId === this.hostId && this.status === 'lobby' ? [...this.requests.values()] : [],
      freeSkip: this.freeSkip.size, mySkip: this.freeSkip.has(forId), skipNeed: Math.floor(this.aliveIds().length / 2) + 1,
      spectatorsCount: this.spectators.size, spectatorIds: [...this.spectators],
      spectator: !me && this.spectators.has(forId), seesRoles: this.seesAll(forId),
    };
    v.candidates = this.candidates; v.voteRound = this.voteRound;
    if (this.phase === 'vote' || this.phase === 'voteall') {
      v.myVote = this.votes[forId] || null;
      v.votedCount = Object.keys(this.votes).length;
      if (this.openVote || this.isMod(forId)) v.votes = { ...this.votes };   // открытое голосование: видно, кто за кого (ведущему — всегда)
    }
    if (this.phase === 'night' && me && me.alive) {
      if (isMafia(myRole)) {
        v.mafiaVotes = this.sportMode ? (this.night.mafia[forId] ? { [forId]: this.night.mafia[forId] } : {}) : Object.fromEntries(Object.entries(this.night.mafia));   // вслепую: только свой выстрел
        v.myNight = this.night.mafia[forId] || null;
        if (myRole === 'don') v.donCheck = this.night.don;
      }
      if (myRole === 'doctor') { v.myNight = this.night.doctor; v.lastHealed = this.lastHealed; }
      if (myRole === 'sheriff') v.myNight = this.night.sheriff;
    }
    if (this.phase === 'night' && this.isMod(forId)) {   // ведущий видит все ночные ходы
      v.mafiaVotes = { ...this.night.mafia };
      v.hostNight = { doctor: this.night.doctor, sheriff: this.night.sheriff, don: this.night.don, done: this.nightDone(), lastHealed: this.lastHealed };
    }
    if (me && me.checks.length) v.checks = me.checks;
    return v;
  }

  summary() {
    return {
      id: this.id, name: this.name, count: this.count, max: this.capacity(), status: this.status, gameType: this.gameType,
      locked: !!this.password, host: this.hub.name(this.hostId), hostAvatar: this.hub.publicUser(this.hostId)?.avatar || 'a1', revealRoles: this.revealRoles,
      hostVip: this.hub.isVip(this.hostId), hostMode: this.hostMode, sportMode: this.sportMode, approval: this.approval,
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
    if (r) r.ids = [...r.ids, ...this.spectators, ...(this.modId && !r.ids.includes(this.modId) ? [this.modId] : [])];   // модерация и ведущий видят все каналы, включая чат мафии
    return r;
  }
  _chatTargets(uid) {
    const p = this.players.get(uid);
    if (!p) return null;
    if (this.status === 'game') return null;   // во время игры чат закрыт для всех: игроков, выбывших, ведущего, администрации
    return { channel: 'all', ids: this.order };
  }
}

module.exports = { CLASSIC_PLAYERS, TIME_LIMITS, Table, ROLE_NAMES, roleSet, classicBalance, normBalance };
