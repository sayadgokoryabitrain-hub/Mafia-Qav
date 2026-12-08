// Демонстрационные данные для визуального прототипа (Preview).
// Ни один реальный аккаунт, баланс или платёж здесь не используется.

export const DEMO_PLAYER = {
  id: 'demo_me',
  name: 'Гость',
  level: 14,
  xp: 640,
  xpNext: 1000,
  rating: 1482,
  coins: 12500,
  diamonds: 85,
  vipUntil: null,
  stats: {
    games: 236,
    wins: 131,
    losses: 105,
    bestStreak: 9,
    mvp: 27,
    roles: { civilian: 118, mafia: 52, don: 14, sheriff: 31, doctor: 21 },
    roleWins: { civilian: 61, mafia: 31, don: 9, sheriff: 18, doctor: 12 },
  },
  achievements: ['first_win', 'sheriff_10', 'streak_5', 'mvp_25'],
};

export const BOT_NAMES = [
  'Арам', 'Лилит', 'Давид', 'Ани', 'Карен', 'Мариам', 'Гор', 'Нарек',
  'Сона', 'Тигран', 'Ева', 'Артур', 'Нане', 'Самвел', 'Седа', 'Левон',
];

export const DEMO_ROOMS = [
  { id: 'r-classic', name: 'Классика вечером', mode: 'classic', players: 9, max: 12, status: 'waiting', host: 'Лилит', camera: true, vip: false, fee: 0 },
  { id: 'r-sport', name: 'Спортивная мафия', mode: 'sport', players: 10, max: 10, status: 'playing', host: 'Давид', camera: true, vip: false, fee: 100 },
  { id: 'r-quick', name: 'Быстрая игра', mode: 'quick', players: 5, max: 8, status: 'waiting', host: 'Карен', camera: false, vip: false, fee: 0 },
  { id: 'r-vip', name: 'VIP-стол', mode: 'classic', players: 7, max: 12, status: 'waiting', host: 'Мариам', camera: true, vip: true, fee: 500 },
  { id: 'r-night', name: 'Ночной город', mode: 'classic', players: 12, max: 12, status: 'playing', host: 'Тигран', camera: true, vip: false, fee: 0 },
];

export const ONLINE_PLAYERS = [
  { id: 'u1', name: 'Лилит', rating: 1810, status: 'playing', vip: true },
  { id: 'u2', name: 'Арам', rating: 1655, status: 'lobby', vip: false },
  { id: 'u3', name: 'Ани', rating: 1590, status: 'lobby', vip: true },
  { id: 'u4', name: 'Давид', rating: 1544, status: 'playing', vip: false },
  { id: 'u5', name: 'Сона', rating: 1420, status: 'lobby', vip: false },
  { id: 'u6', name: 'Гор', rating: 1388, status: 'playing', vip: false },
  { id: 'u7', name: 'Ева', rating: 1301, status: 'lobby', vip: false },
  { id: 'u8', name: 'Нарек', rating: 1250, status: 'lobby', vip: false },
];

// Магазин: монеты покупаются за алмазы, алмазы — «за деньги» (только демо),
// VIP — за алмазы. Цены в деньгах показаны условно и ничего не списывают.
export const SHOP = {
  coins: [
    { id: 'c1', kind: 'coins', amount: 1000, bonus: 0, price: { diamonds: 10 } },
    { id: 'c2', kind: 'coins', amount: 5500, bonus: 10, price: { diamonds: 50 }, tag: 'popular' },
    { id: 'c3', kind: 'coins', amount: 12000, bonus: 20, price: { diamonds: 100 } },
    { id: 'c4', kind: 'coins', amount: 65000, bonus: 30, price: { diamonds: 500 }, tag: 'best' },
  ],
  diamonds: [
    { id: 'd1', kind: 'diamonds', amount: 50, bonus: 0, price: { money: '0.99 $' } },
    { id: 'd2', kind: 'diamonds', amount: 270, bonus: 8, price: { money: '4.99 $' }, tag: 'popular' },
    { id: 'd3', kind: 'diamonds', amount: 580, bonus: 16, price: { money: '9.99 $' } },
    { id: 'd4', kind: 'diamonds', amount: 1250, bonus: 25, price: { money: '19.99 $' }, tag: 'best' },
  ],
  vip: [
    { id: 'v1', kind: 'vip', days: 7, price: { diamonds: 60 } },
    { id: 'v2', kind: 'vip', days: 30, price: { diamonds: 200 }, tag: 'popular' },
    { id: 'v3', kind: 'vip', days: 90, price: { diamonds: 500 }, tag: 'best' },
  ],
};

export const VIP_PERKS = ['vip.perk.frame', 'vip.perk.rooms', 'vip.perk.bonus', 'vip.perk.badge'];

export const CHAT_LINES = [
  'Всем привет!', 'Я мирный, честно', 'Подозреваю {n}', 'Слишком тихо сидит {n}…',
  'Шериф, вскрывайся', 'Голосую за {n}', 'Доверяю {n}', 'Кто вчера молчал?', 'Не торопимся',
];
