import io,sys
p=sys.argv[1]; s=io.open(p,encoding='utf-8').read()
def R(o,n,c=1):
    global s
    assert s.count(o)==c,(o[:90],s.count(o)); s=s.replace(o,n)
R("""      { id: 'star_top',   name: 'Звезда-верхушка', rarity: 'legendary', pts: 40, slot: 'top', w: 3 },
""","""      { id: 'star_top',   name: 'Звезда-верхушка', rarity: 'legendary', pts: 40, slot: 'top', w: 3 },
      // новые игрушки (рисуются эмодзи)
      { id: 'snowman_toy', name: 'Снеговик',        rarity: 'common',    pts: 7,  slot: 'o', w: 18, emoji: '⛄' },
      { id: 'deer_toy',    name: 'Олень',           rarity: 'common',    pts: 8,  slot: 'o', w: 16, emoji: '🦌' },
      { id: 'mandarin',    name: 'Мандарин',        rarity: 'common',    pts: 5,  slot: 'o', w: 22, emoji: '🍊' },
      { id: 'teddy_box',   name: 'Мишка в подарок', rarity: 'rare',      pts: 16, slot: 'u', w: 7,  emoji: '🧸' },
      { id: 'angel',       name: 'Ангел',           rarity: 'rare',      pts: 18, slot: 'o', w: 6,  emoji: '👼' },
      { id: 'santa_toy',   name: 'Дед Мороз',       rarity: 'rare',      pts: 20, slot: 'o', w: 5,  emoji: '🎅' },
      { id: 'moon',        name: 'Месяц',           rarity: 'rare',      pts: 22, slot: 'o', w: 4,  emoji: '🌙' },
      { id: 'present_gold', name: 'Золотой подарок', rarity: 'legendary', pts: 35, slot: 'u', w: 2, emoji: '🎁' },
      { id: 'crown_top',   name: 'Корона-верхушка', rarity: 'legendary', pts: 50, slot: 'top', w: 1, emoji: '👑' },
""")
R("""    digsPerDay: 3,""","""    // цвета игрушек: обычные — за коины (recolorCoins), особые — за алмазы и дают больше очков
    colors: [
      { id: 'red',    name: 'Красный',    rgb: [1.0, 0.18, 0.22] },
      { id: 'orange', name: 'Оранжевый',  rgb: [1.0, 0.55, 0.12] },
      { id: 'yellow', name: 'Жёлтый',     rgb: [1.0, 0.88, 0.2] },
      { id: 'green',  name: 'Зелёный',    rgb: [0.22, 0.85, 0.35] },
      { id: 'cyan',   name: 'Бирюзовый',  rgb: [0.2, 0.9, 0.95] },
      { id: 'blue',   name: 'Синий',      rgb: [0.25, 0.45, 1.0] },
      { id: 'purple', name: 'Фиолетовый', rgb: [0.65, 0.3, 1.0] },
      { id: 'pink',   name: 'Розовый',    rgb: [1.0, 0.4, 0.75] },
      { id: 'silver', name: 'Серебро',    rgb: [0.9, 0.93, 1.0],  diamonds: 3,  bonus: 0.05 },
      { id: 'black',  name: 'Чёрный',     rgb: [0.3, 0.3, 0.34],  diamonds: 3,  bonus: 0.05 },
      { id: 'gold',   name: 'Золото',     rgb: [1.15, 0.85, 0.3], diamonds: 5,  bonus: 0.1 },
      { id: 'rainbow', name: 'Радуга',    rgb: [1.0, 0.3, 0.3],   diamonds: 10, bonus: 0.2, anim: true },
    ],
    recolorCoins: 30,
    waterXp: 30,           // полить ёлку раз в день
    feed: [                // подкормить ёлку за алмазы — растёт быстрее
      { id: 'f1', name: 'Удобрение',      diamonds: 5,  xp: 120 },
      { id: 'f2', name: 'Волшебная вода', diamonds: 15, xp: 420 },
      { id: 'f3', name: 'Звёздная пыль',  diamonds: 40, xp: 1300 },
    ],
    digsPerDay: 3,""")
R("""    { id: 'goldcrown', name: 'Золотая корона',   price: 300, emoji: '👑' },
""","""    { id: 'goldcrown', name: 'Золотая корона',   price: 300, emoji: '👑' },
    // новые подарки за коины
    { id: 'mandarin_g', name: 'Мандарин',        price: 12,  emoji: '🍊' },
    { id: 'snowflake_g', name: 'Снежинка',       price: 18,  emoji: '❄️' },
    { id: 'balloon',   name: 'Шарик',            price: 22,  emoji: '🎈' },
    { id: 'cake',      name: 'Торт',             price: 70,  emoji: '🎂' },
    { id: 'firework',  name: 'Салют',            price: 120, emoji: '🎆' },
    { id: 'santa_g',   name: 'Дед Мороз',        price: 200, emoji: '🎅' },
""")
R("""    { id: 'dg_castle', name: 'Замок',    emoji: '🏰', diamonds: 500 },
""","""    { id: 'dg_castle', name: 'Замок',    emoji: '🏰', diamonds: 500 },
    { id: 'dg_gem',    name: 'Бриллиант', emoji: '💎', diamonds: 25 },
    { id: 'dg_unicorn', name: 'Единорог', emoji: '🦄', diamonds: 60 },
    { id: 'dg_rocket', name: 'Ракета',    emoji: '🚀', diamonds: 120 },
    { id: 'dg_plane',  name: 'Самолёт',   emoji: '✈️', diamonds: 200 },
    { id: 'dg_island', name: 'Остров',    emoji: '🏝️', diamonds: 400 },
    { id: 'dg_moon',   name: 'Луна',      emoji: '🌕', diamonds: 700 },
    { id: 'dg_galaxy', name: 'Галактика', emoji: '🌌', diamonds: 1000 },
""")
R("""  // Подарки игрокам (картинки — в app/art.js)""","""  // 🎨 Оформление стола за алмазы: видят все, кто сидит за столом, который ты создал
  tableSkins: [
    { id: 'classic', name: 'Классическое сукно', diamonds: 0 },
    { id: 'royal',   name: 'Королевский бархат', diamonds: 40 },
    { id: 'ruby',    name: 'Рубин',              diamonds: 40 },
    { id: 'ocean',   name: 'Океан',              diamonds: 40 },
    { id: 'noir',    name: 'Нуар',               diamonds: 60 },
    { id: 'ice',     name: 'Лёд',                diamonds: 60 },
    { id: 'xmas',    name: 'Новогодний',         diamonds: 80 },
    { id: 'gold',    name: 'Золото',             diamonds: 100 },
    { id: 'neon',    name: 'Неон',               diamonds: 100 },
    { id: 'armenia', name: 'Армения',            diamonds: 120 },
  ],
  // 🖌 Конструктор рамок: игрок сам собирает рамку за алмазы
  cframe: {
    diamonds: 50,
    styles: [{ id: 'ring', name: 'Кольцо' }, { id: 'double', name: 'Двойная' }, { id: 'triple', name: 'Тройная' }, { id: 'dashed', name: 'Пунктир' }],
    fx: [{ id: 'none', name: 'Без эффекта' }, { id: 'glow', name: 'Сияние' }, { id: 'pulse', name: 'Пульс' }, { id: 'fire', name: 'Огонь' }, { id: 'ice', name: 'Лёд' }, { id: 'rainbow', name: 'Радуга' }],
    emojis: ['', '👑', '💎', '🔥', '❄️', '⭐', '🎄', '🎅', '🃏', '🔫', '🌹', '🦅', '🐉', '⚡', '💀', '❤️'],
  },
  // 🏪 Рынок: игроки продают друг другу игрушки ёлки и свои рамки за алмазы. Игра берёт комиссию
  market: { fee: 0.1, maxListings: 10, maxPrice: 100000 },
  // Подарки игрокам (картинки — в app/art.js)""")
io.open(p,'w',encoding='utf-8',newline='').write(s); print('shop ok')
