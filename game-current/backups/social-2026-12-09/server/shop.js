// Каталог магазина Mafia QAV. Цены в коинах, пакеты коинов — в USDT.
module.exports = {
  frames: [
    { id: 'garland', name: 'Новогодняя гирлянда', price: 350, tag: 'Новый год' },
    { id: 'snow',    name: 'Снежная',             price: 250, tag: 'Новый год' },
    { id: 'gold',    name: 'Золотая',             price: 300 },
    { id: 'neon',    name: 'Неоновая',            price: 200 },
    { id: 'fire',    name: 'Огненная',            price: 500 },
    { id: 'ice',     name: 'Ледяная',             price: 400 },
    { id: 'blood',   name: 'Кровавая',            price: 700 },
  ],
  // 💎 Алмазный магазин: эксклюзивные рамки только за алмазы (донатная валюта) или по промокоду
  diamondFrames: [
    { id: 'royal',     name: 'Королевская',   diamonds: 120 },
    { id: 'noir',      name: 'Нуар',          diamonds: 150 },
    { id: 'galaxy',    name: 'Галактика',     diamonds: 200 },
    { id: 'dragon',    name: 'Драконья',      diamonds: 250 },
    { id: 'phoenix',   name: 'Феникс',        diamonds: 300 },
    { id: 'abyss',     name: 'Бездна',        diamonds: 220 },
    { id: 'frost',     name: 'Ледяная корона', diamonds: 280 },
    { id: 'thorns',    name: 'Шипы',          diamonds: 350 },
    { id: 'brilliant', name: 'Бриллиантовая', diamonds: 500, best: true },
  ],
  // 💎 Подарки за алмазы
  diamondGifts: [
    { id: 'dg_rose',  name: 'Роза',      emoji: '🌹', diamonds: 10 },
    { id: 'dg_ring',  name: 'Кольцо',    emoji: '💍', diamonds: 40 },
    { id: 'dg_crown', name: 'Корона',    emoji: '👑', diamonds: 80 },
    { id: 'dg_car',   name: 'Спорткар',  emoji: '🏎️', diamonds: 150 },
    { id: 'dg_yacht', name: 'Яхта',      emoji: '🛥️', diamonds: 300 },
    { id: 'dg_castle', name: 'Замок',    emoji: '🏰', diamonds: 500 },
  ],
  // 🎅 Аксессуары на камеру: даришь игроку за столом (в лобби) — и он носит их на голове/лице 30 минут, в том числе в игре
  wearMinutes: 30,
  wearables: [
    { id: 'santa',    name: 'Шапка Деда Мороза', slot: 'head',  price: 60 },
    { id: 'reindeer', name: 'Оленьи рога',       slot: 'head',  price: 70 },
    { id: 'fedora',   name: 'Шляпа гангстера',   slot: 'head',  price: 80 },
    { id: 'horns',    name: 'Рожки',             slot: 'head',  price: 70 },
    { id: 'halo',     name: 'Нимб',              slot: 'head',  price: 70 },
    { id: 'crown',    name: 'Королевская корона', slot: 'head', diamonds: 20 },
    { id: 'shades',   name: 'Тёмные очки',       slot: 'eyes',  price: 40 },
    { id: 'clown',    name: 'Нос клоуна',        slot: 'nose',  price: 30 },
    { id: 'mustache', name: 'Усы мафиози',       slot: 'lip',   price: 40 },
    { id: 'beard',    name: 'Борода Деда Мороза', slot: 'chin', price: 50 },
  ],
  // Рамки, которые нельзя купить: только за турнир или Premium
  specialFrames: {
    champion: 'Рамка чемпиона Кубка',
    premium: 'Рамка Премиум',
  },
  // Энергия: 1 партия = 1 энергия, +1 каждые 30 минут, у Premium — без ограничений
  energy: { max: 5, regenMin: 60, price1: 50, priceFull: 200 },
  // «Пиратский клад» (три в ряд): 4 сердца, +1 каждые 30 минут, сердца и бонусы — за коины
  match3: {
    hearts: { max: 4, regenMin: 30, price1: 30, priceFull: 100 },
    extraMoves: { moves: 5, price: 40 },
    levels: 100,
  },
  // «Дурак»: своя валюта «Козыри» — только за победы, не продаётся и не меняется на коины
  durak: {
    reward: { first: 15, other: 10, durak: 0 },
    gifts: [
      { id: 'tomato', name: 'Помидор',          emoji: '🍅', kozyri: 5,  coins: 15 },
      { id: 'poo',    name: 'Подарочек',        emoji: '💩', kozyri: 10, coins: 30 },
      { id: 'ace',    name: 'Козырный туз',     emoji: '🃏', kozyri: 15, coins: 45 },
      { id: 'crown',  name: 'Корона победителя', emoji: '👑', kozyri: 20, coins: 60 },
      { id: 'clown',  name: 'Колпак дурака',    emoji: '🤡', kozyri: 25, coins: 75, sticky: true },
    ],
    backs: [
      { id: 'classic', name: 'Классика', kozyri: 0 },
      { id: 'red',     name: 'Бордо',    kozyri: 60 },
      { id: 'gold',    name: 'Золото',   kozyri: 150 },
      { id: 'noir',    name: 'Нуар',     kozyri: 250 },
    ],
  },
  // Авторские эффекты ника: анимация везде, где показан ник. Только красота.
  nickFx: [
    { id: 'fire',    name: 'Пламя',     emoji: '🔥', price7: 500, price30: 1500, desc: 'Ник горит живым огнём, вверх летят искры' },
    { id: 'diamond', name: 'Бриллиант', emoji: '💎', price7: 500, price30: 1500, desc: 'Сияние и бегущий блеск по нику' },
    { id: 'storm',   name: 'Молния',    emoji: '⚡', price7: 300, price30: 900,  desc: 'Голубое свечение и вспышки разряда' },
    { id: 'neon',    name: 'Неон',      emoji: '🌈', price7: 300, price30: 900,  desc: 'Переливающаяся неоновая вывеска' },
    { id: 'frost',   name: 'Лёд',       emoji: '❄️', price7: 300, price30: 900,  desc: 'Ледяные буквы и иней' },
    { id: 'blood',   name: 'Кровь',     emoji: '🩸', price7: 300, price30: 900,  desc: 'Тёмно-красный ник со стекающими каплями' },
  ],
  roleCards: [
    { id: 'mafia',   name: 'Карта Мафии',   price: 150, desc: 'В следующей игре ты точно мафия' },
    { id: 'sheriff', name: 'Карта Шерифа',  price: 120, desc: 'В следующей игре ты точно шериф' },
    { id: 'doctor',  name: 'Карта Доктора', price: 100, desc: 'В следующей игре ты точно доктор' },
  ],
  vip: [
    { id: 'vip7',  name: 'Premium на 7 дней',  price: 400,  days: 7 },
    { id: 'vip30', name: 'Premium на 30 дней', price: 1200, days: 30, best: true },
  ],
  vipPerks: [
    ['coin',   'x2 коинов за каждую игру'],
    ['crown',  'Золотой ник и корона в игре'],
    ['frame',  'Эксклюзивная рамка Premium'],
    ['lock',   'Закрытые столы с паролем'],
    ['clan',   'Создание клана со скидкой 50%'],
  ],
  // За деньги продаются только алмазы 💎 ($1 = 10 💎). Коины — только за игру, задания и призы
  packs: [
    { id: 'd1', diamonds: 50,   usdt: 5 },
    { id: 'd2', diamonds: 110,  usdt: 10,  bonus: '+10%' },
    { id: 'd3', diamonds: 300,  usdt: 25,  bonus: '+20%', hot: true },
    { id: 'd4', diamonds: 650,  usdt: 50,  bonus: '+30%' },
    { id: 'd5', diamonds: 1400, usdt: 100, bonus: '+40%' },
  ],
  roleCardsPerDay: 3,
  roleCardsForSale: false,   // карты ролей отключены: не продаются и не выдаются
  // Ивент «Наряди ёлку»: ничего не продаётся, всё — за игру
  tree: {
    until: process.env.TREE_UNTIL || '2027-01-07T20:00:00Z',   // 8 января 00:00 по Еревану
    decor: [
      { id: 'ball_red',   name: 'Красный шар',     rarity: 'common',    pts: 5,  slot: 'o', w: 30 },
      { id: 'ball_blue',  name: 'Синий шар',       rarity: 'common',    pts: 5,  slot: 'o', w: 30 },
      { id: 'candy',      name: 'Леденец',         rarity: 'common',    pts: 4,  slot: 'o', w: 26 },
      { id: 'bell',       name: 'Колокольчик',     rarity: 'common',    pts: 6,  slot: 'o', w: 22 },
      { id: 'gift_box',   name: 'Подарок',         rarity: 'common',    pts: 6,  slot: 'u', w: 22 },
      { id: 'ball_gold',  name: 'Золотой шар',     rarity: 'rare',      pts: 12, slot: 'o', w: 10 },
      { id: 'snowflake',  name: 'Снежинка',        rarity: 'rare',      pts: 10, slot: 'o', w: 10 },
      { id: 'lights',     name: 'Гирлянда',        rarity: 'rare',      pts: 15, slot: 'o', w: 8 },
      { id: 'gift_big',   name: 'Большой подарок', rarity: 'rare',      pts: 14, slot: 'u', w: 8 },
      { id: 'heart_gold', name: 'Золотое сердце',  rarity: 'legendary', pts: 30, slot: 'o', w: 2 },
      { id: 'star_top',   name: 'Звезда-верхушка', rarity: 'legendary', pts: 40, slot: 'top', w: 3 },
    ],
    paints: [
      { id: 'green', name: 'Зелёная',  pts: 0,  w: 0 },
      { id: 'snow',  name: 'Снежная',  pts: 10, w: 5 },
      { id: 'blue',  name: 'Голубая',  pts: 10, w: 5 },
      { id: 'pink',  name: 'Розовая',  pts: 12, w: 4 },
      { id: 'gold',  name: 'Золотая',  pts: 25, w: 1 },
    ],
    digsPerDay: 3,
    digEmpty: 25,          // шанс пустого сугроба, %
    paintChance: 8,        // шанс найти краску вместо игрушки, %
    varietyBonus: 3,       // очков за каждый разный вид игрушки на ёлке
    likePts: 5,            // очков за лайк
    prizes: [
      { places: [1, 1],  coins: 5000, badge: 'tree_gold',   name: 'Золотая ёлка 2027',   kind: 'gold' },
      { places: [2, 2],  coins: 3000, badge: 'tree_silver', name: 'Серебряная ёлка 2027', kind: 'silver' },
      { places: [3, 3],  coins: 2000, badge: 'tree_bronze', name: 'Бронзовая ёлка 2027', kind: 'bronze' },
      { places: [4, 10], coins: 1000, badge: 'tree_top10',  name: 'Лучшие ёлки 2027',    kind: 'blue' },
    ],
  },
  // Подарки игрокам (картинки — в app/art.js)
  gifts: [
    { id: 'ball',      name: 'Ёлочная игрушка', price: 40 },
    { id: 'candy',     name: 'Леденец',          price: 30 },
    { id: 'tree',      name: 'Ёлка',             price: 60 },
    { id: 'snowman',   name: 'Снеговик',         price: 90 },
    { id: 'gift',      name: 'Подарок',          price: 120 },
    { id: 'champagne', name: 'Шампанское',       price: 150 },
    { id: 'deer',      name: 'Олень',            price: 250 },
    { id: 'star',      name: 'Золотая звезда',   price: 400 },
    // подарки «как в знакомствах»: летят через стол к игроку с анимацией (рисуются эмодзи)
    { id: 'heart',     name: 'Сердце',           price: 10,  emoji: '❤️' },
    { id: 'coffee',    name: 'Кофе',             price: 15,  emoji: '☕' },
    { id: 'tulip',     name: 'Тюльпан',          price: 20,  emoji: '🌷' },
    { id: 'kiss',      name: 'Поцелуй',          price: 25,  emoji: '💋' },
    { id: 'choco',     name: 'Шоколад',          price: 30,  emoji: '🍫' },
    { id: 'cigar',     name: 'Сигара',           price: 35,  emoji: '🚬' },
    { id: 'martini',   name: 'Мартини',          price: 45,  emoji: '🍸' },
    { id: 'tequila',   name: 'Текила',           price: 50,  emoji: '🥃' },
    { id: 'wine',      name: 'Вино',             price: 60,  emoji: '🍷' },
    { id: 'bouquet',   name: 'Букет',            price: 80,  emoji: '💐' },
    { id: 'teddy',     name: 'Мишка',            price: 100, emoji: '🧸' },
    { id: 'goldcrown', name: 'Золотая корона',   price: 300, emoji: '👑' },
  ],
  // Новогодняя рулетка: 1 бесплатный спин в день, дальше за коины. weight — шанс
  roulette: {
    spinPrice: 150,
    prizes: [
      { id: 'c50',   label: '50',        type: 'coins', value: 50,   weight: 30 },
      { id: 'g1',    label: 'Подарок',   type: 'gift',  value: 'tree', weight: 16 },
      { id: 'c100',  label: '100',       type: 'coins', value: 100,  weight: 14 },
      { id: 'en2',   label: '⚡2',        type: 'energy', value: 2,  weight: 12 },
      { id: 'snow',  label: 'Рамка',     type: 'frame', value: 'snow', weight: 6 },
      { id: 'c250',  label: '250',       type: 'coins', value: 250,  weight: 10 },
      { id: 'enF',   label: '⚡MAX',      type: 'energy', value: 99, weight: 4 },
      { id: 'c500',  label: '500',       type: 'coins', value: 500,  weight: 5 },
      { id: 'vip1',  label: 'Premium',   type: 'vip',   value: 1,    weight: 3 },
      { id: 'garl',  label: 'Гирлянда',  type: 'frame', value: 'garland', weight: 3 },
      { id: 'c1000', label: '1000',      type: 'coins', value: 1000, weight: 1 },
    ],
  },
  // Ежедневные задания: каждому игроку 3 из списка
  tasks: [
    { id: 'play2',  text: 'Сыграй 2 игры',          goal: 2, kind: 'games', coins: 60, energy: 1 },
    { id: 'play4',  text: 'Сыграй 4 игры',          goal: 4, kind: 'games', coins: 120, spins: 1 },
    { id: 'win1',   text: 'Победи 1 раз',           goal: 1, kind: 'wins',  coins: 80, energy: 1 },
    { id: 'win2',   text: 'Победи 2 раза',          goal: 2, kind: 'wins',  coins: 150, spins: 1 },
    { id: 'gift1',  text: 'Подари подарок игроку',  goal: 1, kind: 'gifts', coins: 50,  spins: 1 },
    { id: 'react5', text: 'Отправь 5 реакций за столом', goal: 5, kind: 'reacts', coins: 40, energy: 1 },
    { id: 'clan1',  text: 'Вложи коины в казну клана', goal: 1, kind: 'clanDeposit', coins: 40 },
  ],
  // Новогодний квест до 7 января
  quest: { goal: 15, until: '2027-01-08', reward: 'santa', title: '15 игр до 7 января' },
  specialFramesExtra: { santa: 'Рамка «Дед Мороз»' },
  // Уровни клана по сумме вкладов в казну
  clanLevels: [0, 2000, 6000, 15000, 40000],

  // Донат: любая сумма в долларах, оплата любой криптой через Crypto Bot
  donate: { diamondsPerUsd: 10, presets: [5, 10, 25, 50, 100, 200], min: 1, max: 1000 },
  clanPrice: 1000,
  clanMax: 20,
  // Турниры
  tour: {
    pointsWin: 3, pointsLoss: 1,
    monthPrizes: [300, 150, 75],       // 💎 алмазы топ-3 месяца + золотой / серебряный / бронзовый кубок (1 место — ещё рамка чемпиона)
    clanPrizes: [2000, 1000, 500],     // коины КАЖДОМУ участнику топ-3 кланов месяца
  },
};
