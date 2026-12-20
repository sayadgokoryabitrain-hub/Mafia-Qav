// Mafia QAV — «Базар Блот» (армянский блот), 32 карты.
// Режимы: 1 на 1 («Блот 2»: 24 карты без 7 и 8, по 8 карт, без базара — открытая карта, взять козырь или пас; 8 неразданных карт — выигравшему раздачу), 3 игрока каждый за себя (по 10 карт, 2 карты — взявшему последнюю взятку), 2 на 2 (по 8 карт, партнёры напротив).
// Базар (торг) от 8 до 24 в масти или без козыря, капут (25), контра ×2, реконтра ×4 (без козыря ×2 / ×3 / ×5).
// Комбинации: терц 20, 50, 100, четыре одинаковые, блот-реблот (К+Д козыря) 20. Последняя взятка +10. Счёт ведётся в десятках («сай»).
'use strict';

const SUITS = ['S', 'C', 'D', 'H'];
const RANKS = ['7', '8', '9', 'T', 'J', 'Q', 'K', 'A'];          // естественный порядок — для последовательностей
const ORD_TRUMP = ['7', '8', 'Q', 'K', 'T', 'A', '9', 'J'];      // сила в козыре (слабая → сильная)
const ORD_PLAIN = ['7', '8', '9', 'J', 'Q', 'K', 'T', 'A'];      // сила без козыря и в простой масти
const PTS_TRUMP = { J: 20, 9: 14, A: 11, T: 10, K: 4, Q: 3, 8: 0, 7: 0 };
const PTS_PLAIN = { A: 11, T: 10, K: 4, Q: 3, J: 2, 9: 0, 8: 0, 7: 0 };
const PTS_NT = { A: 19, T: 10, K: 4, Q: 3, J: 2, 9: 0, 8: 0, 7: 0 };
const FOUR_SUIT = { J: 200, 9: 140, A: 110, T: 100, K: 100, Q: 100 };   // четыре одинаковые при козыре
const FOUR_NT = { A: 190, T: 100, K: 100, Q: 100, J: 100 };              // без козыря
const FOUR_ORD_SUIT = ['Q', 'K', 'T', 'A', '9', 'J'];
const FOUR_ORD_NT = ['J', 'Q', 'K', 'T', 'A'];
const SUIT_CH = { S: '♠', C: '♣', D: '♦', H: '♥', N: 'Без козыря' };
const RANK_TXT = { T: '10' };
const cardTxt = (c) => (RANK_TXT[c[0]] || c[0]) + SUIT_CH[c[1]];
const suit = (c) => c[1];
const rank = (c) => c[0];

const MODES = { '1v1': { n: 2, hand: 8, teams: false, deck24: true }, '3': { n: 3, hand: 10, teams: false }, '2v2': { n: 4, hand: 8, teams: true } };
const TARGETS = [101, 151, 201, 301];

const T_BID = 25000;      // время на ставку
const T_KONTRA = 12000;   // время ответить на контру (реконтра или нет)
const T_PLAY = 25000;     // время на ход картой
const T_AWAY = 5000;      // игрок не в сети — за него ходят быстрее
const T_TRICK = 1400;     // пауза, чтобы все увидели взятку
const T_DEAL_END = 8000;  // итоги раздачи
const T_BOT = [900, 1900];

// тасовка — криптостойкий генератор случайных чисел, каждая раскладка колоды равновероятна
const { randomInt } = require('crypto');
function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = randomInt(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; }
// порядок мастей в руке: чёрная, красная, чёрная, красная — чтобы масти не сливались
const HAND_SUITS = ['S', 'H', 'C', 'D'];

// ---------- чистые функции правил (их же проверяют тесты) ----------
function cardPts(c, trump) {
  if (trump === 'N') return PTS_NT[rank(c)];
  return suit(c) === trump ? PTS_TRUMP[rank(c)] : PTS_PLAIN[rank(c)];
}
function strength(c, trump) { return (trump !== 'N' && suit(c) === trump ? ORD_TRUMP : ORD_PLAIN).indexOf(rank(c)); }
// кто сейчас берёт взятку: индекс в массиве trick [{seat, card}]
function trickWinner(trick, trump) {
  const led = suit(trick[0].card);
  let best = 0;
  for (let i = 1; i < trick.length; i++) {
    const a = trick[best].card, b = trick[i].card;
    const aT = trump !== 'N' && suit(a) === trump, bT = trump !== 'N' && suit(b) === trump;
    if (bT && !aT) best = i;
    else if (bT && aT) { if (strength(b, trump) > strength(a, trump)) best = i; }
    else if (!bT && !aT && suit(b) === led && suit(a) === led && strength(b, trump) > strength(a, trump)) best = i;
  }
  return best;
}
// какие карты можно положить. sideOf(seat) — команда игрока (в 2 на 2 — партнёры), для остальных режимов каждый сам за себя
function legalCards(hand, trick, trump, mySide, sideOf) {
  if (!trick.length) return hand.slice();
  const led = suit(trick[0].card);
  const follow = hand.filter((c) => suit(c) === led);
  const w = trick[trickWinner(trick, trump)];
  if (trump === 'N') return follow.length ? follow : hand.slice();
  if (led === trump) {
    if (!follow.length) return hand.slice();
    const top = w.card;   // если ходили козырем — выигрывает самый старший козырь
    const over = follow.filter((c) => strength(c, trump) > strength(top, trump));
    return over.length ? over : follow;   // козырь — обязательно перебить, если можешь
  }
  if (follow.length) return follow;
  const trumps = hand.filter((c) => suit(c) === trump);
  if (!trumps.length) return hand.slice();
  if (sideOf(w.seat) === mySide) return hand.slice();   // партнёр уже берёт взятку — можно не козырять
  const wT = suit(w.card) === trump;
  if (!wT) return trumps;
  const over = trumps.filter((c) => strength(c, trump) > strength(w.card, trump));
  return over.length ? over : trumps;   // перебить, если можешь; не можешь — всё равно козырь
}
// комбинации на руке (до первой взятки)
function findCombos(hand, trump) {
  const res = [];
  for (const s of SUITS) {
    const idx = hand.filter((c) => suit(c) === s).map((c) => RANKS.indexOf(rank(c))).sort((a, b) => a - b);
    let i = 0;
    while (i < idx.length) {
      let j = i; while (j + 1 < idx.length && idx[j + 1] === idx[j] + 1) j++;
      const len = j - i + 1;
      if (len >= 3) {
        const value = len >= 5 ? 100 : len === 4 ? 50 : 20;
        const top = RANKS[idx[j]];
        res.push({ kind: 'seq', value, len, suit: s, top, cards: idx.slice(i, j + 1).map((k) => RANKS[k] + s),
          name: len >= 5 ? '100' : len === 4 ? '50' : 'Терц' });
      }
      i = j + 1;
    }
  }
  const four = trump === 'N' ? FOUR_NT : FOUR_SUIT;
  for (const r of Object.keys(four)) {
    if (SUITS.every((s) => hand.includes(r + s))) res.push({ kind: 'four', value: four[r], rank: r, cards: SUITS.map((s) => r + s), name: `Четыре ${RANK_TXT[r] || r}` });
  }
  return res;
}
// сравнение двух комбинаций: > 0 — a сильнее
function cmpCombo(a, b, trump) {
  if (a.kind !== b.kind) return a.kind === 'four' ? 1 : -1;   // четыре одинаковые сильнее любой последовательности
  if (a.kind === 'four') { const o = trump === 'N' ? FOUR_ORD_NT : FOUR_ORD_SUIT; return o.indexOf(a.rank) - o.indexOf(b.rank); }
  if (a.value !== b.value) return a.value - b.value;
  const t = RANKS.indexOf(a.top) - RANKS.indexOf(b.top);
  if (t) return t;
  return (a.suit === trump ? 1 : 0) - (b.suit === trump ? 1 : 0);
}

// проверка показанной комбинации: тип, который игрок объявил, и карты, которые он выбрал
const DECL_TYPES = { terz: 'Терц', 50: '50', 100: '100', four: 'Четыре одинаковые' };
function validCombo(type, cards, trump) {
  if (!Array.isArray(cards) || new Set(cards).size !== cards.length) return null;
  if (type === 'four') {
    if (cards.length !== 4) return null;
    const r = rank(cards[0]);
    const four = trump === 'N' ? FOUR_NT : FOUR_SUIT;
    if (!cards.every((c) => rank(c) === r) || !four[r]) return null;
    return { kind: 'four', value: four[r], rank: r, cards: cards.slice(), name: `Четыре ${RANK_TXT[r] || r}` };
  }
  const need = type === 'terz' ? 3 : type === '50' ? 4 : type === '100' ? 5 : 0;
  if (!need || (type === '100' ? cards.length < 5 : cards.length !== need)) return null;
  const s = suit(cards[0]);
  if (!cards.every((c) => suit(c) === s)) return null;
  const idx = cards.map((c) => RANKS.indexOf(rank(c))).sort((a, b) => a - b);
  for (let i = 1; i < idx.length; i++) if (idx[i] !== idx[i - 1] + 1) return null;
  const value = type === 'terz' ? 20 : type === '50' ? 50 : 100;
  return { kind: 'seq', value, len: idx.length, suit: s, top: RANKS[idx[idx.length - 1]], cards: idx.map((k) => RANKS[k] + s), name: DECL_TYPES[type] };
}

class BlotTable {
  constructor({ id, name, hostId, mode, target, media, hub }) {
    this.id = id; this.name = name; this.hostId = hostId; this.hub = hub;
    this.mode = MODES[mode] ? mode : '2v2';
    this.M = MODES[this.mode];
    this.max = this.M.n;
    this.target = TARGETS.includes(Number(target)) ? Number(target) : 301;
    this.media = !!media;
    this.order = [];            // места за столом (в 2 на 2: места 1 и 3 — одна команда, 2 и 4 — другая)
    this.connected = new Set();
    this.chat = []; this.log = [];
    this.clowns = new Set();    // нужно для подарков за столом (общий код с «Дураком»)
    this.timer = null;
    this.status = 'lobby';
    this.resetMatch();
  }

  // людей за столом (боты не считаются: если людей нет — стол закрывается)
  get count() { return this.order.filter((id) => !this.hub.isBot(id)).length; }
  get n() { return this.max; }
  sideOf(seat) { return this.M.teams ? seat % 2 : seat; }
  get sides() { return this.M.teams ? 2 : this.max; }
  seatOf(uid) { return this.order.indexOf(uid); }
  addLog(text) { this.log.push({ t: Date.now(), text }); if (this.log.length > 60) this.log.shift(); }
  nm(seat) { return this.hub.name(this.order[seat]); }

  resetMatch() {
    clearTimeout(this.timer); this.timer = null;
    this.phase = null; this.scores = []; this.history = []; this.dealer = -1; this.dealNo = 0;
    this.hands = []; this.trick = []; this.lastTrick = null; this.results = null; this.dealResult = null; this.winnerSide = null;
    this.deadline = 0; this.withBots = false;
  }

  // ---------- лобби ----------
  addPlayer(uid) {
    if (this.order.includes(uid)) { this.connected.add(uid); return null; }
    if (this.status !== 'lobby') return 'Игра уже идёт';
    if (this.order.length >= this.max) return 'Стол заполнен';
    this.order.push(uid); if (!this.hub.isBot(uid)) this.connected.add(uid);
    this.addLog(`${this.hub.name(uid)} сел(а) за стол`);
    return null;
  }
  addBot(uid) {
    if (uid !== this.hostId) return 'Ботов добавляет создатель стола';
    if (this.status !== 'lobby') return 'Игра уже идёт';
    if (this.order.length >= this.max) return 'Стол заполнен';
    const id = this.hub.makeBot(this.order.filter((x) => this.hub.isBot(x)).map((x) => this.hub.name(x)));
    this.order.push(id);
    this.addLog(`${this.hub.name(id)} сел(а) за стол`);
    this.broadcast(); this.hub.tablesChanged();
    return null;
  }
  removeBots(uid) {
    if (uid !== this.hostId || this.status !== 'lobby') return;
    for (const id of this.order.filter((x) => this.hub.isBot(x))) this.hub.dropBot(id);
    this.order = this.order.filter((x) => !this.hub.isBot(x));
    this.broadcast(); this.hub.tablesChanged();
  }
  // в лобби создатель может пересадить игроков (выбрать, кто с кем в команде)
  swapSeats(uid, a, b) {
    if (uid !== this.hostId || this.status !== 'lobby') return;
    if (!(a >= 0 && b >= 0 && a < this.order.length && b < this.order.length) || a === b) return;
    [this.order[a], this.order[b]] = [this.order[b], this.order[a]];
    this.broadcast();
  }

  removePlayer(uid) {
    const seat = this.seatOf(uid); if (seat < 0) return;
    this.connected.delete(uid);
    if (this.status === 'game') {
      // вышел посреди партии — его место занимает бот, игра продолжается
      const bot = this.hub.makeBot(this.order.filter((x) => this.hub.isBot(x)).map((x) => this.hub.name(x)));
      this.order[seat] = bot; this.withBots = true;
      this.addLog(`${this.hub.name(uid)} вышел(ла) — вместо него(неё) играет ${this.hub.name(bot)}`);
      if (this.hostId === uid) this.hostId = this.order.find((x) => !this.hub.isBot(x)) || this.hostId;
      this.arm(); this.broadcast();
      return;
    }
    this.order.splice(seat, 1);
    if (this.hostId === uid) this.hostId = this.order.find((x) => !this.hub.isBot(x)) || this.hostId;
    this.addLog(`${this.hub.name(uid)} вышел(ла)`);
    this.broadcast();
  }
  disconnected(uid) { this.connected.delete(uid); if (this.status === 'game') this.arm(); this.broadcast(); }
  destroy() { clearTimeout(this.timer); for (const id of this.order) if (this.hub.isBot(id)) this.hub.dropBot(id); }

  start(uid) {
    if (this.status !== 'lobby') return 'Игра уже идёт';
    if (uid !== this.hostId) return 'Начать может только создатель стола';
    if (this.order.length < this.max) return `Нужно ${this.max} игрока — позови друзей или добавь ботов`;
    this.resetMatch();
    const humans = this.order.filter((id) => !this.hub.isBot(id));
    this.withBots = humans.length < this.order.length;   // с ботами — без наград и без энергии
    if (!this.withBots) {
      const tired = humans.filter((id) => !this.hub.energyOk(id));
      if (tired.length) return `Нет энергии у игроков: ${tired.map((id) => this.hub.name(id)).join(', ')}`;
      for (const id of humans) this.hub.spendEnergy(id);
    }
    this.scores = Array(this.sides).fill(0);
    this.dealer = Math.floor(Math.random() * this.n);
    this.status = 'game';
    this.addLog(`Игра началась! Играем до ${this.target}${this.withBots ? ' · с ботами — без наград' : ''}`);
    this.newDeal(false);
    this.hub.tablesChanged();
    return null;
  }

  // ---------- раздача и базар ----------
  newDeal(sameDealer) {
    if (!sameDealer) this.dealer = (this.dealer + 1) % this.n;
    this.dealNo++;
    const deck = []; for (const s of SUITS) for (const r of RANKS) if (!this.M.deck24 || (r !== '7' && r !== '8')) deck.push(r + s);
    shuffle(deck);
    this.hands = [];
    this.upcard = null; this.takeRound = 0;
    if (this.M.deck24) {
      // «Блот 2»: по 5 карт, одна карта открывается. Остальные 3 карты раздаются после выбора козыря
      for (let i = 0; i < this.n; i++) this.hands.push(deck.splice(0, 5));
      this.upcard = deck.shift();
      this.stock = deck;
      this.talon = [];
      this.phase = 'take'; this.takeRound = 1;
    } else {
      for (let i = 0; i < this.n; i++) this.hands.push(deck.splice(0, this.M.hand));
      this.talon = deck;   // в игре втроём — 2 карты достаются взявшему последнюю взятку
      this.phase = 'bid';
    }
    this.bids = [];      // [{seat, val, suit} | {seat, pass:true}]
    this.high = null; this.passes = 0; this.kontra = 0; this.kontraBy = null;
    this.turn = (this.dealer + 1) % this.n;
    this.trump = null; this.trick = []; this.lastTrick = null; this.leader = null;
    this.won = Array(this.n).fill(0).map(() => []);   // взятые карты по местам
    this.tricks = Array(this.n).fill(0);
    this.combos = null; this.combosShown = false; this.belote = null; this.beloteSaid = []; this.decl = []; this.botFound = {};
    this.dealResult = null;
    this.sortHands();
    this.arm();
    this.broadcast();
  }
  sortHands() {
    const tr = this.trump && this.trump !== 'N' ? this.trump : null;
    // по мастям (козыри — справа), внутри масти по старшинству карт: 7 8 9 10 В Д К Т
    for (const h of this.hands) h.sort((a, b) => (suit(a) === tr) - (suit(b) === tr) || HAND_SUITS.indexOf(suit(a)) - HAND_SUITS.indexOf(suit(b)) || RANKS.indexOf(rank(a)) - RANKS.indexOf(rank(b)));
  }
  minBid() { return this.high ? this.high.val + 1 : 8; }

  // ---------- «Блот 2» (1 на 1): взять козырь ----------
  // 1-й круг: взять масть открытой карты или пас. 2-й круг: назвать другую масть или пас; сдающий во 2-м круге обязан выбрать
  take(seat, s) {
    if (this.phase !== 'take' || seat !== this.turn) return;
    if (this.takeRound === 1 ? s !== this.upcard[1] : !(SUITS.includes(s) && s !== this.upcard[1])) return;
    this.bids.push({ seat, take: true, suit: s });
    this.high = { seat, val: 0, suit: s, kaput: false, take: true };
    this.addLog(`${this.nm(seat)} берёт козырь ${SUIT_CH[s]}`);
    // взявший получает открытую карту и ещё 2, соперник — 3. 8 карт остаются неразданными
    const other = (seat + 1) % this.n;
    this.hands[seat].push(this.upcard, ...this.stock.splice(0, 2));
    this.hands[other].push(...this.stock.splice(0, 3));
    this.talon = this.stock; this.stock = []; this.upcard = null;
    this.startPlay();
  }
  passTake(seat) {
    if (this.phase !== 'take' || seat !== this.turn) return;
    if (this.takeRound === 2 && seat === this.dealer) return;   // сдающий во втором круге обязан выбрать масть
    this.bids.push({ seat, pass: true });
    this.passes++;
    if (this.takeRound === 1 && this.passes >= this.n) { this.takeRound = 2; this.passes = 0; this.addLog('Никто не взял — второй круг: можно назвать другую масть'); }
    this.turn = (this.turn + 1) % this.n;
    this.arm(); this.broadcast();
  }
  bestSuitFor(seat, exclude) {
    let best = null, bv = -1e9;
    for (const s of SUITS) {
      if (s === exclude) continue;
      const h = this.hands[seat].concat(this.takeRound === 1 && this.upcard ? [this.upcard] : []);
      let v = 0; for (const c of h) if (suit(c) === s) v += PTS_TRUMP[rank(c)] + 8;
      if (v > bv) { bv = v; best = s; }
    }
    return { suit: best, v: bv };
  }
  botTake(seat) {
    if (this.takeRound === 1) {
      const s = this.upcard[1];
      const h = this.hands[seat].concat([this.upcard]);
      const tr = h.filter((c) => suit(c) === s);
      const strong = tr.some((c) => rank(c) === 'J') && tr.length >= 2 || tr.filter((c) => ['J', '9', 'A'].includes(rank(c))).length >= 2;
      return strong ? this.take(seat, s) : this.passTake(seat);
    }
    const b = this.bestSuitFor(seat, this.upcard[1]);
    if (seat === this.dealer || b.v >= 50) return this.take(seat, b.suit);
    return this.passTake(seat);
  }

  bid(seat, val, s) {
    if (this.phase !== 'bid' || seat !== this.turn) return;
    val = Math.floor(Number(val));
    if (!(val >= this.minBid() && val <= 25) || !['S', 'C', 'D', 'H', 'N'].includes(s)) return;
    this.high = { seat, val, suit: s, kaput: val === 25 };
    this.bids.push({ seat, val, suit: s });
    this.passes = 0;
    this.addLog(`${this.nm(seat)}: ${val === 25 ? 'КАПУТ' : val} ${SUIT_CH[s]}`);
    if (val === 25) { this.passes = 0; }   // выше капута ставок нет — остальные могут только сказать «пас» или «контра»
    this.nextBidder();
  }
  passBid(seat) {
    if (this.phase !== 'bid' || seat !== this.turn) return;
    this.bids.push({ seat, pass: true }); this.passes++;
    this.nextBidder();
  }
  nextBidder() {
    if (this.high && this.passes >= this.n - 1) return this.startPlay();
    if (!this.high && this.passes >= this.n) {
      this.addLog('Все сказали «пас» — пересдача');
      return this.newDeal(false);
    }
    this.turn = (this.turn + 1) % this.n;
    this.arm(); this.broadcast();
  }
  // контра — вне очереди, только противник того, чья ставка сейчас старшая. Торг сразу заканчивается
  doKontra(seat) {
    if (this.phase !== 'bid' || !this.high || this.kontra) return;
    if (this.sideOf(seat) === this.sideOf(this.high.seat)) return;
    this.kontra = 1; this.kontraBy = seat;
    this.addLog(`${this.nm(seat)}: КОНТРА!`);
    this.phase = 'kontra';
    this.arm(); this.broadcast();
  }
  // ответ на контру: реконтра (×4) или играем так
  answerKontra(seat, re) {
    if (this.phase !== 'kontra' || this.sideOf(seat) !== this.sideOf(this.high.seat)) return;
    if (re) { this.kontra = 2; this.addLog(`${this.nm(seat)}: РЕКОНТРА!`); }
    this.startPlay();
  }

  startPlay() {
    this.trump = this.high.suit;
    this.phase = 'play';
    this.sortHands();
    // комбинации: игрок САМ объявляет тип (терц, 50, 100, четыре) в первой взятке — до своей карты, подсказок нет.
    // Во второй взятке — до своей карты — показывает: выбирает карты. Показал неправильно или не показал — не засчитано.
    this.startHands = this.hands.map((h) => h.slice());
    this.decl = this.hands.map(() => []);   // по местам: [{ id, type, shown: комбинация | null, failed }]
    this.combos = { bestSide: null, counted: [] };
    this.firstPlayed = new Set(); this.secondPlayed = new Set();
    // блот-реблот: король и дама козыря у одного игрока — 20. Нужно сказать «Блот» с первой картой и «Реблот» со второй
    this.belote = null; this.beloteSaid = []; this.beloteMissed = false;
    if (this.trump !== 'N') this.hands.forEach((h, seat) => { if (h.includes('K' + this.trump) && h.includes('Q' + this.trump)) this.belote = seat; });
    this.leader = (this.dealer + 1) % this.n;
    this.turn = this.leader;
    this.trick = [];
    if (!this.high.take) this.addLog(`Контракт: ${this.nm(this.high.seat)} — ${this.high.kaput ? 'капут' : this.high.val} ${SUIT_CH[this.trump]}${this.kontra === 2 ? ' · реконтра' : this.kontra ? ' · контра' : ''}`);
    this.arm(); this.broadcast();
  }

  tricksDone() { return this.tricks.reduce((a, b) => a + b, 0); }
  // объявить тип комбинации — в первой взятке, пока не положил свою карту. Сервер НЕ проверяет, есть ли она (иначе это подсказка)
  declare(seat, type) {
    if (this.phase !== 'play' || this.tricksDone() !== 0 || this.firstPlayed.has(seat) || !DECL_TYPES[type]) return;
    if (this.M.deck24 && type === 'four') return;   // в «Блот 2» четыре одинаковые не считаются
    const d = this.decl[seat]; if (d.length >= 4) return;
    d.push({ id: seat + ':' + d.length, type, shown: null, failed: false });
    this.addLog(`${this.nm(seat)}: «${DECL_TYPES[type]}»!`);
    this.broadcast();
  }
  // показать объявленную комбинацию — во второй взятке, пока не положил свою карту. Карты выбирает игрок
  show(seat, id, cards) {
    if (this.phase !== 'play' || this.tricksDone() !== 1 || this.secondPlayed.has(seat)) return;
    const d = this.decl[seat].find((x) => x.id === id && !x.shown && !x.failed); if (!d) return;
    cards = (Array.isArray(cards) ? cards : []).map(String).slice(0, 8);
    const own = this.startHands[seat];
    let c = cards.every((x) => own.includes(x)) ? validCombo(d.type, cards, this.trump) : null;
    // одна и та же карта не может быть в двух последовательностях
    if (c && c.kind === 'seq' && this.decl[seat].some((x) => x.shown && x.shown.kind === 'seq' && x.shown.cards.some((k) => c.cards.includes(k)))) c = null;
    if (c) { d.shown = { ...c, seat }; this.addLog(`${this.nm(seat)} показывает: ${c.name}${c.kind === 'seq' ? ' ' + SUIT_CH[c.suit] : ''} (${c.cards.map(cardTxt).join(' ')}) +${c.value}`); }
    else { d.failed = true; this.addLog(`${this.nm(seat)} показал(а) неправильно — «${DECL_TYPES[d.type]}» не засчитан`); }
    this.broadcast();
  }
  // после второй взятки: не показанные объявления сгорают, сравниваем показанные — засчитывается только сторона с самой старшей
  revealCombos() {
    this.combosShown = true;
    this.decl.forEach((list, seat) => list.forEach((d) => { if (!d.shown && !d.failed) { d.failed = true; this.addLog(`${this.nm(seat)} не показал(а) «${DECL_TYPES[d.type]}» — не засчитано`); } }));
    const shown = this.decl.flat().filter((d) => d.shown).map((d) => d.shown);
    let best = null;
    const seatRank = (s) => (s - (this.dealer + 1) + this.n) % this.n;   // при полном равенстве — у того, кто раньше ходит
    for (const c of shown) if (!best || cmpCombo(c, best, this.trump) > 0 || (cmpCombo(c, best, this.trump) === 0 && seatRank(c.seat) < seatRank(best.seat))) best = c;
    this.combos.bestSide = best ? this.sideOf(best.seat) : null;
    this.combos.counted = shown.filter((c) => this.sideOf(c.seat) === this.combos.bestSide);
    for (const c of shown) if (!this.combos.counted.includes(c)) this.addLog(`${this.nm(c.seat)}: ${c.name} — не засчитано, у соперника старше`);
  }

  legal(seat) {
    if (this.phase !== 'play' || seat !== this.turn) return [];
    return legalCards(this.hands[seat], this.trick, this.trump, this.sideOf(seat), (s) => this.sideOf(s));
  }
  play(seat, card, say) {
    if (this.phase !== 'play' || seat !== this.turn) return;
    if (!this.legal(seat).includes(card)) return;
    const h = this.hands[seat]; h.splice(h.indexOf(card), 1);
    this.trick.push({ seat, card });
    const done = this.tricksDone();
    if (done === 0) this.firstPlayed.add(seat); else if (done === 1) this.secondPlayed.add(seat);
    if (this.belote === seat && (card === 'K' + this.trump || card === 'Q' + this.trump)) {
      const first = this.beloteSaid.length === 0 && !this.beloteMissed;
      if (say && !this.beloteMissed) { this.beloteSaid.push(card); this.addLog(`${this.nm(seat)}: ${first ? 'Блот!' : 'Реблот!'}`); }
      else if (!this.beloteMissed) { this.beloteMissed = true; this.addLog(`${this.nm(seat)} не сказал(а) «${first ? 'Блот' : 'Реблот'}» — блот-реблот не засчитан`); }
    }
    if (this.trick.length < this.n) { this.turn = (this.turn + 1) % this.n; this.arm(); this.broadcast(); return; }
    // взятка собрана
    const w = this.trick[trickWinner(this.trick, this.trump)].seat;
    this.won[w].push(...this.trick.map((x) => x.card));
    this.tricks[w]++;
    this.lastTrick = { cards: this.trick.slice(), winner: w };
    const first = this.tricks.reduce((a, b) => a + b, 0) === 1;
    if (this.tricksDone() === 2 && !this.combosShown) this.revealCombos();
    this.phase = 'trick'; this.turn = w;
    clearTimeout(this.timer);
    this.deadline = Date.now() + T_TRICK;
    this.broadcast();
    this.timer = setTimeout(() => {
      this.trick = [];
      if (this.hands.every((x) => !x.length)) return this.endDeal(w);
      this.phase = 'play'; this.leader = w; this.turn = w;
      this.arm(); this.broadcast();
    }, T_TRICK);
  }

  // ---------- подсчёт раздачи ----------
  endDeal(lastWinner) {
    if (this.M.deck24) return this.endDeal2(lastWinner);
    if (this.talon.length) this.won[lastWinner].push(...this.talon);   // игра втроём: 2 лишние карты — взявшему последнюю взятку
    const S = this.sides, tr = this.trump;
    const pts = Array(S).fill(0), tricks = Array(S).fill(0), comb = Array(S).fill(0);
    this.won.forEach((cards, seat) => { for (const c of cards) pts[this.sideOf(seat)] += cardPts(c, tr); tricks[this.sideOf(seat)] += this.tricks[seat]; });
    pts[this.sideOf(lastWinner)] += 10;   // последняя взятка
    for (const c of this.combos.counted) comb[this.sideOf(c.seat)] += c.value;
    if (this.belote !== null && this.beloteSaid.length === 2) comb[this.sideOf(this.belote)] += 20;   // засчитывается, только если сказаны и «Блот», и «Реблот»
    const totalTricks = this.M.hand;
    const kaputSide = tricks.findIndex((x) => x === totalTricks);
    const bs = this.sideOf(this.high.seat);
    const made = this.high.kaput ? kaputSide === bs : pts[bs] + comb[bs] >= this.high.val * 10;
    const mult = tr === 'N' ? [2, 3, 5][this.kontra] : [1, 2, 4][this.kontra];
    const V = this.high.kaput ? 25 : this.high.val;
    const D = kaputSide >= 0 ? 25 : 16;
    const sai = pts.map((p) => Math.round(p / 10));
    const ct = comb.map((x) => Math.round(x / 10));
    const allComb = ct.reduce((a, b) => a + b, 0);
    const bonus = (s) => (kaputSide === s ? 9 : 0);   // капут: +90
    const gain = Array(S).fill(0);
    const defs = [...Array(S).keys()].filter((s) => s !== bs);
    if (made) {
      if (!this.kontra) {
        const defSai = defs.reduce((a, s) => a + sai[s], 0);
        gain[bs] = V * mult + Math.max(0, D - defSai) + ct[bs] + bonus(bs);
        for (const s of defs) gain[s] = sai[s] + ct[s] + bonus(s);
      } else gain[bs] = V * mult + D + allComb + bonus(bs);
    } else {
      // контракт не выполнен: сторона, заказавшая игру, получает 0, всё уходит защите (втроём — пополам)
      const pot = V * mult + D + allComb;
      for (const s of defs) gain[s] = Math.ceil(pot / defs.length) + bonus(s);
    }
    for (let s = 0; s < S; s++) this.scores[s] += gain[s];
    this.dealResult = { bidder: this.high.seat, bidSide: bs, val: this.high.val, kaput: this.high.kaput, suit: tr, kontra: this.kontra, made,
      pts, comb, tricks, gain, kaputSide, scores: this.scores.slice(), lastWinner };
    this.history.push({ n: this.dealNo, gain: gain.slice(), made, bidSide: bs, val: this.high.val, suit: tr, kontra: this.kontra });
    this.addLog(`${made ? '✅ Контракт выполнен' : '❌ Контракт не выполнен'} · ${gain.map((g, s) => `${this.sideName(s)} +${g}`).join(' · ')}`);
    this.phase = 'dealEnd';
    // победа: кто первым дошёл до цели. Если дошли несколько — у кого больше; при равенстве играем дальше
    const top = Math.max(...this.scores);
    const leaders = this.scores.map((x, s) => (x === top ? s : -1)).filter((s) => s >= 0);
    if (top >= this.target && leaders.length === 1) this.winnerSide = leaders[0];
    clearTimeout(this.timer);
    this.deadline = Date.now() + T_DEAL_END;
    this.broadcast();
    this.timer = setTimeout(() => (this.winnerSide !== null ? this.finish() : this.newDeal(false)), T_DEAL_END);
  }
  // подсчёт «Блот 2»: взявший козырь должен набрать СТРОГО больше соперника (взятки + комбинации).
  // Выполнил — каждый получает своё, а 8 неразданных карт — взявшему. Не выполнил — сопернику 162 (16) + все комбинации, взявшему 0
  endDeal2(lastWinner) {
    const tr = this.trump;
    const pts = [0, 0], comb = [0, 0];
    this.won.forEach((cards, seat) => { for (const c of cards) pts[seat] += cardPts(c, tr); });
    pts[lastWinner] += 10;
    for (const c of this.combos.counted) comb[c.seat] += c.value;
    if (this.belote !== null && this.beloteSaid.length === 2) comb[this.belote] += 20;
    const talonPts = this.talon.reduce((a, c) => a + cardPts(c, tr), 0);
    const b = this.high.seat, d = 1 - b;
    const kaputSide = this.tricks.findIndex((x) => x === this.M.hand);
    const made = pts[b] + comb[b] > pts[d] + comb[d];
    const ct = comb.map((x) => Math.round(x / 10));
    const gain = [0, 0];
    if (made) {
      if (kaputSide === b) gain[b] = 25 + ct[b];
      else { gain[b] = Math.round((pts[b] + talonPts) / 10) + ct[b]; gain[d] = Math.round(pts[d] / 10) + ct[d]; }
    } else gain[d] = (kaputSide === d ? 25 : 16) + ct[0] + ct[1];
    const winSide = made ? b : d;
    for (let s = 0; s < 2; s++) this.scores[s] += gain[s];
    this.dealResult = { bidder: b, bidSide: b, val: 0, take: true, kaput: false, suit: tr, kontra: 0, made, pts, comb, tricks: this.tricks.slice(), gain, kaputSide,
      talonPts, talonTo: winSide, scores: this.scores.slice(), lastWinner };
    this.history.push({ n: this.dealNo, gain: gain.slice(), made, bidSide: b, val: 0, take: true, suit: tr, kontra: 0 });
    this.addLog(`${made ? `✅ ${this.nm(b)} выиграл(а) раздачу` : `❌ ${this.nm(b)} не набрал(а) больше соперника`} · ${gain.map((g, s) => `${this.nm(s)} +${g}`).join(' · ')}`);
    this.phase = 'dealEnd';
    const top = Math.max(...this.scores);
    const leaders = this.scores.map((x, s) => (x === top ? s : -1)).filter((s) => s >= 0);
    if (top >= this.target && leaders.length === 1) this.winnerSide = leaders[0];
    clearTimeout(this.timer);
    this.deadline = Date.now() + T_DEAL_END;
    this.broadcast();
    this.timer = setTimeout(() => (this.winnerSide !== null ? this.finish() : this.newDeal(false)), T_DEAL_END);
  }
  sideName(s) {
    if (!this.M.teams) return this.nm(s);
    const a = this.order[s], b = this.order[s + 2];
    return `${this.hub.name(a)} и ${this.hub.name(b)}`;
  }

  finish() {
    clearTimeout(this.timer);
    this.status = 'ended'; this.phase = 'over';
    const res = this.order.map((id, seat) => ({ id, seat, side: this.sideOf(seat), won: this.sideOf(seat) === this.winnerSide, score: this.scores[this.sideOf(seat)] }));
    this.addLog(`🏆 Победа: ${this.sideName(this.winnerSide)} (${this.scores[this.winnerSide]})`);
    this.results = this.withBots ? res : this.hub.blotReward(res) || res;
    if (this.withBots) for (const id of this.order) if (!this.hub.isBot(id)) this.hub.sendTo(id, { type: 'toast', text: 'Игра с ботами — без наград и рейтинга' });
    this.broadcast(); this.hub.tablesChanged();
    this.timer = setTimeout(() => { this.status = 'lobby'; this.resetMatch(); this.broadcast(); this.hub.tablesChanged(); }, 15000);
  }

  // ---------- действия игроков ----------
  act(uid, m) {
    if (this.status !== 'game') return;
    const seat = this.seatOf(uid); if (seat < 0) return;
    if (m.do === 'bid') return this.bid(seat, m.val, String(m.suit || ''));
    if (m.do === 'take') return this.take(seat, String(m.suit || ''));
    if (m.do === 'pass') return this.phase === 'take' ? this.passTake(seat) : this.passBid(seat);
    if (m.do === 'kontra') return this.doKontra(seat);
    if (m.do === 'rekontra') return this.answerKontra(seat, true);
    if (m.do === 'nokontra') return this.answerKontra(seat, false);
    if (m.do === 'play') return this.play(seat, String(m.card || ''), !!m.say);
    if (m.do === 'declare') return this.declare(seat, String(m.kind || ''));
    if (m.do === 'show') return this.show(seat, String(m.id || ''), m.cards);
  }

  // ---------- таймер и боты ----------
  actors() {
    if (this.phase === 'bid' || this.phase === 'play' || this.phase === 'take') return [this.turn];
    if (this.phase === 'kontra') return this.order.map((_, s) => s).filter((s) => this.sideOf(s) === this.sideOf(this.high.seat));
    return [];
  }
  arm() {
    if (this.status !== 'game') return;
    if (!['bid', 'play', 'kontra', 'take'].includes(this.phase)) return;
    clearTimeout(this.timer);
    const seats = this.actors();
    const ids = seats.map((s) => this.order[s]);
    const bots = seats.filter((s) => this.hub.isBot(this.order[s]));
    const away = ids.every((id) => this.hub.isBot(id) || !this.connected.has(id));
    const base = this.phase === 'kontra' ? T_KONTRA : this.phase === 'bid' || this.phase === 'take' ? T_BID : T_PLAY;
    this.deadline = Date.now() + base;
    if (bots.length && (this.phase !== 'kontra' || bots.length === seats.length)) {
      const ms = T_BOT[0] + Math.random() * (T_BOT[1] - T_BOT[0]);
      this.timer = setTimeout(() => this.botMove(bots[0]), ms);
      return;
    }
    const ms = away ? T_AWAY : base;
    this.timer = setTimeout(() => this.onTimeout(), ms);
  }
  onTimeout() {
    if (this.status !== 'game') return;
    if (this.phase === 'bid') return this.passBid(this.turn);
    if (this.phase === 'take') return this.takeRound === 2 && this.turn === this.dealer ? this.take(this.turn, this.bestSuitFor(this.turn, this.upcard[1]).suit) : this.passTake(this.turn);
    if (this.phase === 'kontra') return this.answerKontra(this.high.seat, false);
    if (this.phase === 'play') return this.play(this.turn, this.autoCard(this.turn));
  }
  botMove(seat) {
    if (this.status !== 'game') return;
    try {
      if (this.phase === 'take') return this.botTake(seat);
      if (this.phase === 'bid') { const b = this.botBid(seat); return b ? this.bid(seat, b.val, b.suit) : this.passBid(seat); }
      if (this.phase === 'kontra') return this.answerKontra(seat, false);
      if (this.phase === 'play') { this.botCombos(seat); return this.play(seat, this.autoCard(seat), true); }   // бот всегда говорит «Блот»/«Реблот»
    } catch (e) { console.error('blot bot', e); this.onTimeout(); }
  }
  botCombos(seat) {
    const done = this.tricksDone();
    if (done === 0 && !this.firstPlayed.has(seat) && !this.decl[seat].length) {
      this.botFound = this.botFound || {};
      this.botFound[seat] = findCombos(this.startHands[seat], this.trump).filter((c) => !(this.M.deck24 && c.kind === 'four'));
      for (const c of this.botFound[seat]) this.declare(seat, c.kind === 'four' ? 'four' : c.value === 20 ? 'terz' : String(c.value));
    }
    if (done === 1 && !this.secondPlayed.has(seat)) {
      const f = (this.botFound || {})[seat] || [];
      this.decl[seat].forEach((d, i) => { if (!d.shown && !d.failed && f[i]) this.show(seat, d.id, f[i].kind === 'seq' && f[i].value === 100 ? f[i].cards : f[i].cards); });
    }
  }
  // оценка руки бота: сколько очков примерно возьмёт его сторона с таким козырем
  botBid(seat) {
    const h = this.hands[seat];
    const k = this.M.teams ? 1.75 : this.mode === '1v1' ? 1.15 : 1.35;
    let best = null;
    for (const s of ['S', 'C', 'D', 'H', 'N']) {
      let est = 0;
      for (const c of h) est += cardPts(c, s);
      const trumps = s === 'N' ? 0 : h.filter((c) => suit(c) === s).length;
      if (s !== 'N') { est += trumps * 7; if (!h.includes('J' + s)) est -= 15; if (trumps < (this.M.hand / 3)) est -= 25; }
      else { const aces = h.filter((c) => rank(c) === 'A').length; if (aces < Math.ceil(this.M.hand / 4)) est -= 40; }
      for (const c of findCombos(h, s)) est += c.value * 0.8;
      if (s !== 'N' && h.includes('K' + s) && h.includes('Q' + s)) est += 20;
      const val = Math.min(16, Math.floor((est * k) / 10));
      if (!best || val > best.val) best = { val, suit: s };
    }
    const need = this.minBid();
    if (!best || best.val < need) return null;
    if (this.high && this.sideOf(this.high.seat) === this.sideOf(seat) && best.val < need + 2) return null;   // партнёр уже заказал — не перебиваем без нужды
    return { val: need, suit: best.suit };
  }
  // ход за бота (и за игрока, у которого кончилось время)
  autoCard(seat) {
    const L = this.legal(seat), tr = this.trump;
    if (L.length === 1) return L[0];
    const isT = (c) => tr !== 'N' && suit(c) === tr;
    const byPts = (a, b) => cardPts(a, tr) - cardPts(b, tr) || strength(a, tr) - strength(b, tr);
    const mySide = this.sideOf(seat);
    if (!this.trick.length) {
      const bidderSide = this.high && this.sideOf(this.high.seat) === mySide;
      const trumps = L.filter(isT).sort((a, b) => strength(b, tr) - strength(a, tr));
      if (bidderSide && trumps.length && ['J', '9'].includes(rank(trumps[0]))) return trumps[0];
      const aces = L.filter((c) => !isT(c) && rank(c) === 'A');
      if (aces.length) return aces[0];
      const plain = L.filter((c) => !isT(c)).sort(byPts);
      return (plain[0] || L.slice().sort(byPts)[0]);
    }
    const wi = trickWinner(this.trick, tr), w = this.trick[wi];
    const last = this.trick.length === this.n - 1;
    if (this.M.teams && this.sideOf(w.seat) === mySide) {
      // партнёр берёт: отдаём ему очки, если его карту не перебьют (последние ходим или он ходит старшей)
      const sorted = L.slice().sort((a, b) => (isT(a) - isT(b)) || byPts(b, a));
      return last ? sorted[0] : L.slice().sort(byPts)[0];
    }
    const wins = L.filter((c) => { const t = [...this.trick, { seat, card: c }]; return t[trickWinner(t, tr)].seat === seat; });
    if (wins.length) {
      wins.sort((a, b) => strength(a, tr) - strength(b, tr));
      return last ? wins.sort(byPts)[0] : wins[wins.length - 1];
    }
    return L.slice().sort((a, b) => (isT(a) - isT(b)) || byPts(a, b))[0];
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
    const seat = this.seatOf(forId);
    const game = this.status === 'game' || this.status === 'ended';
    const humans = this.order.filter((id) => !this.hub.isBot(id));
    return {
      kind: 'blot', id: this.id, name: this.name, hostId: this.hostId, skin: this.skin || 'classic', mode: this.mode, max: this.max, target: this.target, media: this.media,
      status: this.status, phase: this.phase, spectator: false, spectatorIds: [], teams: this.M.teams, withBots: this.withBots,
      players: this.order.map((id, s) => ({ ...this.hub.publicUser(id), connected: this.hub.isBot(id) || this.connected.has(id), seat: s, side: this.sideOf(s),
        cards: game && this.hands[s] ? this.hands[s].length : 0, tricks: game && this.tricks ? this.tricks[s] : 0, back: this.hub.cardBack(id), clown: this.clowns.has(id) })),
      speakers: this.media ? humans : [], cams: this.media ? humans : [],
      mySeat: seat, hand: game && seat >= 0 ? this.hands[seat] || [] : [],
      legal: seat >= 0 ? this.legal(seat) : [],
      dealer: this.dealer, turn: this.turn, leader: this.leader, actors: this.status === 'game' ? this.actors() : [],
      upcard: this.phase === 'take' ? this.upcard : null, takeRound: this.takeRound || 0, mustChoose: this.phase === 'take' && this.takeRound === 2 && this.turn === this.dealer,
      bids: this.bids || [], high: this.high || null, minBid: this.phase === 'bid' ? this.minBid() : null, kontra: this.kontra || 0, kontraBy: this.kontraBy,
      canKontra: this.phase === 'bid' && !!this.high && !this.kontra && seat >= 0 && this.sideOf(seat) !== this.sideOf(this.high.seat),
      trump: this.trump, trick: this.trick, lastTrick: this.lastTrick,
      // объявления всех игроков (что сказали) и показанные карты
      decls: (this.decl || []).flatMap((list, st) => list.map((d) => ({ seat: st, type: d.type, name: DECL_TYPES[d.type], failed: d.failed,
        shown: d.shown ? { name: d.shown.name, suit: d.shown.suit || null, cards: d.shown.cards, value: d.shown.value, counted: this.combosShown ? this.combos.counted.includes(d.shown) : null } : null }))),
      myDecl: seat >= 0 && this.decl && this.decl[seat] ? this.decl[seat].map((d) => ({ id: d.id, type: d.type, name: DECL_TYPES[d.type], done: !!d.shown || d.failed })) : [],
      canDeclare: this.phase === 'play' && !!this.decl && seat >= 0 && this.tricksDone() === 0 && !this.firstPlayed.has(seat),
      canShow: this.phase === 'play' && !!this.decl && seat >= 0 && this.tricksDone() === 1 && !this.secondPlayed.has(seat) && this.decl[seat].some((d) => !d.shown && !d.failed),
      startHand: this.phase === 'play' && seat >= 0 && this.tricksDone() === 1 && this.startHands ? this.startHands[seat] : [],
      belote: this.beloteSaid && this.beloteSaid.length ? this.belote : null, beloteSaid: this.beloteSaid ? this.beloteSaid.length : 0,
      scores: this.scores, history: this.history.slice(-12), dealNo: this.dealNo, dealResult: this.dealResult, winnerSide: this.winnerSide,
      results: this.status === 'ended' ? this.results : null, deadline: this.deadline,
      chat: this.chat.slice(-40), log: this.log.slice(-15),
    };
  }
  broadcast() { for (const id of this.order) if (!this.hub.isBot(id)) this.hub.sendTo(id, { type: 'btable', table: this.view(id) }); }
  summary() {
    return { kind: 'blot', id: this.id, name: this.name, players: this.order.length, max: this.max, status: this.status, media: this.media, mode: this.mode, target: this.target,
      host: this.hub.name(this.hostId), hostAvatar: this.hub.publicUser(this.hostId)?.avatar || 'a1' };
  }
}

module.exports = { validCombo, BlotTable, MODES, TARGETS, cardPts, trickWinner, legalCards, findCombos, cmpCombo, strength };
