"""Мафия в Telegram-группах (платная активация чата).

Как работает:
  * бота добавляют в группу; пока чат не оплачен, бот предлагает купить активацию
    (GROUP_PRICE_USD через @CryptoBot). После оплаты чат активируется сразу.
  * /game — открыть набор. Игроки жмут «Присоединиться» → бот пишет им в личку.
  * роли и ночные действия — в личке, мафия переписывается между собой в личке ночью.
  * утро, обсуждение и голосование — в группе.
  * мёртвые и (ночью) все игроки не могут писать в группу — бот удаляет их сообщения,
    если он админ с правом «Удаление сообщений».

Админ бота: /grant_group [chat_id] [срок] — активировать чат вручную (в группе — без id).
Срок: 1w — неделя, 10d — 10 дней, 2m — 2 месяца, 1y — год, forever — навсегда. Без срока — 1 месяц.
/revoke_group <chat_id>, /groups — список активированных чатов.
"""
import asyncio
import html
import logging
import random
import time
from collections import Counter

from telegram import InlineKeyboardButton as Btn, InlineKeyboardMarkup as Kb, Update
from telegram.constants import ChatMemberStatus, ChatType, ParseMode
from telegram.error import TelegramError
from telegram.ext import ContextTypes

from . import config as C, cryptopay, db
from .core import KILLERS, MAFIA_TEAM, USER_TABLE, check_win, composition, effective_off, is_bad, make_roles, team_of
from . import roles_extra as RX
from .i18n import _ as T, tr
from .net import qa, safe_edit, safe_send

log = logging.getLogger("mafia_qav.group")

# ---------------------------------------------------------------- настройки
GROUP_PRICE_USD = getattr(C, "GROUP_PRICE_USD", "20.00")   # цена активации чата
GROUP_DAYS = getattr(C, "GROUP_DAYS", 30)                  # оплата $20 = 30 дней (1 месяц)
REMIND_DAYS = 3                                            # за сколько дней напомнить о продлении
NIGHT_SECONDS = getattr(C, "GROUP_NIGHT_SECONDS", 60)
DAY_SECONDS = getattr(C, "GROUP_DAY_SECONDS", 120)
VOTE_SECONDS = getattr(C, "GROUP_VOTE_SECONDS", 60)
LAST_WORD_SECONDS = 30
MIN_PLAYERS = getattr(C, "GROUP_MIN_PLAYERS", C.MIN_PLAYERS)
MAX_PLAYERS = getattr(C, "GROUP_MAX_PLAYERS", 30)

NIGHT_ROLES = {"mafia", "don", "maniac", "doctor", "sheriff", "courtesan", "bodyguard", "lawyer", "hobo", "tracker"}
TASK_ICONS = {"kill": "🔪", "save": "💉", "find": "🕵️", "guard": "🛡", "block": "💋", "vote": "🗳"}

BOT = {"username": ""}

# ================================================================ тексты (ru / en / hy)
T("g_reg",
  "🎭 <b>Набор в игру «Мафия»</b>\n\nНажми «Присоединиться» — бот напишет тебе в личку.\n\n"
  "<b>Игроки ({n}):</b>\n{list}\n\n▶️ Игру запускает админ чата кнопкой «Начать игру» или /begin · минимум {min}",
  "🎭 <b>Mafia — registration</b>\n\nPress «Join» — the bot will message you privately.\n\n"
  "<b>Players ({n}):</b>\n{list}\n\n▶️ A chat admin starts the game with «Start the game» or /begin · minimum {min}",
  "🎭 <b>Գրանցում «Մաֆիա» խաղին</b>\n\nՍեղմիր «Միանալ» — բոտը կգրի քեզ անձնականում։\n\n"
  "<b>Խաղացողներ ({n})՝</b>\n{list}\n\n▶️ Խաղը սկսում է չատի ադմինը «Սկսել խաղը» կոճակով կամ /begin հրամանով · նվազագույնը {min}")
T("g_reg_empty", "— пока никого —", "— nobody yet —", "— դեռ ոչ ոք —")
T("g_btn_join", "🎭 Присоединиться", "🎭 Join", "🎭 Միանալ")
T("g_btn_bot", "🤖 Открыть бота", "🤖 Open the bot", "🤖 Բացել բոտը")
T("g_btn_new", "🔁 Новая игра", "🔁 New game", "🔁 Նոր խաղ")
T("g_btn_ready", "✅ Готов к голосованию ({a}/{b})", "✅ Ready to vote ({a}/{b})", "✅ Պատրաստ եմ քվեարկել ({a}/{b})")
T("g_btn_nobody", "🙅 Никого", "🙅 Nobody", "🙅 Ոչ ոքի")
T("g_btn_buy", "💳 Активировать за ${price}", "💳 Activate for ${price}", "💳 Ակտիվացնել ${price}-ով")
T("g_reg_cancel", "❌ Набор отменён: нужно минимум {min} игроков.", "❌ Registration cancelled: at least {min} players needed.",
  "❌ Գրանցումը չեղարկվեց․ պետք է առնվազն {min} խաղացող։")
T("g_stopped", "⛔ Игра остановлена.", "⛔ The game was stopped.", "⛔ Խաղը դադարեցվեց։")
T("g_already", "Игра в этом чате уже идёт.", "A game is already running in this chat.", "Այս չատում խաղն արդեն ընթանում է։")
T("g_extended", "⏳ Набор продлён на {s} сек.", "⏳ Registration extended by {s} s.", "⏳ Գրանցումը երկարացվեց {s} վ-ով։")
T("g_btn_begin", "▶️ Начать игру", "▶️ Start the game", "▶️ Սկսել խաղը")
T("g_no_timer", "Таймера набора нет: игру запускает админ чата — /begin.", "There is no registration timer: a chat admin starts the game with /begin.",
  "Գրանցման ժամաչափ չկա․ խաղը սկսում է չատի ադմինը՝ /begin։")
T("g_only_admin", "Начать игру может только админ чата.", "Only a chat admin can start the game.", "Խաղը սկսել կարող է միայն չատի ադմինը։")
T("g_need_min", "Пока мало игроков: нужно минимум {min}, сейчас {n}.", "Not enough players yet: at least {min} needed, now {n}.",
  "Խաղացողները դեռ քիչ են․ պետք է առնվազն {min}, հիմա՝ {n}։")
T("g_not_admin", "Это может сделать только админ чата или тот, кто начал набор.",
  "Only a chat admin or whoever opened registration can do this.",
  "Դա կարող է անել միայն չատի ադմինը կամ գրանցումը բացողը։")
T("g_joined_dm", "✅ Ты в игре в чате <b>{title}</b>. Жди начала — роль придёт сюда.",
  "✅ You joined the game in <b>{title}</b>. Wait for the start — your role will arrive here.",
  "✅ Դու խաղի մեջ ես <b>{title}</b> չատում։ Սպասիր մեկնարկին — դերդ կգա այստեղ։")
T("g_join_closed", "Набор в этом чате закрыт или ещё не начат.", "Registration in that chat is closed or not open yet.",
  "Այդ չատում գրանցումը փակ է կամ դեռ չի բացվել։")
T("g_join_full", "Мест больше нет.", "No seats left.", "Տեղեր այլևս չկան։")
T("g_join_busy", "Ты уже в игре. Сначала доиграй или выйди.", "You are already in a game. Finish or leave it first.",
  "Դու արդեն խաղի մեջ ես։ Նախ ավարտիր կամ դուրս եկիր։")
T("g_left", "{name} вышел из набора.", "{name} left registration.", "{name}-ը դուրս եկավ գրանցումից։")
T("g_started", "🎬 <b>Игра началась!</b> Игроков: {n}\nРоли розданы в личку.\n\n<b>В игре:</b> {roles}",
  "🎬 <b>The game has started!</b> Players: {n}\nRoles were sent privately.\n\n<b>In play:</b> {roles}",
  "🎬 <b>Խաղը սկսվեց։</b> Խաղացողներ՝ {n}\nԴերերը ուղարկվեցին անձնականում։\n\n<b>Խաղում են՝</b> {roles}")
T("g_night", "🌙 <b>Ночь {n}</b>\n<i>{flavor}</i>\n\nНочные роли — загляните в личку бота. ⏳ {s} сек",
  "🌙 <b>Night {n}</b>\n<i>{flavor}</i>\n\nNight roles — check your private chat with the bot. ⏳ {s} s",
  "🌙 <b>Գիշեր {n}</b>\n<i>{flavor}</i>\n\nԳիշերային դերեր — նայեք բոտի անձնական չատը։ ⏳ {s} վ")
T("g_night_dm", "🌙 <b>Ночь {n}</b> · ⏳ {s} сек\n{prompt}", "🌙 <b>Night {n}</b> · ⏳ {s} s\n{prompt}",
  "🌙 <b>Գիշեր {n}</b> · ⏳ {s} վ\n{prompt}")
T("g_choice_done", "✅ Выбор принят: {name}", "✅ Choice accepted: {name}", "✅ Ընտրությունն ընդունված է՝ {name}")
T("g_too_late", "⌛ Время вышло.", "⌛ Time is up.", "⌛ Ժամանակը սպառվեց։")
T("g_act_mafia", "🔪 Мафия выбрала жертву…", "🔪 The mafia has chosen a victim…", "🔪 Մաֆիան ընտրեց զոհին…")
T("g_act_maniac", "🪓 Маньяк вышел на охоту…", "🪓 The maniac is out hunting…", "🪓 Մանիակը դուրս եկավ որսի…")
T("g_act_doctor", "💉 Доктор вышел на ночное дежурство…", "💉 The doctor is on night duty…", "💉 Բժիշկը գիշերային հերթապահության է…")
T("g_act_sheriff", "🕵️ Комиссар ушёл на поиски…", "🕵️ The sheriff went searching…", "🕵️ Կոմիսարը գնաց որոնումների…")
T("g_act_courtesan", "💋 Любовница к кому-то заглянула…", "💋 The courtesan paid someone a visit…", "💋 Սիրուհին ինչ-որ մեկին այցելեց…")
T("g_act_bodyguard", "🛡 Телохранитель занял пост…", "🛡 The bodyguard took his post…", "🛡 Թիկնապահը զբաղեցրեց իր դիրքը…")
T("g_day", "☀️ <b>День {n}</b>\n<i>{flavor}</i>\n\n<b>Живы ({k}):</b>\n{alive}\n\nОбсуждайте, кто мафия. ⏳ {s} сек",
  "☀️ <b>Day {n}</b>\n<i>{flavor}</i>\n\n<b>Alive ({k}):</b>\n{alive}\n\nDiscuss who the mafia is. ⏳ {s} s",
  "☀️ <b>Օր {n}</b>\n<i>{flavor}</i>\n\n<b>Ողջ են ({k})՝</b>\n{alive}\n\nՔննարկեք, թե ով է մաֆիան։ ⏳ {s} վ")
T("g_vote", "🗳 <b>Голосование</b> · ⏳ {s} сек\nКого город отправит на суд?\n\n{votes}",
  "🗳 <b>Vote</b> · ⏳ {s} s\nWho will the town put on trial?\n\n{votes}",
  "🗳 <b>Քվեարկություն</b> · ⏳ {s} վ\nՈւմ կհանի քաղաքը դատի՞\n\n{votes}")
T("g_vote_done", "🗳 <b>Голосование окончено</b>\n\n{votes}", "🗳 <b>Voting is over</b>\n\n{votes}",
  "🗳 <b>Քվեարկությունն ավարտվեց</b>\n\n{votes}")
T("g_no_votes", "Пока никто не проголосовал.", "No votes yet.", "Դեռ ոչ ոք չի քվեարկել։")
T("g_only_alive", "Голосуют только живые игроки этой партии.", "Only living players of this game can vote.",
  "Քվեարկում են միայն այս խաղի ողջ խաղացողները։")
T("g_lw_prompt", "☠️ Ты выбыл. У тебя {s} сек на последнее слово — напиши его сюда, оно появится в чате.",
  "☠️ You are out. You have {s} s for your last words — write them here and they will appear in the chat.",
  "☠️ Դու դուրս ես մնացել։ Ունես {s} վ վերջին խոսքի համար — գրիր այստեղ, այն կհայտնվի չատում։")
T("g_lw", "🕯 <b>Последнее слово</b> {name}:\n«{text}»", "🕯 <b>Last words</b> of {name}:\n«{text}»",
  "🕯 <b>Վերջին խոսքը</b> {name}-ի՝\n«{text}»")
T("g_lw_sent", "Отправлено в чат.", "Sent to the chat.", "Ուղարկվեց չատ։")
T("g_dm_hint", "Ты в игре в группе — общайся там. Здесь — только роль и ночные действия.",
  "You are playing in a group — talk there. This chat is only for your role and night actions.",
  "Դու խաղում ես խմբում — խոսիր այնտեղ։ Այստեղ միայն դերդ է և գիշերային գործողությունները։")
T("g_finish_hdr", "🏁 <b>Игра окончена</b>", "🏁 <b>Game over</b>", "🏁 <b>Խաղն ավարտվեց</b>")
T("g_error", "⚠️ Ошибка в игре, партия остановлена. Начните заново: /game",
  "⚠️ A game error occurred, the match was stopped. Start again: /game",
  "⚠️ Խաղում սխալ տեղի ունեցավ, խաղը դադարեցվեց։ Սկսեք նորից՝ /game")
T("g_buy",
  "🔒 <b>Бот не активирован в этом чате.</b>\n\nИгра «Мафия» в группе — <b>${price}</b> {term}.\n"
  "Оплата через @CryptoBot (USDT, TON, BTC и др.). После оплаты бот сразу заработает здесь.",
  "🔒 <b>The bot is not activated in this chat.</b>\n\nMafia in a group costs <b>${price}</b> {term}.\n"
  "Pay via @CryptoBot (USDT, TON, BTC, etc.). The bot starts working here right after payment.",
  "🔒 <b>Բոտը ակտիվացված չէ այս չատում։</b>\n\n«Մաֆիա» խաղը խմբում՝ <b>${price}</b> {term}։\n"
  "Վճարում @CryptoBot-ով (USDT, TON, BTC և այլն)։ Վճարելուց հետո բոտը անմիջապես կաշխատի այստեղ։")
T("g_term_forever", "навсегда", "forever", "ընդմիշտ")
T("g_term_month", "за 1 месяц", "per month", "1 ամսով")
T("g_until", "Активно до: <b>{date}</b>", "Active until: <b>{date}</b>", "Ակտիվ է մինչև՝ <b>{date}</b>")
T("g_until_forever", "Активно: <b>навсегда</b>", "Active: <b>forever</b>", "Ակտիվ է՝ <b>ընդմիշտ</b>")
T("g_remind", "⏰ Активация бота в этом чате заканчивается <b>{date}</b>.\nПродлите заранее, чтобы игры не остановились.",
  "⏰ The bot activation in this chat ends on <b>{date}</b>.\nRenew in advance so games don't stop.",
  "⏰ Այս չատում բոտի ակտիվացումն ավարտվում է <b>{date}</b>։\nԵրկարացրեք նախապես, որ խաղերը չդադարեն։")
T("g_expired", "⌛ Срок активации бота в этом чате закончился.", "⌛ The bot activation in this chat has expired.",
  "⌛ Այս չատում բոտի ակտիվացման ժամկետն ավարտվեց։")
T("g_btn_renew", "💳 Продлить на месяц — ${price}", "💳 Renew for a month — ${price}", "💳 Երկարացնել 1 ամսով — ${price}")
T("g_term_days", "на {d} дн.", "for {d} days", "{d} օրով")
T("g_invoice",
  "💳 Активация бота в чате <b>{title}</b> — <b>${price}</b> {term}.\nНажми «Оплатить», затем «Проверить оплату».",
  "💳 Activating the bot in <b>{title}</b> — <b>${price}</b> {term}.\nPress «Pay», then «Check payment».",
  "💳 Բոտի ակտիվացում <b>{title}</b> չատում — <b>${price}</b> {term}։\nՍեղմիր «Վճարել», հետո «Ստուգել վճարումը»։")
T("g_btn_pay", "💳 Оплатить ${price}", "💳 Pay ${price}", "💳 Վճարել ${price}")
T("g_btn_check", "🔄 Проверить оплату", "🔄 Check payment", "🔄 Ստուգել վճարումը")
T("g_pay_wait", "Оплата ещё не поступила.", "Payment has not arrived yet.", "Վճարումը դեռ չի ստացվել։")
T("g_pay_expired", "Счёт истёк — запроси новый в группе.", "The invoice expired — request a new one in the group.",
  "Հաշիվը ժամկետանց է — նորը պահանջիր խմբում։")
T("g_pay_off", "Оплата временно недоступна. Напиши администратору бота.",
  "Payments are temporarily unavailable. Contact the bot admin.", "Վճարումը ժամանակավորապես անհասանելի է։ Գրիր բոտի ադմինին։")
T("g_pay_err", "Не удалось создать счёт. Попробуй позже.", "Could not create an invoice. Try again later.",
  "Չհաջողվեց ստեղծել հաշիվ։ Փորձիր ավելի ուշ։")
T("g_already_active", "✅ В чате <b>{title}</b> бот активирован навсегда.", "✅ The bot is active forever in <b>{title}</b>.",
  "✅ <b>{title}</b> չատում բոտը ակտիվ է ընդմիշտ։")
T("g_activated_dm", "✅ Оплата получена! Бот активирован в чате <b>{title}</b> до <b>{date}</b>. Пиши там /game.",
  "✅ Payment received! The bot is active in <b>{title}</b> until <b>{date}</b>. Send /game there.",
  "✅ Վճարումը ստացվեց։ Բոտը ակտիվացվեց <b>{title}</b> չատում մինչև <b>{date}</b>։ Գրիր այնտեղ /game։")
T("g_activated", "✅ <b>Бот активирован!</b> {until}\nНачинайте игру: /game", "✅ <b>The bot is activated!</b> {until}\nStart a game: /game",
  "✅ <b>Բոտը ակտիվացվեց։</b> {until}\nՍկսեք խաղը՝ /game")
T("g_hello",
  "🎭 <b>Я ведущий игры «Мафия».</b>\n\n/game — открыть набор\n/begin — начать игру (только админ)\n"
  "/leave — выйти из набора\n/stop — остановить игру\n\n"
  "Сделайте меня админом с правом «Удаление сообщений» — тогда мёртвые и ночью все игроки будут молчать.",
  "🎭 <b>I host Mafia games.</b>\n\n/game — open registration\n/begin — start the game (admins only)\n"
  "/leave — leave registration\n/stop — stop the game\n\n"
  "Make me an admin with «Delete messages» so that the dead (and everyone at night) stay silent.",
  "🎭 <b>Ես «Մաֆիա» խաղի վարողն եմ։</b>\n\n/game — բացել գրանցումը\n/begin — սկսել խաղը (միայն ադմին)\n"
  "/leave — դուրս գալ գրանցումից\n/stop — դադարեցնել խաղը\n\n"
  "Դարձրեք ինձ ադմին «Հաղորդագրությունների ջնջում» իրավունքով — այդ դեպքում մահացածները (և գիշերը բոլորը) կլռեն։")
T("g_lang_pick", "🌐 Язык игры в этом чате:", "🌐 Game language in this chat:", "🌐 Խաղի լեզուն այս չատում՝")

FLAVOR = {
    "night": {
        "ru": ["Город затих. Где-то хлопнула дверь, и снова тишина.",
               "Фонари гаснут один за другим. В переулке кто-то точит нож.",
               "Луна спряталась за тучи — сегодня она не хочет этого видеть.",
               "Собаки воют на окраине. Каждый запирает дверь на два замка.",
               "Туман ползёт по улицам. В такую ночь легко исчезнуть."],
        "en": ["The town falls silent. A door slams somewhere, then quiet again.",
               "Street lamps die one by one. In an alley someone sharpens a knife.",
               "The moon hides behind the clouds — it doesn't want to see this.",
               "Dogs howl at the edge of town. Everyone double-locks their door.",
               "Fog creeps through the streets. A good night to disappear."],
        "hy": ["Քաղաքը լռեց։ Ինչ-որ տեղ դուռ շրխկաց, ու նորից լռություն։",
               "Լապտերները մեկ առ մեկ հանգչում են։ Նրբանցքում ինչ-որ մեկը դանակ է սրում։",
               "Լուսինը թաքնվեց ամպերի հետևում․ այսօր նա չի ուզում սա տեսնել։",
               "Ծայրամասում շները ոռնում են։ Բոլորը դուռը կողպում են երկու կողպեքով։",
               "Մառախուղը սողում է փողոցներով։ Այսպիսի գիշերին հեշտ է անհետանալ։"],
    },
    "day": {
        "ru": ["Город просыпается и пересчитывает своих.",
               "На площади собирается толпа. Все смотрят друг на друга с подозрением.",
               "Кофе остыл, а вопрос один: кто из нас лжёт?",
               "Солнце встало, но тени никуда не делись."],
        "en": ["The town wakes up and counts its people.",
               "A crowd gathers in the square. Everyone eyes each other with suspicion.",
               "The coffee went cold, and there is only one question: who is lying?",
               "The sun is up, but the shadows haven't gone anywhere."],
        "hy": ["Քաղաքն արթնանում է ու հաշվում իրենցից ովքեր են մնացել։",
               "Հրապարակում ամբոխ է հավաքվում։ Բոլորը կասկածանքով են նայում միմյանց։",
               "Սուրճը սառել է, իսկ հարցը մեկն է՝ մեզանից ո՞վ է ստում։",
               "Արևը ծագեց, բայց ստվերները ոչ մի տեղ չեն գնացել։"],
    },
}


def flavor(lang: str, kind: str) -> str:
    d = FLAVOR[kind]
    return random.choice(d.get(lang) or d["ru"])


# ================================================================ активация чатов

def groups() -> dict:
    return db.SETTINGS.setdefault("groups", {})


def ginfo(chat_id: int) -> dict | None:
    return groups().get(str(chat_id))


def is_active(chat_id: int) -> bool:
    if C.CHILD_MODE:
        # в ботах из конструктора группы бесплатны — владелец уже оплатил бота
        g = groups().setdefault(str(chat_id), {"lang": "ru", "games": 0})
        if not g.get("forever"):
            g["forever"] = True
            db.mark_dirty()
        return True
    g = ginfo(chat_id)
    return bool(g) and (g.get("forever") or g.get("until", 0) > db.now())


def chat_lang(chat_id: int) -> str:
    g = ginfo(chat_id)
    return (g or {}).get("lang", "ru")


def activate(chat_id: int, by: int, days: int, title: str = "", how: str = "") -> dict:
    g = groups().setdefault(str(chat_id), {"lang": "ru", "games": 0})
    if days <= 0:
        g["forever"] = True
    else:
        base = db.now() if g.get("forever") else max(g.get("until", 0), db.now())
        g["forever"] = False
        g["until"] = base + days * 86400
    g["reminded"] = False
    g["expired_sent"] = False
    g["by"] = by
    g["title"] = title or g.get("title", "")
    g["how"] = how
    g["activated"] = db.now()
    db.mark_dirty()
    return g


def term_text(lang: str) -> str:
    if GROUP_DAYS <= 0:
        return tr(lang, "g_term_forever")
    if GROUP_DAYS == 30:
        return tr(lang, "g_term_month")
    return tr(lang, "g_term_days", d=GROUP_DAYS)


def fmt_date(ts: float) -> str:
    from datetime import datetime
    return datetime.fromtimestamp(ts, C.TZ).strftime("%d.%m.%Y %H:%M")


def until_text(lang: str, chat_id: int) -> str:
    g = ginfo(chat_id) or {}
    if g.get("forever"):
        return tr(lang, "g_until_forever")
    return tr(lang, "g_until", date=fmt_date(g.get("until", 0)))


def parse_term(s: str) -> int | None:
    """1w / 10d / 2m / 1y / forever → дней (0 = навсегда). None — не срок."""
    s = (s or "").strip().lower()
    if s in ("forever", "навсегда", "inf", "0"):
        return 0
    units = {"d": 1, "д": 1, "w": 7, "н": 7, "m": 30, "м": 30, "y": 365, "г": 365}
    if s[-1:] in units and s[:-1].isdigit():
        return int(s[:-1]) * units[s[-1]]
    if s.isdigit():
        return int(s)
    return None


async def tick(app):
    """Раз в минуту (из janitor): напоминание за REMIND_DAYS дней и сообщение об окончании."""
    now = db.now()
    for k, g in list(groups().items()):
        if g.get("forever") or not g.get("until"):
            continue
        chat_id = int(k)
        lang = g.get("lang", "ru")
        renew = Kb([[Btn(tr(lang, "g_btn_renew", price=GROUP_PRICE_USD),
                         url=f"https://t.me/{BOT['username']}?start=buy{chat_id}")]])
        if g["until"] <= now and not g.get("expired_sent"):
            g["expired_sent"] = True
            db.mark_dirty()
            await safe_send(app, chat_id, tr(lang, "g_expired"), renew)
        elif now < g["until"] <= now + REMIND_DAYS * 86400 and not g.get("reminded"):
            g["reminded"] = True
            db.mark_dirty()
            await safe_send(app, chat_id, tr(lang, "g_remind", date=fmt_date(g["until"])), renew)


def buy_kb(lang: str, chat_id: int):
    return Kb([[Btn(tr(lang, "g_btn_buy", price=GROUP_PRICE_USD), url=f"https://t.me/{BOT['username']}?start=buy{chat_id}")]])


async def send_buy(app, chat_id: int, lang: str):
    await safe_send(app, chat_id, tr(lang, "g_buy", price=GROUP_PRICE_USD, term=term_text(lang)), buy_kb(lang, chat_id))


# ================================================================ партия

class GGame:
    def __init__(self, chat_id: int, title: str, lang: str, starter: int):
        self.chat = chat_id
        self.title = title
        self.lang = lang
        self.starter = starter
        self.players: dict[int, str] = {}      # имя с украшениями (VIP, клан, карта)
        self.raw: dict[int, str] = {}          # чистое имя — для базы
        self.phase = "reg"          # reg / night / day / vote / ended
        self.reg_msg: int | None = None
        self.start_now = False      # админ нажал «Начать игру»
        self.roles: dict[int, str] = {}
        self.alive: set[int] = set()
        self.round = 0
        self.idle = 0
        self.night_actors: set[int] = set()
        self.night_msgs: dict[int, int] = {}
        self.acted: set[int] = set()
        self.choice: dict[int, int] = {}
        self.announced: set[str] = set()
        self.ready: set[int] = set()
        self.day_msg: int | None = None
        self.votes: dict[int, int] = {}
        self.vote_msg: int | None = None
        self.vote_end = 0.0
        self.event: asyncio.Event | None = None
        self.task: asyncio.Task | None = None
        self.tasks: dict[int, Counter] = {}
        self.fx: dict[int, dict] = {}
        self.armor_used: set[int] = set()
        self.last_word: dict[int, float] = {}
        self.solo_won: set[int] = set()     # шут, которого казнили (личная победа)
        self.promoted: set[int] = set()     # сержанты, ставшие комиссарами
        self.lucky_used: set[int] = set()   # счастливчики, уже пережившие нападение

    def tr(self, key: str, **kw) -> str:
        return tr(self.lang, key, **kw)

    def name(self, uid: int) -> str:
        return f'<a href="tg://user?id={uid}">{html.escape(self.players.get(uid, "?"))}</a>'

    def plain(self, uid: int) -> str:
        return html.escape(self.players.get(uid, "?"))

    def label(self, uid: int) -> str:
        return self.players.get(uid, "?")[:30]

    def role_name(self, role: str) -> str:
        return tr(self.lang, f"role_{role}")

    def alive_with(self, role: str) -> list[int]:
        return [u for u in self.players if u in self.alive and self.roles.get(u) == role]

    def mafia_alive(self) -> list[int]:
        return [u for u in self.players if u in self.alive and self.roles.get(u) in MAFIA_TEAM]

    def has(self, uid: int, effect: str) -> bool:
        return bool(self.fx.get(uid, {}).get(effect))

    def award(self, uid: int, task: str):
        self.tasks.setdefault(uid, Counter())[task] += 1


GAMES: dict[int, GGame] = {}
USER_GAME: dict[int, int] = {}      # игрок -> id чата, где он играет


def cleanup(g: GGame):
    g.phase = "ended"
    for u in list(g.players):
        if USER_GAME.get(u) == g.chat:
            USER_GAME.pop(u, None)
    if GAMES.get(g.chat) is g:
        GAMES.pop(g.chat, None)


async def wait_event(g: GGame, seconds: float):
    g.event = asyncio.Event()
    try:
        await asyncio.wait_for(g.event.wait(), timeout=max(0.0, seconds))
    except asyncio.TimeoutError:
        pass


# ---------------------------------------------------------------- набор

def reg_text(g: GGame) -> str:
    lst = "\n".join(f"{i}. {g.name(u)}" for i, u in enumerate(g.players, 1)) or g.tr("g_reg_empty")
    return g.tr("g_reg", n=len(g.players), list=lst, min=MIN_PLAYERS)


def reg_kb(g: GGame):
    return Kb([[Btn(g.tr("g_btn_join"), url=f"https://t.me/{BOT['username']}?start=g{g.chat}")],
               [Btn(g.tr("g_btn_begin"), callback_data=f"gbegin:{g.chat}")]])


async def refresh_reg(app, g: GGame, low: bool = True):
    if g.reg_msg and g.phase == "reg":
        await safe_edit(app, g.chat, g.reg_msg, reg_text(g), reg_kb(g), low=low)


async def registration(app, g: GGame):
    try:
        g.reg_msg = await safe_send(app, g.chat, reg_text(g), reg_kb(g))
        if g.reg_msg:
            try:
                await app.bot.pin_chat_message(g.chat, g.reg_msg, disable_notification=True)
            except TelegramError:
                pass
        # Таймера нет: ждём, пока админ чата не нажмёт «Начать игру» / не напишет /begin
        while g.phase == "reg" and not g.start_now:
            await wait_event(g, 600)
        if g.phase != "reg":
            return
        if g.reg_msg:
            try:
                await app.bot.unpin_chat_message(g.chat, g.reg_msg)
            except TelegramError:
                pass
        if len(g.players) < MIN_PLAYERS:
            if g.reg_msg:
                await safe_edit(app, g.chat, g.reg_msg, g.tr("g_reg_cancel", min=MIN_PLAYERS))
            cleanup(g)
            return
        if g.reg_msg:
            await safe_edit(app, g.chat, g.reg_msg, reg_text(g).split("\n\n▶️")[0])
        await start_game(app, g)
    except asyncio.CancelledError:
        raise
    except Exception:
        log.exception("Ошибка набора в чате %s", g.chat)
        cleanup(g)


async def join_deeplink(update: Update, ctx: ContextTypes.DEFAULT_TYPE, arg: str):
    """/start g-100123 из кнопки «Присоединиться»."""
    tg = update.effective_user
    uid = tg.id
    u, _, _ = db.register(uid, tg.full_name, "ru")
    lang = u["lang"]
    try:
        chat_id = int(arg)
    except ValueError:
        return
    g = GAMES.get(chat_id)
    if not g or g.phase != "reg":
        await update.message.reply_text(tr(lang, "g_join_closed"))
        return
    if uid in g.players:
        await update.message.reply_text(tr(lang, "g_joined_dm", title=html.escape(g.title)), parse_mode=ParseMode.HTML)
        return
    if USER_GAME.get(uid) or USER_TABLE.get(uid):
        await update.message.reply_text(tr(lang, "g_join_busy"))
        return
    if len(g.players) >= MAX_PLAYERS:
        await update.message.reply_text(tr(lang, "g_join_full"))
        return
    g.raw[uid] = tg.full_name or str(uid)
    g.players[uid] = (db.deco(u) + g.raw[uid])[:32]
    USER_GAME[uid] = chat_id
    await update.message.reply_text(tr(lang, "g_joined_dm", title=html.escape(g.title)), parse_mode=ParseMode.HTML)
    await refresh_reg(ctx.application, g, low=False)


# ---------------------------------------------------------------- старт

async def start_game(app, g: GGame):
    ids = list(g.players)
    random.shuffle(ids)
    off = effective_off((ginfo(g.chat) or {}).get("roles_off", []))
    g.roles = dict(zip(ids, make_roles(len(ids), "classic", off)))
    g.alive = set(ids)
    g.fx = {u: db.fx(db.get(u)) for u in ids}
    ginfo(g.chat)["games"] = ginfo(g.chat).get("games", 0) + 1
    db.mark_dirty()

    comp = ", ".join(f"{g.role_name(r)}" + (f" ×{k}" if k > 1 else "") for r, k in composition(list(g.roles.values())))
    await safe_send(app, g.chat, g.tr("g_started", n=len(ids), roles=comp),
                    Kb([[Btn(g.tr("g_btn_bot"), url=f"https://t.me/{BOT['username']}")]]))

    mafia_ids = [u for u in ids if g.roles[u] in MAFIA_TEAM]
    mafia_names = ", ".join(g.plain(u) for u in mafia_ids)

    async def tell(u: int):
        r = g.roles[u]
        text = g.tr("your_role", role=g.role_name(r), hint=g.tr(f"hint_{r}"))
        if r in MAFIA_TEAM and len(mafia_ids) > 1:
            text += "\n" + g.tr("all_mafia", names=mafia_names)
        if g.has(u, "eye"):
            pool = [x for x in ids if x != u and not (r in MAFIA_TEAM and g.roles[x] in MAFIA_TEAM)]
            if pool:
                x = random.choice(pool)
                text += "\n\n" + g.tr("eye_reveal", name=g.plain(x), role=g.role_name(g.roles[x]))
        await safe_send(app, u, text)

    await asyncio.gather(*(tell(u) for u in ids))
    await game_loop(app, g)


# ---------------------------------------------------------------- ночь

def night_exclude(g: GGame, uid: int) -> set[int]:
    role = g.roles[uid]
    if role in KILLERS:
        return set(g.mafia_alive())
    if role == "doctor":
        return set()
    return {uid}


def cols(btns: list, n: int = 10) -> list:
    """Больше n кнопок — раскладываем в две колонки."""
    c = 2 if len(btns) > n else 1
    return [btns[i:i + c] for i in range(0, len(btns), c)]


def scaled(base: int, g: "GGame", per_player: int, cap: int) -> int:
    """С 13 живых игроков этапы становятся длиннее."""
    return min(base + max(0, len(g.alive) - 12) * per_player, max(base, cap))


async def promote_sergeant(app, g: "GGame"):
    """Если живых комиссаров нет — сержант занимает его место."""
    if g.alive_with("sheriff") or not g.alive_with("sergeant"):
        return
    u = g.alive_with("sergeant")[0]
    g.roles[u] = "sheriff"
    g.promoted.add(u)
    await safe_send(app, u, g.tr("sergeant_promoted"))


def night_kb(g: GGame, uid: int):
    btns = [Btn(g.label(x), callback_data=f"gn:{g.chat}:{x}")
            for x in g.players if x in g.alive and x not in night_exclude(g, uid)]
    return Kb(cols(btns)) if btns else None


async def night(app, g: GGame) -> bool:
    g.phase = "night"
    g.acted, g.choice, g.announced, g.night_msgs = set(), {}, set(), {}
    g.night_actors = {u for u in g.alive if g.roles[u] in NIGHT_ROLES}
    secs = scaled(NIGHT_SECONDS, g, 1, 90)
    await safe_send(app, g.chat, g.tr("g_night", n=g.round, flavor=flavor(g.lang, "night"), s=secs),
                    Kb([[Btn(g.tr("g_btn_bot"), url=f"https://t.me/{BOT['username']}")]]))

    async def ask(u: int):
        r = g.roles[u]
        prompt = g.tr(f"prompt_{r}")
        if r in MAFIA_TEAM:
            prompt += "\n" + g.tr("mafia_mates", mates=", ".join(g.plain(x) for x in g.mafia_alive()))
        mid = await safe_send(app, u, g.tr("g_night_dm", n=g.round, s=secs, prompt=prompt), night_kb(g, u))
        if mid:
            g.night_msgs[u] = mid

    await asyncio.gather(*(ask(u) for u in g.night_actors))
    await wait_event(g, secs)
    g.phase = "resolve"
    for u, mid in g.night_msgs.items():
        if u not in g.acted:
            await safe_edit(app, u, mid, g.tr("g_too_late"), low=True)
    return await resolve_night(app, g)


async def night_cb(update: Update, ctx: ContextTypes.DEFAULT_TYPE):
    q = update.callback_query
    uid = q.from_user.id
    try:
        _, chat, target = q.data.split(":")
        g = GAMES.get(int(chat))
        target = int(target)
    except ValueError:
        await qa(q)
        return
    if not g or g.phase != "night" or uid not in g.night_actors or uid in g.acted:
        await qa(q, tr(g.lang if g else "ru", "time_over"))
        return
    if target not in g.alive or target in night_exclude(g, uid):
        await qa(q, g.tr("cant_pick"))
        return
    g.acted.add(uid)
    g.choice[uid] = target
    app = ctx.application
    await qa(q, g.tr("choice_accepted"))
    try:
        await q.edit_message_text(g.tr("g_choice_done", name=g.plain(target)), parse_mode=ParseMode.HTML)
    except TelegramError:
        pass
    role = g.roles[uid]
    if role in MAFIA_TEAM:
        key = "lawyer_info" if role == "lawyer" else "mate_chose"
        for m in g.mafia_alive():
            if m != uid:
                await safe_send(app, m, g.tr(key, who=g.plain(uid), target=g.plain(target), name=g.plain(target)))
    if role in KILLERS:
        role = "mafia"          # в группе дон объявляется как обычная мафия — не выдаём его
    if role not in g.announced:
        g.announced.add(role)
        await safe_send(app, g.chat, g.tr(f"g_act_{role}"), low=True)
    if g.night_actors <= g.acted and g.event:
        g.event.set()


async def resolve_night(app, g: GGame) -> bool:
    ch, role = g.choice, g.roles

    blocked: set[int] = set()
    for u, tg in ch.items():
        if role[u] == "courtesan":
            blocked.add(tg)
            if tg in ch:
                g.award(u, "block")
    for tg in blocked:
        if tg in g.alive and role[tg] in NIGHT_ROLES:
            await safe_send(app, tg, g.tr("blocked_msg"))

    def active(u: int) -> bool:
        return u not in blocked

    attacks: list[tuple[int, list[int]]] = []
    voters = {u: tg for u, tg in ch.items() if role[u] in KILLERS and active(u)}
    if voters:
        weights = Counter()
        for u, tg in voters.items():
            weights[tg] += 2 if role[u] == "don" else 1   # голос дона ×2
        counts = weights.most_common()
        victim = random.choice([x for x, c in counts if c == counts[0][1]])
        attacks.append((victim, [u for u, tg in voters.items() if tg == victim]))
    for u, tg in ch.items():
        if role[u] == "maniac" and active(u):
            attacks.append((tg, [u]))

    healed: dict[int, list[int]] = {}
    for u, tg in ch.items():
        if role[u] == "doctor" and active(u):
            healed.setdefault(tg, []).append(u)
    guards = {u: tg for u, tg in ch.items() if role[u] == "bodyguard" and active(u)}

    dead: set[int] = set()
    guard_dead: set[int] = set()
    booms: list[tuple[int, int]] = []
    foiled = False
    saved: set[int] = set()
    for victim, killers in attacks:
        if victim in dead:
            continue
        bg = next((b for b, tg in guards.items() if tg == victim and b != victim and b not in dead), None)
        if bg is not None:
            del guards[bg]
            g.award(bg, "guard")
            foiled = True
            if bg in healed:
                if bg not in saved:
                    saved.add(bg)
                    for d in healed[bg]:
                        g.award(d, "save")
            else:
                dead.add(bg)
                guard_dead.add(bg)
            continue
        if victim in healed:
            foiled = True
            if victim not in saved:
                saved.add(victim)
                for d in healed[victim]:
                    g.award(d, "save")
            continue
        if g.has(victim, "armor") and victim not in g.armor_used:
            g.armor_used.add(victim)
            foiled = True
            await safe_send(app, victim, g.tr("armor_saved"))
            continue
        if RX.lucky_saves(g, victim):
            foiled = True
            await safe_send(app, victim, g.tr("lucky_saved"))
            continue
        dead.add(victim)
        boom = RX.bomber_takes(g, victim, killers, dead)
        if boom is not None:
            dead.add(boom)
            booms.append((victim, boom))
        for k in killers:
            g.award(k, "kill")

    cover = RX.lawyer_cover(ch, role, active)
    for u, tg in ch.items():
        if role[u] == "sheriff" and active(u):
            is_mafia = RX.sheriff_sees_mafia(g, tg, cover)   # дон и цель адвоката выглядят чистыми
            if is_mafia:
                g.award(u, "find")
            verdict = g.tr("verdict_mafia") if is_mafia else g.tr("verdict_clean")
            msg = g.tr("check_result", name=g.plain(tg), verdict=verdict)
            await safe_send(app, u, msg)
            for sg in g.alive_with("sergeant"):
                if sg not in dead:
                    await safe_send(app, sg, g.tr("sergeant_info", sheriff=g.plain(u)) + "\n" + msg)

    await RX.info_roles(app, g, ch, role, active, dead, g.plain)
    g.alive -= dead
    await promote_sergeant(app, g)
    order = [v for v in g.players if v in dead]
    lines = [g.tr("morning")]
    for v in order:
        key = "guard_died" if v in guard_dead else "killed"
        lines.append(g.tr(key, name=g.name(v), role=g.role_name(role[v])))
    for b, k in booms:
        lines.append(g.tr("bomber_boom", name=g.name(b), killer=g.name(k)))
    if not dead:
        lines.append(g.tr("foiled_all") if foiled else g.tr("quiet_night"))
    elif foiled:
        lines.append(g.tr("foiled_more"))
    await safe_send(app, g.chat, "\n".join(lines))
    await offer_last_word(app, g, order)
    return bool(dead)


async def offer_last_word(app, g: GGame, victims):
    deadline = time.time() + LAST_WORD_SECONDS
    for v in victims:
        g.last_word[v] = deadline
        await safe_send(app, v, g.tr("g_lw_prompt", s=LAST_WORD_SECONDS))


# ---------------------------------------------------------------- день

def day_kb(g: GGame):
    return Kb([[Btn(g.tr("g_btn_ready", a=len(g.ready & g.alive), b=len(g.alive)), callback_data=f"gr:{g.chat}")]])


async def day(app, g: GGame):
    g.phase = "day"
    g.ready = set()
    alive = "\n".join(f"• {g.name(u)}" for u in g.players if u in g.alive)
    g.day_msg = await safe_send(app, g.chat, g.tr("g_day", n=g.round, flavor=flavor(g.lang, "day"),
                                                  k=len(g.alive), alive=alive, s=(secs := scaled(DAY_SECONDS, g, 5, 210))), day_kb(g))
    await wait_event(g, secs)
    g.phase = "resolve"
    if g.day_msg:
        try:
            await app.bot.edit_message_reply_markup(g.chat, g.day_msg, reply_markup=None)
        except TelegramError:
            pass


async def ready_cb(update: Update, ctx: ContextTypes.DEFAULT_TYPE):
    q = update.callback_query
    uid = q.from_user.id
    try:
        g = GAMES.get(int(q.data.split(":")[1]))
    except ValueError:
        g = None
    if not g or g.phase != "day":
        await qa(q)
        return
    if uid not in g.alive:
        await qa(q, g.tr("g_only_alive"), True)
        return
    g.ready.add(uid)
    await qa(q, g.tr("accepted"))
    try:
        await q.edit_message_reply_markup(reply_markup=day_kb(g))
    except TelegramError:
        pass
    if g.alive <= g.ready and g.event:
        g.event.set()


# ---------------------------------------------------------------- голосование

def votes_text(g: GGame) -> str:
    if not g.votes:
        return g.tr("g_no_votes")
    nobody = g.tr("nobody")
    return "\n".join(
        f"{g.plain(v)} → {nobody if tg == 0 else g.plain(tg)}" + (f" (×{vote_weight(g, v)})" if vote_weight(g, v) > 1 else "")
        for v, tg in g.votes.items()
    )


def vote_weight(g: GGame, v: int) -> int:
    """Мэр голосует вдвое, карта «двойной голос» добавляет ещё один."""
    return 1 + (g.roles.get(v) == "mayor") + bool(g.has(v, "vote2"))


def vote_kb(g: GGame):
    rows = cols([Btn(g.label(x), callback_data=f"gv:{g.chat}:{x}") for x in g.players if x in g.alive])
    rows.append([Btn(g.tr("g_btn_nobody"), callback_data=f"gv:{g.chat}:0")])
    return Kb(rows)


async def vote(app, g: GGame) -> bool:
    g.phase = "vote"
    g.votes = {}
    secs = scaled(VOTE_SECONDS, g, 1, 90)
    g.vote_end = time.time() + secs
    g.vote_msg = await safe_send(app, g.chat, g.tr("g_vote", s=secs, votes=votes_text(g)), vote_kb(g))
    await wait_event(g, secs)
    g.phase = "resolve"
    if g.vote_msg:
        await safe_edit(app, g.chat, g.vote_msg, g.tr("g_vote_done", votes=votes_text(g)))

    tally = Counter()
    for v, tg in g.votes.items():
        tally[tg] += vote_weight(g, v)
    top = tally.most_common()
    if not top or top[0][0] == 0 or (len(top) > 1 and top[0][1] == top[1][1]):
        await safe_send(app, g.chat, g.tr("vote_split"))
        return False
    victim = top[0][0]
    g.alive.discard(victim)
    await safe_send(app, g.chat, g.tr("executed", name=g.name(victim), role=g.role_name(g.roles[victim])))
    if is_bad(g.roles[victim]):
        for voter, tg in g.votes.items():
            if tg == victim and team_of(g.roles[voter]) == "town":
                g.award(voter, "vote")
    if g.roles[victim] == "jester":
        g.solo_won.add(victim)
        await safe_send(app, g.chat, g.tr("jester_won", name=g.name(victim)))
    await promote_sergeant(app, g)
    await offer_last_word(app, g, [victim])
    return True


async def vote_cb(update: Update, ctx: ContextTypes.DEFAULT_TYPE):
    q = update.callback_query
    uid = q.from_user.id
    try:
        _, chat, target = q.data.split(":")
        g = GAMES.get(int(chat))
        target = int(target)
    except ValueError:
        await qa(q)
        return
    if not g or g.phase != "vote":
        await qa(q, tr(g.lang if g else "ru", "vote_closed"))
        return
    if uid not in g.alive:
        await qa(q, g.tr("g_only_alive"), True)
        return
    if target != 0 and (target not in g.alive or target == uid):
        await qa(q, g.tr("cant_vote_him"))
        return
    g.votes[uid] = target
    await qa(q, g.tr("vote_accepted"))
    rem = max(0, int(g.vote_end - time.time())) if g.vote_end else VOTE_SECONDS
    if g.vote_msg:
        await safe_edit(ctx.application, g.chat, g.vote_msg, g.tr("g_vote", s=rem, votes=votes_text(g)), vote_kb(g))
    if len(g.votes) >= len(g.alive) and g.event:
        g.event.set()


# ---------------------------------------------------------------- цикл и итоги

async def game_loop(app, g: GGame):
    winner, reason = None, ""
    while winner is None:
        g.round += 1
        died = await night(app, g)
        winner = check_win(g)
        if winner:
            break
        await day(app, g)
        executed = await vote(app, g)
        winner = check_win(g)
        if winner:
            break
        g.idle = 0 if (died or executed) else g.idle + 1
        if g.idle >= C.MAX_IDLE_ROUNDS:
            winner, reason = "draw", g.tr("reason_idle")
        elif g.round >= C.MAX_ROUNDS:
            winner, reason = "draw", g.tr("reason_rounds")
    await finish(app, g, winner, reason)


async def finish(app, g: GGame, winner: str, reason: str = ""):
    from .raffle import TICKETS_PER_WIN
    cleanup(g)
    results = {}

    def has_won(u: int) -> bool:
        return u in g.solo_won or (winner != "draw" and team_of(g.roles[u]) == winner)

    for u in g.players:
        won = has_won(u)
        tasks = g.tasks.get(u, Counter())
        pts = C.PLAY_PTS + sum(C.PTS[k] * n for k, n in tasks.items()) + (C.WIN_PTS if won else 0)
        coin_base = C.COIN_PLAY + (C.COIN_WIN if won else 0) + C.COIN_TASK * sum(tasks.values())
        results[u] = db.record_player(u, g.raw.get(u, g.players[u]), pts, coin_base, won, tasks, TICKETS_PER_WIN)
    await db.flush()

    roles = "\n".join(f"{g.role_name(g.roles[u])}" + (f" ({g.role_name('sergeant')})" if u in g.promoted else "")
                      + f" — {g.name(u)}" + ("" if u in g.alive else " ☠️") for u in g.players)
    lines = []
    for u in sorted(g.players, key=lambda x: -results[x]["pts"]):
        r = results[u]
        mark = "🏆 " if has_won(u) else "• "
        icons = " ".join(f"{TASK_ICONS[k]}×{n}" for k, n in g.tasks.get(u, Counter()).items())
        lines.append(f"{mark}{g.plain(u)}: <b>+{r['pts']}</b> ⭐ <b>+{r['coins']}</b> 🪙"
                     + (f" <b>+{len(r['raffle'])}</b> 🎟" if r.get("raffle") else "") + (f" {icons}" if icons else ""))
    text = (g.tr("g_finish_hdr") + "\n" + g.tr(f"win_{winner}") + (f" {reason}" if reason else "")
            + f"\n\n{g.tr('roles_hdr')}\n{roles}\n\n{g.tr('points_hdr')}\n" + "\n".join(lines))
    if C.powered_line(g.lang):
        text += "\n\n" + C.powered_line(g.lang)
    await safe_send(app, g.chat, text, Kb([[Btn(g.tr("g_btn_new"), callback_data="gnew")]]))

    for u, r in results.items():
        if r.get("raffle"):
            lang = (db.get(u) or {}).get("lang", g.lang)
            await safe_send(app, u, tr(lang, "raffle_got", n=len(r["raffle"]), nums=", ".join(f"№{n}" for n in r["raffle"])), low=True)
    try:
        from .xmas import progress_and_notify
        for u in g.players:
            team = team_of(g.roles[u])
            ev = {"games": 1, "wins": 1 if has_won(u) else 0,
                  "win_mafia": 1 if winner == team == "mafia" else 0,
                  "win_town": 1 if winner == team == "town" else 0}
            ev.update(g.tasks.get(u, {}))
            await progress_and_notify(app, u, ev)
    except Exception:
        log.exception("xmas progress (group)")


async def run_game(app, g: GGame):
    try:
        await registration(app, g)
    except asyncio.CancelledError:
        cleanup(g)
        raise
    except Exception:
        log.exception("Ошибка в групповой игре %s", g.chat)
        cleanup(g)
        await safe_send(app, g.chat, g.tr("g_error"))


async def open_registration(app, chat_id: int, title: str, starter: int):
    g = GGame(chat_id, title, chat_lang(chat_id), starter)
    GAMES[chat_id] = g
    g.task = asyncio.create_task(run_game(app, g))


# ================================================================ команды в группе

async def is_chat_admin(app, chat_id: int, uid: int) -> bool:
    if uid in C.ADMIN_IDS:
        return True
    try:
        m = await app.bot.get_chat_member(chat_id, uid)
        return m.status in (ChatMemberStatus.ADMINISTRATOR, ChatMemberStatus.OWNER)
    except TelegramError:
        return False


async def cmd_game(update: Update, ctx: ContextTypes.DEFAULT_TYPE):
    chat = update.effective_chat
    lang = chat_lang(chat.id)
    if not is_active(chat.id):
        await send_buy(ctx.application, chat.id, lang)
        return
    if chat.id in GAMES:
        await update.message.reply_text(tr(lang, "g_already"))
        return
    g = ginfo(chat.id)
    g["title"] = chat.title or g.get("title", "")
    await open_registration(ctx.application, chat.id, chat.title or str(chat.id), update.effective_user.id)


async def cmd_group_start(update: Update, ctx: ContextTypes.DEFAULT_TYPE):
    chat = update.effective_chat
    lang = chat_lang(chat.id)
    if not is_active(chat.id):
        await send_buy(ctx.application, chat.id, lang)
        return
    await safe_send(ctx.application, chat.id, tr(lang, "g_hello") + "\n\n" + until_text(lang, chat.id))


async def _manage(update: Update, ctx) -> GGame | None:
    g = GAMES.get(update.effective_chat.id)
    if not g:
        return None
    uid = update.effective_user.id
    if (g.phase == "reg" and uid == g.starter) or await is_chat_admin(ctx.application, g.chat, uid):
        return g
    await update.message.reply_text(g.tr("g_not_admin"))
    return None


async def try_begin(app, g: GGame, uid: int) -> str | None:
    """Старт игры админом. Возвращает текст ошибки или None, если игра запускается."""
    if g.phase != "reg" or g.start_now:
        return None
    if not await is_chat_admin(app, g.chat, uid):
        return g.tr("g_only_admin")
    if len(g.players) < MIN_PLAYERS:
        return g.tr("g_need_min", min=MIN_PLAYERS, n=len(g.players))
    g.start_now = True
    if g.event:
        g.event.set()
    return None


async def cmd_begin(update: Update, ctx: ContextTypes.DEFAULT_TYPE):
    g = GAMES.get(update.effective_chat.id)
    if not g or g.phase != "reg":
        return
    err = await try_begin(ctx.application, g, update.effective_user.id)
    if err:
        await update.message.reply_text(err)


async def begin_cb(update: Update, ctx: ContextTypes.DEFAULT_TYPE):
    q = update.callback_query
    try:
        g = GAMES.get(int(q.data.split(":")[1]))
    except (ValueError, IndexError):
        g = None
    if not g or g.phase != "reg":
        await qa(q)
        return
    err = await try_begin(ctx.application, g, q.from_user.id)
    await qa(q, err, bool(err))


async def cmd_extend(update: Update, ctx: ContextTypes.DEFAULT_TYPE):
    g = GAMES.get(update.effective_chat.id)
    if g and g.phase == "reg":
        await update.message.reply_text(g.tr("g_no_timer"))


async def cmd_stop(update: Update, ctx: ContextTypes.DEFAULT_TYPE):
    g = await _manage(update, ctx)
    if not g:
        return
    cleanup(g)
    if g.task:
        g.task.cancel()
    await safe_send(ctx.application, g.chat, g.tr("g_stopped"))


async def cmd_leave(update: Update, ctx: ContextTypes.DEFAULT_TYPE):
    g = GAMES.get(update.effective_chat.id)
    uid = update.effective_user.id
    if g and g.phase == "reg" and uid in g.players:
        name = g.plain(uid)
        g.players.pop(uid, None)
        USER_GAME.pop(uid, None)
        await safe_send(ctx.application, g.chat, g.tr("g_left", name=name), low=True)
        await refresh_reg(ctx.application, g, low=False)


async def cmd_group_lang(update: Update, ctx: ContextTypes.DEFAULT_TYPE):
    chat = update.effective_chat
    if not is_active(chat.id) or not await is_chat_admin(ctx.application, chat.id, update.effective_user.id):
        return
    kb = Kb([[Btn("🇷🇺 Русский", callback_data="glang:ru"), Btn("🇦🇲 Հայերեն", callback_data="glang:hy"),
              Btn("🇬🇧 English", callback_data="glang:en")]])
    await update.message.reply_text(tr(chat_lang(chat.id), "g_lang_pick"), reply_markup=kb)


async def lang_cb(update: Update, ctx: ContextTypes.DEFAULT_TYPE):
    q = update.callback_query
    chat_id = q.message.chat_id if q.message else 0
    lang = q.data.split(":")[1]
    if not is_active(chat_id) or lang not in ("ru", "en", "hy") or not await is_chat_admin(ctx.application, chat_id, q.from_user.id):
        await qa(q)
        return
    ginfo(chat_id)["lang"] = lang
    db.mark_dirty()
    await qa(q, "✅")
    try:
        await q.edit_message_text(tr(lang, "g_hello"), parse_mode=ParseMode.HTML)
    except TelegramError:
        pass


async def new_game_cb(update: Update, ctx: ContextTypes.DEFAULT_TYPE):
    q = update.callback_query
    chat = q.message.chat if q.message else None
    if not chat or chat.type not in (ChatType.GROUP, ChatType.SUPERGROUP):
        await qa(q)
        return
    lang = chat_lang(chat.id)
    if not is_active(chat.id):
        await qa(q)
        await send_buy(ctx.application, chat.id, lang)
        return
    if chat.id in GAMES:
        await qa(q, tr(lang, "g_already"))
        return
    await qa(q)
    try:
        await q.edit_message_reply_markup(reply_markup=None)
    except TelegramError:
        pass
    await open_registration(ctx.application, chat.id, chat.title or str(chat.id), q.from_user.id)


async def on_group_message(update: Update, ctx: ContextTypes.DEFAULT_TYPE):
    """Мёртвые молчат всегда, живые игроки — ночью. Нужен админ с правом удаления."""
    msg = update.effective_message
    user = update.effective_user
    if not msg or not user:
        return
    g = GAMES.get(msg.chat_id)
    if not g or g.phase in ("reg", "ended") or user.id not in g.players:
        return
    if user.id in g.alive and g.phase != "night":
        return
    try:
        await msg.delete()
    except TelegramError:
        pass


async def on_migrate(update: Update, ctx: ContextTypes.DEFAULT_TYPE):
    """Группа стала супергруппой — у неё новый id, переносим активацию."""
    msg = update.effective_message
    if not msg or not msg.migrate_to_chat_id:
        return
    old, new = str(msg.chat_id), str(msg.migrate_to_chat_id)
    gr = groups()
    if old in gr and new not in gr:
        gr[new] = gr.pop(old)
        db.mark_dirty()
        await db.flush()
        log.info("Группа %s → %s: активация перенесена", old, new)


async def on_added(update: Update, ctx: ContextTypes.DEFAULT_TYPE):
    """Бота добавили в группу."""
    cm = update.my_chat_member
    if not cm:
        return
    new, old = cm.new_chat_member.status, cm.old_chat_member.status
    joined = new in (ChatMemberStatus.MEMBER, ChatMemberStatus.ADMINISTRATOR) and \
        old in (ChatMemberStatus.LEFT, ChatMemberStatus.BANNED)
    if not joined:
        return
    chat = cm.chat
    lang = chat_lang(chat.id)
    hello = tr(lang, "g_hello") + (("\n\n" + C.powered_line(lang)) if C.powered_line(lang) else "")
    await safe_send(ctx.application, chat.id, hello)
    if not is_active(chat.id):
        await send_buy(ctx.application, chat.id, lang)


# ================================================================ личка: оплата и сообщения игроков

_last_inv: dict[int, float] = {}


async def buy_deeplink(update: Update, ctx: ContextTypes.DEFAULT_TYPE, arg: str):
    """/start buy-100123 — счёт на активацию чата."""
    tg = update.effective_user
    uid = tg.id
    u, _, _ = db.register(uid, tg.full_name, "ru")
    lang = u["lang"]
    try:
        chat_id = int(arg)
    except ValueError:
        return
    app = ctx.application
    try:
        chat = await app.bot.get_chat(chat_id)
        title = chat.title or str(chat_id)
    except TelegramError:
        title = str(chat_id)
    if (ginfo(chat_id) or {}).get("forever"):
        await update.message.reply_text(tr(lang, "g_already_active", title=html.escape(title)), parse_mode=ParseMode.HTML)
        return
    if not cryptopay.enabled():
        await update.message.reply_text(tr(lang, "g_pay_off"))
        return
    if len(db.user_active_invoices(uid)) >= 3 or time.time() - _last_inv.get(uid, 0) < 5:
        await update.message.reply_text(tr(lang, "pay_too_many"))
        return
    _last_inv[uid] = time.time()
    try:
        inv = await cryptopay.create_invoice(
            GROUP_PRICE_USD, f"{C.BOT_NAME}: group activation — {title}", f"grp:{chat_id}:{uid}", app.bot.username)
    except cryptopay.CryptoPayError as e:
        log.warning("createInvoice (group) failed: %s", e)
        _last_inv.pop(uid, None)
        await update.message.reply_text(tr(lang, "g_pay_err"))
        return
    url = cryptopay.pay_url(inv)
    db.invoice_add(inv["invoice_id"], uid, f"grp:{chat_id}", 0, GROUP_PRICE_USD, url)
    db.INVOICES[str(inv["invoice_id"])]["group_title"] = title
    await db.flush()
    kb = Kb([[Btn(tr(lang, "g_btn_pay", price=GROUP_PRICE_USD), url=url)],
             [Btn(tr(lang, "g_btn_check"), callback_data=f"gchk:{inv['invoice_id']}")]])
    await update.message.reply_text(
        tr(lang, "g_invoice", title=html.escape(title), price=GROUP_PRICE_USD, term=term_text(lang)),
        reply_markup=kb, parse_mode=ParseMode.HTML)


def activate_from_invoice(inv: dict):
    """Вызывается из vault.check_invoices сразу после зачисления — до записи базы на диск."""
    chat_id = int(str(inv["pack"]).split(":", 1)[1])
    activate(chat_id, inv["uid"], GROUP_DAYS, inv.get("group_title", ""), how="crypto")


async def notify_paid(app, inv: dict):
    chat_id = int(str(inv["pack"]).split(":", 1)[1])
    title = html.escape(inv.get("group_title") or str(chat_id))
    u = db.get(inv["uid"])
    if u:
        date = fmt_date((ginfo(chat_id) or {}).get("until", 0))
        await safe_send(app, inv["uid"], tr(u["lang"], "g_activated_dm", title=title, date=date))
    lang = chat_lang(chat_id)
    await safe_send(app, chat_id, tr(lang, "g_activated", until=until_text(lang, chat_id)))
    name = html.escape(u["name"]) if u else str(inv["uid"])
    for a in C.ADMIN_IDS:
        await safe_send(app, a, f"💰 Активация группы: {inv['amount']} {C.CRYPTO_FIAT} · {title} (<code>{chat_id}</code>) · "
                                f"{name} (<code>{inv['uid']}</code>)", low=True)


async def check_cb(update: Update, ctx: ContextTypes.DEFAULT_TYPE):
    q = update.callback_query
    inv_id = q.data.split(":", 1)[1]
    inv = db.INVOICES.get(inv_id)
    lang = (db.get(q.from_user.id) or {}).get("lang", "ru")
    if not inv or inv["uid"] != q.from_user.id:
        await qa(q)
        return
    if not inv["credited"]:
        from .vault import check_invoices
        try:
            await check_invoices(ctx.application, [inv_id])
        except cryptopay.CryptoPayError as e:
            log.warning("check (group) failed: %s", e)
        inv = db.INVOICES.get(inv_id)
    if inv["credited"]:
        await qa(q, "✅")
    elif inv["status"] == "expired":
        await qa(q, tr(lang, "g_pay_expired"), True)
    else:
        await qa(q, tr(lang, "g_pay_wait"), True)


async def on_dm_text(update: Update, ctx: ContextTypes.DEFAULT_TYPE) -> bool:
    """Сообщение в личке от игрока групповой партии. True — обработано здесь."""
    msg = update.message
    uid = update.effective_user.id
    g = GAMES.get(USER_GAME.get(uid, 0))
    if not g or not msg:
        return False
    app = ctx.application
    text = html.escape((msg.text or "")[:C.MAX_MSG_LEN])
    dl = g.last_word.get(uid)
    if dl:
        g.last_word.pop(uid, None)
        if time.time() <= dl:
            await safe_send(app, g.chat, g.tr("g_lw", name=g.name(uid), text=text))
            await msg.reply_text(g.tr("g_lw_sent"))
            return True
    if g.phase == "night" and uid in g.alive and g.roles.get(uid) in MAFIA_TEAM:
        for m in g.mafia_alive():
            if m != uid:
                await safe_send(app, m, f"🔪 <b>{g.plain(uid)}:</b> {text}")
        return True
    await msg.reply_text(g.tr("g_dm_hint"))
    return True


async def on_dm_voice(update: Update, ctx: ContextTypes.DEFAULT_TYPE) -> bool:
    msg = update.message
    uid = update.effective_user.id
    g = GAMES.get(USER_GAME.get(uid, 0))
    if not g or not msg:
        return False
    app = ctx.application
    dl = g.last_word.pop(uid, None)
    targets = []
    if dl and time.time() <= dl:
        await safe_send(app, g.chat, g.tr("g_lw", name=g.name(uid), text="🎤"))
        targets = [g.chat]
    elif g.phase == "night" and uid in g.alive and g.roles.get(uid) in MAFIA_TEAM:
        targets = [m for m in g.mafia_alive() if m != uid]
    else:
        await msg.reply_text(g.tr("g_dm_hint"))
        return True
    for t in targets:
        try:
            await app.bot.copy_message(t, msg.chat_id, msg.message_id)
        except TelegramError:
            pass
    return True


# ================================================================ админ бота

async def cmd_grant_group(update: Update, ctx: ContextTypes.DEFAULT_TYPE):
    """/grant_group [chat_id] [срок]. Срок: 1w, 10d, 2m, 1y, forever. Без срока — 1 месяц.
    Если чат уже активен — срок добавляется к оставшемуся."""
    uid = update.effective_user.id
    if uid not in C.ADMIN_IDS:
        return
    chat = update.effective_chat
    args = list(ctx.args or [])
    if args and args[0].startswith("-") and args[0][1:].isdigit():
        chat_id, title = int(args.pop(0)), ""
    elif chat.type in (ChatType.GROUP, ChatType.SUPERGROUP):
        chat_id, title = chat.id, chat.title or ""
    else:
        await update.message.reply_text(
            "Использование: /grant_group <chat_id> [срок]\n"
            "Срок: 1w — неделя, 10d — 10 дней, 2m — 2 месяца, 1y — год, forever — навсегда. Без срока — 1 месяц.")
        return
    days = parse_term(args[0]) if args else 30
    if days is None:
        await update.message.reply_text("Не понял срок. Примеры: 1w, 10d, 2m, 3m, 1y, forever")
        return
    activate(chat_id, uid, days, title, how="admin")
    await db.flush()
    lang = chat_lang(chat_id)
    await update.message.reply_text(f"✅ Чат {chat_id} активирован. " + until_text("ru", chat_id), parse_mode=ParseMode.HTML)
    if chat.id != chat_id:
        await safe_send(ctx.application, chat_id, tr(lang, "g_activated", until=until_text(lang, chat_id)))


async def cmd_revoke_group(update: Update, ctx: ContextTypes.DEFAULT_TYPE):
    if update.effective_user.id not in C.ADMIN_IDS:
        return
    args = ctx.args or []
    key = args[0] if args else str(update.effective_chat.id)
    g = groups().get(key)
    if not g:
        await update.message.reply_text("Такой чат не активирован.")
        return
    g["forever"] = False
    g["until"] = 0
    db.mark_dirty()
    await db.flush()
    await update.message.reply_text(f"⛔ Активация чата {key} снята.")


async def cmd_groups(update: Update, ctx: ContextTypes.DEFAULT_TYPE):
    if update.effective_user.id not in C.ADMIN_IDS:
        return
    rows = []
    for k, g in groups().items():
        if g.get("forever"):
            st = "♾"
        elif g.get("until", 0) > db.now():
            st = "до " + fmt_date(g["until"])
        else:
            st = "выкл"
        live = " 🎮" if int(k) in GAMES else ""
        rows.append(f"• {html.escape(g.get('title') or '?')} <code>{k}</code> · {st} · игр: {g.get('games', 0)}{live}")
    await update.message.reply_text("<b>Группы:</b>\n" + ("\n".join(rows) or "пока нет"), parse_mode=ParseMode.HTML)
