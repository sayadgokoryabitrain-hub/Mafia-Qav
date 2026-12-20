// Настройки сервера. Меняй здесь.
module.exports = {
  port: process.env.PORT ? Number(process.env.PORT) : 3000,

  // Ускоренные таймеры для теста (FAST=1 node server.js)
  fast: process.env.FAST === '1',

  // Crypto Bot (https://t.me/CryptoBot → Crypto Pay → Create App → API Token)
  cryptoBotToken: process.env.CRYPTO_BOT_TOKEN || '',
  cryptoBotApi: process.env.CRYPTO_BOT_API || 'https://pay.crypt.bot/api', // для теста: https://testnet-pay.crypt.bot/api

  // Тестовая оплата кнопкой (без реальных денег). ВЫКЛЮЧЕНА по умолчанию.
  // Включается только явно: DEV_PAYMENTS=1 и только для локального теста, никогда в Production.
  devPayments: process.env.DEV_PAYMENTS === '1',

  // Сервера для видеосвязи. STUN хватает в одной Wi-Fi сети и на большинстве домашних сетей.
  // Для мобильного интернета (4G/5G) нужен TURN — см. README.
  iceServers: [
    { urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] },
    // { urls: 'turn:твой-сервер:3478', username: 'user', credential: 'pass' },
  ],

  // ---------- Telegram ----------
  // Тот же токен, что у mafia_qav_bot. Сервер НЕ читает сообщения бота (это делает Python-бот),
  // он только проверяет вход через Telegram и отправляет уведомления.
  // Можно указать токен напрямую, переменной BOT_TOKEN или путём к файлу bot_token.txt бота.
  botToken: process.env.BOT_TOKEN || '',
  botTokenFile: process.env.BOT_TOKEN_FILE || 'C:\\Users\\PC\\Desktop\\mafia\\bot_token.txt',
  // Короткое имя Mini App из BotFather (если создавал через /newapp). Пусто = главное Mini App бота.
  appShortName: process.env.APP_SHORT_NAME || '',
  // Адрес сайта игры (https), нужен для кнопки «Открыть в браузере»
  publicUrl: process.env.PUBLIC_URL || '',
  // Админы игры (Telegram id). Видят жалобы, могут банить. Получают жалобы в личку от бота.
  // Админ игры — ОДИН человек (Telegram id владельца). У него значок «АДМИН», жалобы, баны.
  adminTgIds: ['7658522877'],
  // Telegram-ник админа для кнопки «Написать администратору» (без @). Пусто — берётся из профиля админа в игре.
  adminUsername: process.env.ADMIN_USERNAME || '',
  // Валюты, которыми можно оплатить в Crypto Bot (цены считаются в долларах)
  cryptoAssets: 'USDT,TON,BTC,ETH,LTC,BNB,TRX,USDC',
  // Как давать ссылки на игру: 'deeplink' — через личку с ботом (работает всегда), 'direct' — сразу Mini App
  appLinkMode: process.env.APP_LINK_MODE || 'deeplink',

  // ---------- TURN от Cloudflare (видео через мобильный интернет) ----------
  // dash.cloudflare.com → Realtime → TURN → Create → скопируй Key ID и API Token
  cfTurnKeyId: process.env.CF_TURN_KEY_ID || '',
  cfTurnToken: process.env.CF_TURN_TOKEN || '',

  // Гостевой вход по нику (без Telegram). Выключено: регистрация только через Telegram.
  allowGuests: process.env.ALLOW_GUESTS === '1',

  minPlayers: 4,
  maxPlayers: 12,
  startCoins: 100,
};
