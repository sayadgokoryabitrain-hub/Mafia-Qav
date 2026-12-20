// Mafia QAV — «Дурак» (подкидной / переводной), 2–4 игрока, 36 карт
'use strict';

const RANKS = ['6', '7', '8', '9', 'T', 'J', 'Q', 'K', 'A'];
const SUITS = ['S', 'C', 'D', 'H'];
const rv = (c) => RANKS.indexOf(c[0]);
const suit = (c) => c[1];
const T_MOVE = 30000;      // время на ход
const T_ROUND_END = 15000; // время подкинуть / нажать «Бито», когда всё отбито
const T_TAKE = 10000;      // время подкинуть, когда защитник берёт
const T_AWAY = 5000;       // если игрок отключился — ход за него быстрее

function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

class DurakTable {
  constructor({ id, name, hostId, max, media, transfer, hub }) {
    this.id = id; this.name = name; this.hostId = hostId;
    this.max = Math.max(2, Math.min(4, max || 4));
    this.media = !!media;        // с камерами и голосом или тихий стол
    this.transfer = !!transfer;  // переводной
    this.hub = hub;
    this.order = [];             // места за столом
    this.connected = new Set();
    this.chat = [];
    this.log = [];
    this.clowns = new Set();     // у кого колпак дурака (до следующей игры)
    this.reset();
    this.status = 'lobby';
  }

  get count() { return this.order.length; }
  reset() {
    this.deck = []; this.trump = null; this.trumpCard = null;
    this.hands = new Map(); this.table = []; this.out = []; this.durak = null;
    this.attacker = null; this.defender = null; this.passed = new Set(); this.taking = false; this.limit = 6; this.discard = 0; this.firstRound = true; this.shown = new Set();
    this.deadline = 0; clearTimeout(this.timer); this.timer = null; this.lastAction = null;
  }

  addPlayer(uid) {
    if (this.order.includes(uid)) { this.connected.add(uid); return null; }
    if (this.status !== 'lobby') return 'Игра уже идёт';
    if (this.count >= this.max) return 'Стол заполнен';
    this.order.push(uid); this.connected.add(uid);
    this.addLog(`${this.hub.name(uid)} сел(а) за стол`);
    return null;
  }

  removePlayer(uid) {
    if (!this.order.includes(uid)) return;
    this.connected.delete(uid);
    if (this.status === 'game' && this.active().includes(uid)) {
      // вышел посреди партии — он дурак, если ещё с картами
      this.addLog(`${this.hub.name(uid)} покинул(а) игру`);
      this.order = this.order.filter((x) => x !== uid);
      this.hands.delete(uid);
      if (this.active().length <= 1) return this.finish(uid);
      this.passed.delete(uid);
      if (this.attacker === uid || this.defender === uid) { this.table = []; this.passed.clear(); this.taking = false; this.newRound(this.nextActive(uid, true)); this.broadcast(); return; }
      this.afterMove(); return;   // ушёл подкидывающий — проверяем, не пора ли «Бито», и перезапускаем таймер хода
    }
    this.order = this.order.filter((x) => x !== uid);
    if (this.hostId === uid && this.order.length) this.hostId = this.order[0];
    this.addLog(`${this.hub.name(uid)} вышел(ла)`);
    this.broadcast();
  }
  disconnected(uid) { this.connected.delete(uid); if (this.status === 'game') this.afterMove(); else this.broadcast(); }

  addLog(text) { this.log.push({ t: Date.now(), text }); if (this.log.length > 60) this.log.shift(); }

  // ---------- игра ----------
  active() { return this.order.filter((id) => !this.out.includes(id) && this.hands.has(id)); }
  nextActive(from, includeFromIfGone) {
    const act = this.active(); if (!act.length) return null;
    const seats = this.order.length ? this.order : act;
    let i = seats.indexOf(from);
    for (let k = 1; k <= seats.length; k++) { const id = seats[(i + k) % seats.length]; if (act.includes(id)) return id; }
    return act[0];
  }

  start(uid) {
    if (this.status !== 'lobby') return 'Игра уже идёт';
    if (uid !== this.hostId) return 'Начать может только создатель стола';
    if (this.count < 2) return 'Нужно минимум 2 игрока';
    const tired = this.order.filter((id) => !this.hub.energyOk(id));
    if (tired.length) return `Нет энергии у игроков: ${tired.map((id) => this.hub.name(id)).join(', ')}`;
    this.reset();
    this.clowns.clear();
    const deck = [];
    for (const s of SUITS) for (const r of RANKS) deck.push(r + s);
    shuffle(deck);
    this.trumpCard = deck[0]; this.trump = suit(deck[0]);   // козырь — нижняя карта колоды
    this.deck = deck;
    for (const id of this.order) this.hands.set(id, []);
    for (let k = 0; k < 6; k++) for (const id of this.order) this.hands.get(id).push(this.deck.pop());
    for (const id of this.order) this.sortHand(id);
    // первым ходит тот, у кого младший козырь
    // первая партия: первым ходит тот, у кого младший козырь;
    // следующие партии: ходят «под дурака» — первым ходит игрок перед прошлым дураком, дурак отбивается
    let first = null, low = 99;
    const lastFool = this.lastDurak && this.order.includes(this.lastDurak) ? this.lastDurak : null;
    if (lastFool) { const i = this.order.indexOf(lastFool); first = this.order[(i - 1 + this.order.length) % this.order.length]; }
    else {
      for (const id of this.order) for (const c of this.hands.get(id)) if (suit(c) === this.trump && rv(c) < low) { low = rv(c); first = id; }
      if (!first) first = this.order[Math.floor(Math.random() * this.order.length)];
    }
    this.status = 'game';
    for (const id of this.order) this.hub.spendEnergy(id);
    this.addLog(`Игра началась! Козырь — ${({ T: '10' })[this.trumpCard[0]] || this.trumpCard[0]}${({ S: '♠', C: '♣', D: '♦', H: '♥' })[this.trumpCard[1]]}`);
    this.newRound(first);
    this.hub.tablesChanged();
    return null;
  }

  sortHand(id) {
    const tr = this.trump;
    this.hands.get(id).sort((a, b) => (suit(a) === tr) - (suit(b) === tr) || SUITS.indexOf(suit(a)) - SUITS.indexOf(suit(b)) || rv(a) - rv(b));
  }

  newRound(attacker) {
    this.attacker = attacker;
    this.defender = this.nextActive(attacker);
    this.table = []; this.passed.clear(); this.taking = false; this.shown = new Set();
    // первый отбой — не больше 5 карт, дальше не больше 6 и не больше, чем карт у отбивающегося
    this.limit = Math.min(this.firstRound ? 5 : 6, (this.hands.get(this.defender) || []).length);
    this.arm();
  }

  beats(a, d) {
    if (suit(d) === suit(a)) return rv(d) > rv(a);
    return suit(d) === this.trump && suit(a) !== this.trump;
  }
  unbeaten() { return this.table.filter((p) => !p.d).length; }
  ranksOnTable() { return new Set(this.table.flatMap((p) => [p.a, p.d].filter(Boolean).map((c) => c[0]))); }
  canThrow(uid, card) {
    if (uid === this.defender || !this.active().includes(uid)) return false;
    const hand = this.hands.get(uid); if (!hand || !hand.includes(card)) return false;
    if (!this.table.length) return uid === this.attacker;
    if (this.table.length >= this.limit) return false;
    if (this.unbeaten() >= (this.hands.get(this.defender) || []).length) return false;   // защитнику нечем будет крыть
    return this.ranksOnTable().has(card[0]);
  }

  act(uid, m) {
    if (this.status !== 'game') return;
    const hand = this.hands.get(uid);
    if (!hand) return;
    const take = (card) => { hand.splice(hand.indexOf(card), 1); };
    if (m.do === 'attack') {
      if (!this.canThrow(uid, m.card)) return;
      take(m.card); this.table.push({ a: m.card, d: null, by: uid });
      this.passed.clear(); this.lastAction = { uid, do: 'attack', card: m.card };
      this.afterMove(); return;
    }
    if (m.do === 'defend') {
      if (uid !== this.defender || this.taking) return;
      const p = this.table[m.idx]; if (!p || p.d || !hand.includes(m.card) || !this.beats(p.a, m.card)) return;
      take(m.card); p.d = m.card; this.lastAction = { uid, do: 'defend', card: m.card };
      if (!this.unbeaten()) this.passed.clear();   // всё отбито — «Бито» нажимают заново, уже видя все карты
      this.afterMove(); return;
    }
    if (m.do === 'transfer') {
      if (!this.transfer || uid !== this.defender || this.taking || !this.table.length || this.table.some((p) => p.d)) return;
      if (!hand.includes(m.card) || this.table.some((p) => p.a[0] !== m.card[0])) return;
      // перевод показом козыря: козырь того же достоинства остаётся в руке (каждый козырь — один раз за кон)
      const show = !!m.show && suit(m.card) === this.trump && !this.shown.has(m.card);
      const need = this.table.length + (show ? 0 : 1);
      const next = this.nextActive(uid);
      if (!next || next === uid || (this.hands.get(next) || []).length < need) return;
      if (show) this.shown.add(m.card);
      else { take(m.card); this.table.push({ a: m.card, d: null, by: uid }); }
      this.addLog(`${this.hub.name(uid)} ${show ? 'показывает козырь и ' : ''}переводит на ${this.hub.name(next)}`);
      this.attacker = uid; this.defender = next; this.passed.clear();
      this.limit = Math.min(this.firstRound ? 5 : 6, this.hands.get(next).length);
      this.lastAction = { uid, do: 'transfer', card: m.card, show };
      this.afterMove(); return;
    }
    if (m.do === 'take') {
      if (uid !== this.defender || this.taking || !this.unbeaten()) return;
      this.taking = true; this.passed.clear();
      this.addLog(`${this.hub.name(uid)} берёт`);
      this.afterMove(); return;
    }
    if (m.do === 'pass') {
      if (uid === this.defender || !this.table.length || !this.active().includes(uid)) return;
      this.passed.add(uid);
      this.afterMove(); return;
    }
  }

  // кто должен подтвердить «Бито» / «Пас»: все нападающие с картами, кто в сети
  voters() { return this.active().filter((id) => id !== this.defender && this.hands.get(id).length && this.connected.has(id)); }
  attackersDone() {
    // бито / пас — только когда все нападающие нажали кнопку (или вышло время), чтобы все успели рассмотреть карты
    return this.voters().every((id) => this.passed.has(id));
  }

  afterMove() {
    for (const id of this.active()) this.sortHand(id);
    const defHand = this.hands.get(this.defender) || [];
    if (this.taking) {
      if (this.attackersDone()) return this.endRound(true);
    } else if (this.table.length && !this.unbeaten()) {
      // всё отбито: бито, когда все нападающие согласились
      if (this.attackersDone()) return this.endRound(false);
    }
    this.arm();
    this.broadcast();
  }

  endRound(took) {
    const def = this.defender;
    if (took) {
      const cards = this.table.flatMap((p) => [p.a, p.d].filter(Boolean));
      this.hands.get(def).push(...cards);
    } else { this.discard += this.table.length * 2; this.addLog(`Бито — ${this.hub.name(def)} отбился(ась)`); }
    this.table = []; this.firstRound = false;
    // добор: сначала главный нападающий, потом остальные по кругу, защитник последним
    const seq = [];
    let id = this.attacker;
    for (let k = 0; k < this.order.length && id; k++) { if (id !== def && this.active().includes(id) && !seq.includes(id)) seq.push(id); id = this.nextActive(id); }
    if (this.active().includes(def)) seq.push(def);
    for (const p of seq) { const h = this.hands.get(p); while (h.length < 6 && this.deck.length) h.push(this.deck.pop()); }
    // кто остался без карт при пустой колоде — вышел из игры
    if (!this.deck.length) for (const p of [...this.active()]) if (!this.hands.get(p).length) { this.out.push(p); this.addLog(`${this.hub.name(p)} вышел(ла) из игры без карт 🎉`); }
    const act = this.active();
    if (act.length <= 1) return this.finish(act[0] || null);
    let next;
    if (took) next = this.nextActive(def);
    else next = act.includes(def) ? def : this.nextActive(def);
    this.newRound(next);
    this.broadcast();
  }

  finish(durakId) {
    clearTimeout(this.timer);
    this.status = 'ended';
    this.durak = durakId || null;
    this.lastDurak = this.durak;
    if (this.durak) { this.addLog(`🤡 Дурак — ${this.hub.name(this.durak)}`); this.clowns.add(this.durak); }
    else this.addLog('Ничья — все вышли одновременно');
    const results = [];
    const finishers = this.out.slice();
    for (const id of this.order) if (!finishers.includes(id) && id !== this.durak) finishers.push(id);
    finishers.forEach((id, i) => results.push({ id, place: i + 1, durak: false }));
    if (this.durak) results.push({ id: this.durak, place: finishers.length + 1, durak: true });
    this.results = this.hub.durakReward(results, this.count) || results;
    this.broadcast();
    this.hub.tablesChanged();
    this.timer = setTimeout(() => { this.status = 'lobby'; this.reset(); this.broadcast(); this.hub.tablesChanged(); }, 15000);
  }

  // ---------- таймеры: если игрок тянет, ход делается за него ----------
  expected() {
    if (!this.table.length) return { who: [this.attacker], kind: 'lead' };
    const wait = () => this.voters().filter((id) => !this.passed.has(id));
    if (this.taking) return { who: wait(), kind: 'throwin' };
    if (this.unbeaten()) return { who: [this.defender], kind: 'defend' };
    return { who: wait(), kind: 'more' };
  }
  arm() {
    clearTimeout(this.timer);
    const ex = this.expected();
    const away = ex.who.length && ex.who.every((id) => !this.connected.has(id));
    const ms = away ? T_AWAY : ex.kind === 'throwin' ? T_TAKE : ex.kind === 'more' ? T_ROUND_END : T_MOVE;
    this.deadline = Date.now() + ms;
    this.timer = setTimeout(() => this.onTimeout(), ms);
  }
  onTimeout() {
    if (this.status !== 'game') return;
    const ex = this.expected();
    if (ex.kind === 'lead') {
      const h = this.hands.get(this.attacker);
      const card = h.find((c) => suit(c) !== this.trump) || h[0];
      return this.act(this.attacker, { do: 'attack', card });
    }
    if (ex.kind === 'defend') return this.act(this.defender, { do: 'take' });
    for (const id of ex.who) this.passed.add(id);
    this.afterMove();
  }

  // ---------- чат и состояние ----------
  say(uid, text) {
    if (!this.order.includes(uid)) return;
    const u = this.hub.publicUser(uid);
    this.chat.push({ id: uid, name: u.name, vip: u.vip, admin: u.admin, nickFx: u.nickFx, text, t: Date.now() });
    if (this.chat.length > 80) this.chat.shift();
    this.broadcast();
  }

  view(forId) {
    const me = forId;
    const ex = this.status === 'game' ? this.expected() : null;
    return {
      kind: 'durak', id: this.id, name: this.name, hostId: this.hostId, skin: this.skin || 'classic', max: this.max, media: this.media, transfer: this.transfer,
      status: this.status, spectator: false, spectatorIds: [],
      players: this.order.map((id) => ({ ...this.hub.publicUser(id), connected: this.connected.has(id), cards: (this.hands.get(id) || []).length, out: this.out.includes(id),
        back: this.hub.cardBack(id), clown: this.clowns.has(id) })),
      // для видео: в «тихом» столе камеры и микрофоны выключены
      speakers: this.media ? this.order.slice() : [], cams: this.media ? this.order.slice() : [],
      hand: this.hands.get(me) || [], trump: this.trump, trumpCard: this.trumpCard, deck: this.deck.length, discard: this.discard,
      table: this.table.map((p) => ({ a: p.a, d: p.d })), attacker: this.attacker, defender: this.defender, taking: this.taking,
      passed: [...this.passed], shown: [...this.shown], firstRound: this.firstRound, limit: this.limit, out: this.out, durak: this.durak, results: this.status === 'ended' ? this.results : null,
      waiting: ex ? ex.who : [], waitKind: ex ? ex.kind : null, deadline: this.deadline,
      canThrow: this.status === 'game' ? (this.hands.get(me) || []).filter((c) => this.canThrow(me, c)) : [],
      chat: this.chat.slice(-40), log: this.log.slice(-15), lastAction: this.lastAction,
    };
  }
  broadcast() { for (const id of this.order) this.hub.sendTo(id, { type: 'dtable', table: this.view(id) }); }
  summary() {
    return { kind: 'durak', id: this.id, name: this.name, players: this.count, max: this.max, status: this.status, media: this.media, transfer: this.transfer,
      host: this.hub.name(this.hostId), hostAvatar: this.hub.publicUser(this.hostId)?.avatar || 'a1' };
  }
}

module.exports = { DurakTable, RANKS, SUITS };
