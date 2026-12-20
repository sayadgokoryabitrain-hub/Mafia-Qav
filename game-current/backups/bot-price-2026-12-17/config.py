"""Все настройки бота в одном месте."""
import os
from datetime import timedelta, timezone

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

BOT_NAME = "Mafia QAV"


def _read_token() -> str:
    tok = os.environ.get("BOT_TOKEN", "").strip()
    if tok:
        return tok
    path = os.path.join(BASE_DIR, "bot_token.txt")
    try:
        with open(path, encoding="utf-8") as f:
            return f.read().strip()
    except OSError:
        return ""


BOT_TOKEN = _read_token()

# ---------------------------------------------------------------- официальный канал
# NEWS_URL — только ссылка для кнопки «Новости» в меню (может быть закрытой, вида t.me/+...).
# ВАЖНО: по ссылке-приглашению t.me/+... бот писать в канал НЕ может.
# Куда публиковать, бот узнаёт сам: просто добавь бота в канал администратором
# с правом «Публикация сообщений» — он запомнит id канала автоматически.
# Либо: /setchannel -100xxxxxxxxxx (или @username), либо перешли боту любой пост из канала.
NEWS_URL = os.environ.get("NEWS_URL", "https://t.me/+q8lh7DTWj7NmMWVi")
NEWS_CHANNEL = os.environ.get("NEWS_CHANNEL", "")   # необязательно: -100... или @username
CHANNEL_LANG = os.environ.get("CHANNEL_LANG", "ru")  # язык постов в канале: ru / en / hy
POST_GAME_RESULTS = False   # публиковать ли итог КАЖДОЙ партии (при многих играх это спам)
ALLTIME_POST = "week"       # топ за всё время: "day" — каждый день, "week" — раз в неделю, "" — не публиковать
CHANNEL_TOP_SIZE = 10       # сколько мест в постах-топах

# Админы. Впиши свой id сюда или в переменную окружения ADMIN_IDS (через запятую).
ADMIN_IDS: set[int] = {7658522877}
ADMIN_IDS |= {int(x) for x in os.environ.get("ADMIN_IDS", "").replace(" ", "").split(",") if x.isdigit()}

DB_FILE = os.environ.get("DB_FILE", os.path.join(BASE_DIR, "mafia_qav_data.json"))

# ================================================================ конструктор ботов
# Основной бот продаёт «свой мафия-бот» за BOT_PRICE_USD на BOT_DAYS дней.
# Купленные боты запускаются основным ботом автоматически, каждый — отдельным процессом
# этого же скрипта с переменной MAFIA_CHILD=1 и своей базой в папке franchise/<id владельца>/.
BOT_PRICE_USD = "25.00"
BOT_DAYS = 30
FRANCHISE_DIR = os.path.join(BASE_DIR, "franchise")

CHILD_MODE = os.environ.get("MAFIA_CHILD", "") == "1"   # этот процесс — бот, созданный через конструктор
PARENT_BOT = os.environ.get("PARENT_BOT", "").lstrip("@")   # username основного бота (для пометки «создан через»)
CHILD_OWNER_ID = int(os.environ.get("CHILD_OWNER_ID", "0") or 0)
if CHILD_MODE:
    # у дочернего бота админ — только его владелец; канал, оплаты и розыгрыши — свои/выключены
    ADMIN_IDS = {CHILD_OWNER_ID} if CHILD_OWNER_ID else set()
    NEWS_URL = os.environ.get("NEWS_URL", "")
    NEWS_CHANNEL = ""


def powered_line(lang: str = "ru") -> str:
    """Пометка в дочерних ботах: бот создан через основной бот."""
    if not CHILD_MODE or not PARENT_BOT:
        return ""
    return {
        "en": f"🤖 This bot was created with @{PARENT_BOT}",
        "hy": f"🤖 Այս բոտը ստեղծվել է @{PARENT_BOT}-ի միջոցով",
    }.get(lang, f"🤖 Бот создан через @{PARENT_BOT}")
OLD_STATS_FILE = os.environ.get("STATS_FILE", os.path.join(BASE_DIR, "mafia_qav_stats.json"))

# Часовой пояс для «дня» и «недели» в топах (Ереван, UTC+4)
TZ = timezone(timedelta(hours=4))

# ---------------------------------------------------------------- игра
MIN_PLAYERS = 4
MAX_PLAYERS = 30
NIGHT_SECONDS = 45
DAY_SECONDS = 90
VOTE_SECONDS = 45
LOBBY_TTL = 3600
MAX_ROUNDS = 25
MAX_IDLE_ROUNDS = 3
MAX_MSG_LEN = 500

# ---------------------------------------------------------------- нагрузка
MAX_ACTIVE_GAMES = 100      # одновременно идущих игр
API_RATE = 25.0             # запросов к Telegram в секунду (лимит Telegram ≈ 30)
LOW_PRIORITY_MAX_WAIT = 2.0 # обновления таймера пропускаются, если очередь длиннее (сек)
DB_FLUSH_SECONDS = 10       # как часто сбрасывать базу на диск

# ---------------------------------------------------------------- очки рейтинга
PTS = {"kill": 3, "save": 4, "find": 3, "guard": 5, "block": 2, "vote": 2}
WIN_PTS = 10
PLAY_PTS = 1
RANKS = [(0, "rank0"), (30, "rank1"), (100, "rank2"), (250, "rank3"), (600, "rank4")]

# ---------------------------------------------------------------- монеты
COIN_PLAY = 5               # за участие в партии
COIN_WIN = 15               # за победу
COIN_TASK = 2               # за каждое задание
VIP_COIN_BONUS = 0.5        # +50% монет для VIP
BOOST_COIN_BONUS = 1.0      # +100% монет с бустом
DAILY_COIN_CAP = 600        # максимум монет за игры в сутки (VIP ×1.5) — защита от фарма
DAILY_COINS = [10, 15, 20, 25, 30, 40, 60]   # бонус дня по дням серии (VIP ×2)

# ---------------------------------------------------------------- триал и рефералы
TRIAL_DAYS = 3              # столько дней новичок открывает столы бесплатно
REF_TICKETS = 1             # билет на стол пригласившему
REF_COINS = 20
REF_WELCOME_COINS = 30      # приглашённому
# награда за число приглашённых (считаются те, кто доиграл первую партию)
REF_MILESTONES = {3: ("coins", 100), 10: ("vip", 3), 25: ("vip", 7)}

# ---------------------------------------------------------------- призы топов
PRIZES_DAY = [30, 20, 10]
PRIZES_WEEK = [150, 100, 50]
PRIZES_MONTH = [700, 400, 200]
WEEK_WINNER_VIP_DAYS = 3
MONTH_WINNER_VIP_DAYS = 14

# ---------------------------------------------------------------- магазин
# id -> (вид, значение, цена)
ITEMS = {
    "vip7": ("vip", 7, 400),
    "vip30": ("vip", 30, 1200),
    "t1": ("tickets", 1, 60),
    "t5": ("tickets", 5, 250),
    "b5": ("boost", 5, 120),
}
# титулы: id -> (эмодзи, цена). Названия — в i18n (tn_<id>)
TITLES = {
    "cool": ("😎", 80),
    "eagle": ("🦅", 150),
    "joker": ("🃏", 200),
    "gent": ("🎩", 300),
    "shadow": ("🕶", 300),
    "wolf": ("🐺", 500),
    "diamond": ("💎", 1000),
    "legend": ("🔥", 1500),
}
for _tid, (_emoji, _price) in TITLES.items():
    ITEMS[f"ti_{_tid}"] = ("title", _tid, _price)
SHOP_CATS = {
    "vip": ["vip7", "vip30"],
    "tickets": ["t1", "t5"],
    "boost": ["b5"],
    "titles": [f"ti_{k}" for k in TITLES],
}


# ================================================================ Crypto Bot (@CryptoBot → Crypto Pay)
def _read_file(name: str) -> str:
    try:
        with open(os.path.join(BASE_DIR, name), encoding="utf-8") as f:
            return f.read().strip()
    except OSError:
        return ""


# Токен приложения Crypto Pay: переменная CRYPTO_PAY_TOKEN или файл cryptopay_token.txt
CRYPTO_PAY_TOKEN = os.environ.get("CRYPTO_PAY_TOKEN", "").strip() or _read_file("cryptopay_token.txt")
if CHILD_MODE:
    CRYPTO_PAY_TOKEN = ""   # в дочерних ботах приём оплат выключен
CRYPTO_PAY_TESTNET = os.environ.get("CRYPTO_PAY_TESTNET", "") == "1"   # 1 — тестовая сеть @CryptoTestnetBot
CRYPTO_ASSETS = "USDT,TON,BTC,ETH,LTC,BNB,TRX,USDC"   # чем можно оплатить
CRYPTO_FIAT = "USD"                                    # в какой валюте указаны цены пакетов
CRYPTO_INVOICE_TTL = 3600                              # счёт живёт 1 час
CRYPTO_CHECK_SECONDS = 15                              # как часто проверять оплату

# ---------------------------------------------------------------- кристаллы 💠 (только за реальные деньги)
# id -> (кристаллов, цена в CRYPTO_FIAT)
GEM_PACKS = {
    "g1": (100, "1.00"),
    "g5": (550, "5.00"),
    "g10": (1200, "10.00"),
    "g25": (3200, "25.00"),
    "g50": (7000, "50.00"),
}
# обмен кристаллов на обычные монеты: id -> (монет, цена в кристаллах)
GEM_TO_COINS = {"x1": (1000, 50), "x5": (6000, 250)}

# ---------------------------------------------------------------- коллекционные карты (как NFT)
# Только за кристаллы 💠. Тираж ограничен, у каждой копии — свой номер (#007/50).
# Эффекты складываются, если у игрока несколько разных карт. У игрока — не больше одной копии каждой карты.
#  id: эмодзи, редкость, цена 💠, тираж, эффекты
#  эффекты: pts — +доля к очкам рейтинга, coins — +доля к монетам, vip — вечный VIP,
#           armor — переживает первое ночное нападение за партию, vote2 — голос днём считается за 2,
#           eye — в начале партии узнаёт роль одного случайного игрока, daily — +кристаллов в бонусе дня
COLLECTIBLES = {
    "godfather": {"emoji": "🎩", "rarity": "legendary", "price": 2500, "supply": 50,
                  "fx": {"pts": 0.5, "coins": 1.0, "vote2": True}},
    "phoenix":   {"emoji": "🔥", "rarity": "legendary", "price": 2000, "supply": 50,
                  "fx": {"armor": True, "pts": 0.25}},
    "crown":     {"emoji": "👑", "rarity": "epic", "price": 1500, "supply": 100,
                  "fx": {"vip": True, "daily": 5}},
    "eye":       {"emoji": "👁", "rarity": "epic", "price": 1200, "supply": 150,
                  "fx": {"eye": True}},
    "vest":      {"emoji": "🛡", "rarity": "rare", "price": 900, "supply": 250,
                  "fx": {"armor": True}},
    "gavel":     {"emoji": "⚖️", "rarity": "rare", "price": 700, "supply": 300,
                  "fx": {"vote2": True}},
    "ace":       {"emoji": "🃏", "rarity": "rare", "price": 500, "supply": 500,
                  "fx": {"pts": 0.25, "coins": 0.5}},
}
RARITY_ORDER = ["legendary", "epic", "rare"]
ANNOUNCE_CARDS = {"legendary", "epic"}   # о покупке таких карт пишем в канал


# ================================================================ Mafia QAV (мафия с камерами, Mini App)
# Игра лежит в папке mafia_cup рядом с ботом и запускается вместе с ботом (нужен Node.js).
CUP_AUTOSTART = True
CUP_PORT = int(os.environ.get("CUP_PORT", "3077"))   # порт игры на этом компьютере
# Свой домен с https, например "https://cup.example.com". Пусто — бот сам поднимет бесплатный
# временный https-адрес через Cloudflare (нужен файл tools/cloudflared.exe), адрес меняется при каждом запуске.
CUP_URL = os.environ.get("CUP_URL", "")
# Постоянный адрес: свой домен через туннель Cloudflare. Когда в папке бота появится файл
# cup_tunnel_token.txt (токен туннеля из Cloudflare), игра будет работать на https://CUP_DOMAIN
CUP_DOMAIN = os.environ.get("CUP_DOMAIN", "mafiaqav.fun")
CUP_TUNNEL_TOKEN = os.environ.get("CUP_TUNNEL_TOKEN", "").strip() or _read_file("cup_tunnel_token.txt")
CUP_CLOUDFLARED = os.environ.get("CUP_CLOUDFLARED", "")   # путь к cloudflared, если он не в папке tools
# Включил «Main Mini App» в BotFather (Bot Settings → Configure Mini App) со СВОИМ доменом? Поставь True —
# кнопки в группах будут открывать игру сразу. Пока False — кнопка ведёт в личку с ботом, а там открывается игра.
CUP_MAIN_APP = False
# Короткое имя Mini App, если создавал её через /newapp в BotFather (ссылка t.me/бот/ИМЯ). Иначе оставь пустым.
CUP_APP_NAME = os.environ.get("CUP_APP_NAME", "")
# Кнопка «Mafia QAV» слева от поля ввода в личке с ботом (заменяет кнопку «Меню» со списком команд)
CUP_MENU_BUTTON = True
if CHILD_MODE:
    CUP_URL = ""          # в ботах из конструктора Mafia QAV нет
    CUP_AUTOSTART = False
