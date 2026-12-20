"""Конструктор ботов: любой игрок может купить «свой мафия-бот» за C.BOT_PRICE_USD на C.BOT_DAYS дней.

Как это работает:
  1. Игрок открывает «🤖 Свой бот» (/mybot), создаёт бота у @BotFather и присылает токен.
  2. Оплачивает через @CryptoBot (или админ выдаёт бесплатно: /grant_bot ID [срок]).
  3. Основной бот сам запускает купленный бот отдельным процессом этого же скрипта
     (MAFIA_CHILD=1) — со своей базой в папке franchise/<id владельца>/. Если процесс упал —
     перезапускает. Когда оплата закончилась — останавливает и напоминает продлить.
  4. В дочернем боте всё работает как здесь, кроме розыгрышей, билетов на призы, кристаллов,
     платных карт и новогодних призов. Везде стоит пометка «Бот создан через @основной_бот».

Админ основного бота:
  /bots                    — все купленные боты
  /grant_bot ID [срок]     — выдать/продлить бесплатно (1w, 10d, 2m, 1y, forever; без срока — BOT_DAYS)
  /revoke_bot ID           — отключить бот
"""
import asyncio
import html
import json
import logging
import os
import re
import subprocess
import sys
import time

from telegram import Bot, InlineKeyboardButton as Btn, InlineKeyboardMarkup as Kb, Update
from telegram.constants import ParseMode
from telegram.error import TelegramError
from telegram.ext import ContextTypes

from . import config as C, cryptopay, db
from .i18n import _ as T, tr
from .net import edit_q, qa, safe_send

log = logging.getLogger("mafia_qav.franchise")

PRICE = C.BOT_PRICE_USD
DAYS = C.BOT_DAYS
REMIND_DAYS = 3
TOKEN_RE = re.compile(r"^\d{6,12}:[A-Za-z0-9_-]{30,50}$")
MAX_FAILS = 5                 # падений подряд за FAIL_WINDOW — и перестаём перезапускать
FAIL_WINDOW = 15 * 60
SUPERVISE_SECONDS = 20
BOT = {"username": ""}        # username основного бота (заполняется при запуске)

# ================================================================ тексты
T("btn_mybot", "🤖 Свой бот", "🤖 Your own bot", "🤖 Քո բոտը")
T("fb_intro",
  "🤖 <b>Свой мафия-бот</b>\n\n"
  "Создай собственного бота «Мафия» — он будет работать как этот: игры в личке и в группах, "
  "рейтинг и топы, магазин, кланы, мини-игры, настройки ролей.\n\n"
  "• Цена: <b>${price}</b> за {days} дней\n"
  "• Розыгрыши, билеты на призы, кристаллы и платные карты в твоём боте не работают\n"
  "• В боте будет пометка «создан через @{parent}»\n"
  "• Ты — админ своего бота: /admin, /roles_setup (какие роли в игре), свой канал, промокоды\n"
  "• Игры в группах в твоём боте — без отдельной оплаты\n\n"
  "<b>Как подключить:</b>\n"
  "1. Открой @BotFather → /newbot → придумай имя и username\n"
  "2. Скопируй токен и нажми «🔑 Отправить токен»\n"
  "3. Оплати — бот запустится сам в течение минуты",
  "🤖 <b>Your own Mafia bot</b>\n\n"
  "Create your own «Mafia» bot — it works just like this one: games in private chat and in groups, "
  "ratings and tops, shop, clans, mini-games, role settings.\n\n"
  "• Price: <b>${price}</b> for {days} days\n"
  "• Raffles, prize tickets, crystals and paid cards are disabled in your bot\n"
  "• The bot will say «created with @{parent}»\n"
  "• You are the admin of your bot: /admin, /roles_setup (which roles play), your channel, promo codes\n"
  "• Group games in your bot need no extra payment\n\n"
  "<b>How to connect:</b>\n"
  "1. Open @BotFather → /newbot → pick a name and username\n"
  "2. Copy the token and press «🔑 Send token»\n"
  "3. Pay — the bot starts by itself within a minute",
  "🤖 <b>Քո սեփական մաֆիա-բոտը</b>\n\n"
  "Ստեղծիր քո «Մաֆիա» բոտը․ այն կաշխատի այս բոտի պես՝ խաղեր անձնականում և խմբերում, "
  "վարկանիշ, խանութ, կլաններ, մինի-խաղեր, դերերի կարգավորումներ։\n\n"
  "• Գինը՝ <b>${price}</b> {days} օրվա համար\n"
  "• Խաղարկությունները, մրցանակային տոմսերը, բյուրեղները և վճարովի քարտերը քո բոտում չեն աշխատում\n"
  "• Բոտում կլինի նշում «ստեղծված է @{parent}-ի միջոցով»\n"
  "• Դու քո բոտի ադմինն ես՝ /admin, /roles_setup, քո ալիքը, պրոմոկոդեր\n\n"
  "<b>Ինչպես միացնել․</b>\n"
  "1. Բացիր @BotFather → /newbot → ընտրիր անուն և username\n"
  "2. Պատճենիր թոքենը և սեղմիր «🔑 Ուղարկել թոքենը»\n"
  "3. Վճարիր — բոտը կմիանա ինքնուրույն մեկ րոպեի ընթացքում")
T("fb_status",
  "<b>Твой бот:</b> {bot}\nСтатус: {status}\nОплачен до: {until}",
  "<b>Your bot:</b> {bot}\nStatus: {status}\nPaid until: {until}",
  "<b>Քո բոտը՝</b> {bot}\nԿարգավիճակ՝ {status}\nՎճարված է մինչև՝ {until}")
T("fb_st_running", "✅ работает", "✅ running", "✅ աշխատում է")
T("fb_st_starting", "⏳ запускается…", "⏳ starting…", "⏳ միանում է…")
T("fb_st_stopped", "⏸ остановлен тобой", "⏸ stopped by you", "⏸ կանգնեցված է քո կողմից")
T("fb_st_unpaid", "💳 ждёт оплаты", "💳 waiting for payment", "💳 սպասում է վճարման")
T("fb_st_notoken", "🔑 нужен токен", "🔑 token needed", "🔑 անհրաժեշտ է թոքեն")
T("fb_st_error", "⚠️ не запускается — {err}", "⚠️ won't start — {err}", "⚠️ չի միանում — {err}")
T("fb_err_token", "токен недействителен, пришли новый", "the token is invalid, send a new one",
  "թոքենն անվավեր է, ուղարկիր նորը")
T("fb_err_crash", "падает при запуске, нажми «Перезапустить» или напиши админу",
  "crashes on start, press «Restart» or contact the admin", "ընկնում է միանալիս, սեղմիր «Վերագործարկել»")
T("fb_until_none", "—", "—", "—")
T("fb_until_forever", "навсегда", "forever", "ընդմիշտ")
T("fb_btn_token", "🔑 Отправить токен", "🔑 Send token", "🔑 Ուղարկել թոքենը")
T("fb_btn_token2", "🔑 Сменить токен", "🔑 Change token", "🔑 Փոխել թոքենը")
T("fb_btn_pay", "💳 Оплатить ${price}", "💳 Pay ${price}", "💳 Վճարել ${price}")
T("fb_btn_renew", "💳 Продлить ${price}", "💳 Renew ${price}", "💳 Երկարաձգել ${price}")
T("fb_btn_restart", "🔄 Перезапустить", "🔄 Restart", "🔄 Վերագործարկել")
T("fb_btn_stop", "⏸ Остановить", "⏸ Stop", "⏸ Կանգնեցնել")
T("fb_btn_start", "▶️ Запустить", "▶️ Start", "▶️ Միացնել")
T("fb_btn_open", "↗️ Открыть бота", "↗️ Open the bot", "↗️ Բացել բոտը")
T("fb_btn_refresh", "🔄 Обновить", "🔄 Refresh", "🔄 Թարմացնել")
T("fb_ask_token",
  "🔑 Пришли токен своего бота одним сообщением.\nОн выглядит так: <code>123456789:AAH...</code>\n"
  "Взять токен: @BotFather → /mybots → твой бот → API Token.\n\nСообщение с токеном я сразу удалю.",
  "🔑 Send your bot's token in one message.\nIt looks like: <code>123456789:AAH...</code>\n"
  "Get it: @BotFather → /mybots → your bot → API Token.\n\nI'll delete the message with the token right away.",
  "🔑 Ուղարկիր քո բոտի թոքենը մեկ հաղորդագրությամբ։\nԱյն այսպիսին է՝ <code>123456789:AAH...</code>\n"
  "Վերցնել՝ @BotFather → /mybots → քո բոտը → API Token։")
T("fb_tok_format", "❌ Это не похоже на токен. Он выглядит так: <code>123456789:AAH...</code>",
  "❌ That doesn't look like a token. It looks like: <code>123456789:AAH...</code>",
  "❌ Սա թոքենի նման չէ։ Այն այսպիսին է՝ <code>123456789:AAH...</code>")
T("fb_tok_bad", "❌ Telegram не принял этот токен. Проверь его в @BotFather и пришли снова.",
  "❌ Telegram rejected this token. Check it in @BotFather and send it again.",
  "❌ Telegram-ը չընդունեց այս թոքենը։ Ստուգիր @BotFather-ում և ուղարկիր նորից։")
T("fb_tok_taken", "❌ Этот бот уже подключён к другому аккаунту.", "❌ This bot is already connected to another account.",
  "❌ Այս բոտն արդեն միացված է այլ հաշվի։")
T("fb_tok_main", "❌ Это токен основного бота — нужен токен твоего нового бота.",
  "❌ That's the main bot's token — send the token of your new bot.",
  "❌ Սա հիմնական բոտի թոքենն է․ անհրաժեշտ է քո նոր բոտի թոքենը։")
T("fb_tok_ok", "✅ Бот @{u} подключён.", "✅ Bot @{u} is connected.", "✅ @{u} բոտը միացված է։")
T("fb_tok_pay", "Осталось оплатить ${price} — и он заработает.", "Just pay ${price} and it will start.",
  "Մնում է վճարել ${price}, և այն կաշխատի։")
T("fb_tok_start", "Запускаю — через минуту он будет работать.", "Starting it — it'll be up within a minute.",
  "Միացնում եմ — մեկ րոպեից կաշխատի։")
T("fb_invoice",
  "💳 <b>Свой мафия-бот</b> · ${price} за {days} дней\n\nНажми «Оплатить» — откроется @CryptoBot. "
  "После оплаты бот запустится автоматически (или нажми «Проверить оплату»).",
  "💳 <b>Your own Mafia bot</b> · ${price} for {days} days\n\nPress «Pay» — @CryptoBot will open. "
  "After payment the bot starts automatically (or press «Check payment»).",
  "💳 <b>Քո մաֆիա-բոտը</b> · ${price} {days} օրվա համար\n\nՍեղմիր «Վճարել»՝ կբացվի @CryptoBot-ը։")
T("fb_btn_paynow", "💳 Оплатить ${price}", "💳 Pay ${price}", "💳 Վճարել ${price}")
T("fb_btn_check", "🔄 Проверить оплату", "🔄 Check payment", "🔄 Ստուգել վճարումը")
T("fb_pay_off", "Оплата сейчас недоступна. Напиши администратору.", "Payment is unavailable right now. Contact the admin.",
  "Վճարումը հիմա հասանելի չէ։ Գրիր ադմինին։")
T("fb_pay_err", "Не удалось создать счёт. Попробуй через минуту.", "Couldn't create an invoice. Try again in a minute.",
  "Չհաջողվեց ստեղծել հաշիվը։ Փորձիր մեկ րոպեից։")
T("fb_pay_wait", "Оплата ещё не поступила.", "Payment hasn't arrived yet.", "Վճարումը դեռ չի ստացվել։")
T("fb_pay_expired", "Счёт истёк — создай новый.", "The invoice expired — create a new one.", "Հաշիվը ժամկետանց է — ստեղծիր նորը։")
T("fb_paid",
  "✅ <b>Оплата получена!</b> Свой бот оплачен до <b>{date}</b>.",
  "✅ <b>Payment received!</b> Your bot is paid until <b>{date}</b>.",
  "✅ <b>Վճարումը ստացվեց։</b> Քո բոտը վճարված է մինչև <b>{date}</b>։")
T("fb_paid_token", "Теперь пришли токен бота — кнопка ниже.", "Now send your bot's token — button below.",
  "Հիմա ուղարկիր բոտի թոքենը — կոճակը ներքևում է։")
T("fb_granted", "🎁 Администратор подключил тебе «Свой мафия-бот» до <b>{date}</b>.",
  "🎁 The admin gave you «Your own Mafia bot» until <b>{date}</b>.",
  "🎁 Ադմինը քեզ տրամադրեց «Քո մաֆիա-բոտը» մինչև <b>{date}</b>։")
T("fb_remind", "⏰ Твой бот @{u} оплачен до {date}. Продли, чтобы он не остановился.",
  "⏰ Your bot @{u} is paid until {date}. Renew it so it doesn't stop.",
  "⏰ Քո @{u} բոտը վճարված է մինչև {date}։ Երկարաձգիր, որ չկանգնի։")
T("fb_expired", "⛔ Оплата бота @{u} закончилась — он остановлен. База игроков сохранена: продли, и он продолжит с того же места.",
  "⛔ The payment for @{u} has ended — the bot is stopped. Player data is kept: renew and it continues where it left off.",
  "⛔ @{u} բոտի վճարումն ավարտվեց — այն կանգնեցված է։ Տվյալները պահպանված են։")
T("fb_crashed", "⚠️ Бот @{u} не запускается: {err}", "⚠️ Bot @{u} won't start: {err}", "⚠️ @{u} բոտը չի միանում՝ {err}")
T("fb_restarted", "🔄 Перезапускаю…", "🔄 Restarting…", "🔄 Վերագործարկում եմ…")


# ================================================================ данные

def bots() -> dict:
    return db.SETTINGS.setdefault("bots", {})


def info(owner: int) -> dict | None:
    return bots().get(str(owner))


def ensure(owner: int) -> dict:
    return bots().setdefault(str(owner), {"token": "", "username": "", "name": "", "until": 0, "forever": False,
                                          "enabled": True, "created": db.now(), "paid_usd": 0.0})


def is_paid(b: dict | None) -> bool:
    return bool(b) and (b.get("forever") or b.get("until", 0) > db.now())


def extend(owner: int, days: int, how: str = "") -> dict:
    b = ensure(owner)
    if days <= 0:
        b["forever"] = True
    else:
        base = max(b.get("until", 0), db.now())
        b["until"] = base + days * 86400
    b["reminded"] = False
    b["expired_sent"] = False
    b["error"] = ""
    b["how"] = how
    db.mark_dirty()
    return b


def fmt_date(ts: float) -> str:
    from datetime import datetime
    return datetime.fromtimestamp(ts, C.TZ).strftime("%d.%m.%Y %H:%M")


def until_text(lang: str, b: dict) -> str:
    if b.get("forever"):
        return tr(lang, "fb_until_forever")
    if not b.get("until"):
        return tr(lang, "fb_until_none")
    return fmt_date(b["until"])


def lang_of(uid: int) -> str:
    return (db.get(uid) or {}).get("lang", "ru")


# ================================================================ процессы дочерних ботов
PROCS: dict[str, dict] = {}       # владелец -> {"proc", "started", "fails": [...], "log"}


def child_dir(owner) -> str:
    d = os.path.join(C.FRANCHISE_DIR, str(owner))
    os.makedirs(d, exist_ok=True)
    return d


def running(owner) -> bool:
    p = PROCS.get(str(owner), {}).get("proc")
    return p is not None and p.poll() is None


def should_run(b: dict) -> bool:
    return bool(b.get("token")) and is_paid(b) and b.get("enabled", True) and not b.get("error")


def _open_log(d: str):
    path = os.path.join(d, "bot.log")
    try:
        if os.path.getsize(path) > 5 * 1024 * 1024:
            os.replace(path, path + ".old")
    except OSError:
        pass
    return open(path, "a", encoding="utf-8", errors="replace")


def start_child(owner: str, b: dict) -> bool:
    d = child_dir(owner)
    env = os.environ.copy()
    env.update({
        "MAFIA_CHILD": "1",
        "BOT_TOKEN": b["token"],
        "CHILD_OWNER_ID": str(owner),
        "PARENT_BOT": BOT["username"],
        "DB_FILE": os.path.join(d, "data.json"),
        "ADMIN_IDS": "",
        "NEWS_URL": b.get("news_url", ""),
        "NEWS_CHANNEL": "",
        "CRYPTO_PAY_TOKEN": "",
        "PYTHONIOENCODING": "utf-8",
    })
    logf = _open_log(d)
    logf.write(f"\n===== старт {time.strftime('%Y-%m-%d %H:%M:%S')} =====\n")
    logf.flush()
    try:
        proc = subprocess.Popen(
            [sys.executable, "-u", os.path.join(C.BASE_DIR, "mafia_qav_bot.py")],
            cwd=C.BASE_DIR, env=env, stdin=subprocess.PIPE, stdout=logf, stderr=subprocess.STDOUT,
            creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0),
        )
    except OSError as e:
        log.error("Не удалось запустить бота владельца %s: %s", owner, e)
        logf.close()
        return False
    slot = PROCS.setdefault(owner, {"fails": []})
    slot.update({"proc": proc, "started": time.time(), "log": logf})
    log.info("Запущен бот @%s (владелец %s), pid %s", b.get("username"), owner, proc.pid)
    return True


async def stop_child(owner: str, wait: float = 10.0):
    """Мягкая остановка: закрываем stdin — дочерний бот сохраняет базу и выходит."""
    slot = PROCS.get(str(owner))
    if not slot or not slot.get("proc"):
        return
    proc = slot["proc"]
    if proc.poll() is None:
        try:
            proc.stdin.close()
        except Exception:
            pass
        end = time.time() + wait
        while proc.poll() is None and time.time() < end:
            await asyncio.sleep(0.3)
        if proc.poll() is None:
            proc.kill()
    try:
        slot["log"].close()
    except Exception:
        pass
    slot["proc"] = None


def stop_all_sync(wait: float = 8.0):
    procs = [s["proc"] for s in PROCS.values() if s.get("proc") is not None and s["proc"].poll() is None]
    for p in procs:
        try:
            p.stdin.close()
        except Exception:
            pass
    end = time.time() + wait
    for p in procs:
        try:
            p.wait(timeout=max(0.1, end - time.time()))
        except Exception:
            p.kill()


def _log_tail(owner: str, n: int = 4000) -> str:
    try:
        with open(os.path.join(child_dir(owner), "bot.log"), encoding="utf-8", errors="replace") as f:
            f.seek(0, 2)
            size = f.tell()
            f.seek(max(0, size - n))
            return f.read()
    except OSError:
        return ""


async def _on_crash(app, owner: str, b: dict):
    slot = PROCS.setdefault(owner, {"fails": []})
    now = time.time()
    slot["fails"] = [x for x in slot.get("fails", []) if now - x < FAIL_WINDOW] + [now]
    tail = _log_tail(owner)
    bad_token = any(s in tail for s in ("InvalidToken", "Unauthorized", "was rejected by the server"))
    if bad_token:
        b["error"] = "token"
    elif len(slot["fails"]) >= MAX_FAILS:
        b["error"] = "crash"
    else:
        return
    db.mark_dirty()
    lang = lang_of(int(owner))
    err = tr(lang, "fb_err_token" if b["error"] == "token" else "fb_err_crash")
    await safe_send(app, int(owner), tr(lang, "fb_crashed", u=b.get("username", "?"), err=err), menu_kb_short(lang))
    for a in C.ADMIN_IDS:
        await safe_send(app, a, f"⚠️ Дочерний бот @{b.get('username')} (владелец <code>{owner}</code>) не запускается: "
                                f"{b['error']}. Лог: franchise/{owner}/bot.log", low=True)


async def supervise_once(app):
    now = db.now()
    for owner, b in list(bots().items()):
        lang = lang_of(int(owner))
        # напоминания об оплате
        if not b.get("forever") and b.get("until"):
            if b["until"] <= now and not b.get("expired_sent"):
                b["expired_sent"] = True
                db.mark_dirty()
                await safe_send(app, int(owner), tr(lang, "fb_expired", u=b.get("username") or "?"), menu_kb_short(lang))
            elif now < b["until"] <= now + REMIND_DAYS * 86400 and not b.get("reminded"):
                b["reminded"] = True
                db.mark_dirty()
                await safe_send(app, int(owner), tr(lang, "fb_remind", u=b.get("username") or "?",
                                                    date=fmt_date(b["until"])), menu_kb_short(lang))
        slot = PROCS.get(owner)
        proc = slot.get("proc") if slot else None
        if proc is not None and proc.poll() is not None:
            # процесс завершился сам
            code = proc.returncode
            try:
                slot["log"].close()
            except Exception:
                pass
            slot["proc"] = None
            if should_run(b):
                log.warning("Бот @%s (владелец %s) завершился с кодом %s", b.get("username"), owner, code)
                await _on_crash(app, owner, b)
            proc = None
        if should_run(b) and proc is None:
            start_child(owner, b)
        elif not should_run(b) and proc is not None:
            await stop_child(owner)
    await db.flush()


async def supervisor(app):
    await asyncio.sleep(3)
    while True:
        try:
            await supervise_once(app)
        except Exception:
            log.exception("Ошибка супервизора ботов")
        await asyncio.sleep(SUPERVISE_SECONDS)


# ================================================================ меню «Свой бот»

def status_key(owner: int, b: dict | None) -> str:
    if not b or not b.get("token"):
        return "notoken"
    if not is_paid(b):
        return "unpaid"
    if b.get("error"):
        return "error"
    if not b.get("enabled", True):
        return "stopped"
    return "running" if running(owner) else "starting"


def menu_view(uid: int):
    lang = lang_of(uid)
    b = info(uid)
    text = tr(lang, "fb_intro", price=PRICE, days=DAYS, parent=BOT["username"] or C.BOT_NAME)
    rows = []
    if b and (b.get("token") or is_paid(b)):
        st = status_key(uid, b)
        if st == "error":
            err = tr(lang, "fb_err_token" if b.get("error") == "token" else "fb_err_crash")
            status = tr(lang, "fb_st_error", err=err)
        else:
            status = tr(lang, f"fb_st_{st}")
        bot = f"@{html.escape(b['username'])}" if b.get("username") else "—"
        text += "\n\n" + tr(lang, "fb_status", bot=bot, status=status, until=until_text(lang, b))
        if b.get("username"):
            rows.append([Btn(tr(lang, "fb_btn_open"), url=f"https://t.me/{b['username']}")])
        rows.append([Btn(tr(lang, "fb_btn_token2" if b.get("token") else "fb_btn_token"), callback_data="fbt")])
        if not b.get("forever"):
            rows.append([Btn(tr(lang, "fb_btn_renew" if is_paid(b) else "fb_btn_pay", price=PRICE), callback_data="fbp")])
        if b.get("token") and is_paid(b):
            rows.append([
                Btn(tr(lang, "fb_btn_restart"), callback_data="fbr"),
                Btn(tr(lang, "fb_btn_stop" if b.get("enabled", True) else "fb_btn_start"), callback_data="fbs"),
            ])
        rows.append([Btn(tr(lang, "fb_btn_refresh"), callback_data="fb")])
    else:
        rows.append([Btn(tr(lang, "fb_btn_token"), callback_data="fbt")])
        rows.append([Btn(tr(lang, "fb_btn_pay", price=PRICE), callback_data="fbp")])
    rows.append([Btn(tr(lang, "btn_menu"), callback_data="menu")])
    return text, Kb(rows)


def menu_kb_short(lang: str):
    return Kb([[Btn(tr(lang, "btn_mybot"), callback_data="fb")]])


async def cmd_mybot(update: Update, ctx: ContextTypes.DEFAULT_TYPE):
    db.ensure(update.effective_user.id, update.effective_user.full_name)
    text, kb = menu_view(update.effective_user.id)
    await update.message.reply_text(text, reply_markup=kb, parse_mode=ParseMode.HTML, disable_web_page_preview=True)


async def fb_cb(update: Update, ctx: ContextTypes.DEFAULT_TYPE):
    q = update.callback_query
    uid = q.from_user.id
    db.ensure(uid, q.from_user.full_name)
    lang = lang_of(uid)
    data = q.data
    if data == "fbt":
        await qa(q)
        ctx.user_data["await_bot_token"] = time.time()
        await edit_q(q, tr(lang, "fb_ask_token"), Kb([[Btn(tr(lang, "rc_back"), callback_data="fb")]]))
        return
    if data == "fbp":
        await _send_invoice(q, ctx, uid, lang)
        return
    if data.startswith("fbc:"):
        await _check(q, ctx, data.split(":", 1)[1], lang)
        return
    b = info(uid)
    if data == "fbr" and b:
        b["enabled"] = True
        b["error"] = ""
        PROCS.setdefault(str(uid), {"fails": []})["fails"] = []
        db.mark_dirty()
        await qa(q, tr(lang, "fb_restarted"))
        await stop_child(str(uid))
        if should_run(b):
            start_child(str(uid), b)
    elif data == "fbs" and b:
        b["enabled"] = not b.get("enabled", True)
        db.mark_dirty()
        await qa(q, "✅")
        if not b["enabled"]:
            await stop_child(str(uid))
        elif should_run(b):
            b["error"] = ""
            start_child(str(uid), b)
    else:
        await qa(q)
    await db.flush()
    text, kb = menu_view(uid)
    await edit_q(q, text, kb)


async def try_token_text(update: Update, ctx: ContextTypes.DEFAULT_TYPE) -> bool:
    """Сообщение с токеном после кнопки «Отправить токен». True — сообщение обработано здесь."""
    ts = ctx.user_data.get("await_bot_token")
    msg = update.message
    if not ts or not msg or not msg.text:
        return False
    if time.time() - ts > 600:
        ctx.user_data.pop("await_bot_token", None)
        return False
    uid = update.effective_user.id
    lang = lang_of(uid)
    tok = msg.text.strip()
    if not TOKEN_RE.match(tok):
        if ":" in tok and tok.split(":")[0].isdigit():
            await msg.reply_text(tr(lang, "fb_tok_format"), parse_mode=ParseMode.HTML)
            return True
        ctx.user_data.pop("await_bot_token", None)   # обычный текст — не токен
        return False
    try:
        await msg.delete()          # не оставляем токен в переписке
    except TelegramError:
        pass
    if tok == C.BOT_TOKEN:
        await safe_send(ctx.application, uid, tr(lang, "fb_tok_main"))
        return True
    for owner, other in bots().items():
        if other.get("token") == tok and owner != str(uid):
            await safe_send(ctx.application, uid, tr(lang, "fb_tok_taken"))
            return True
    try:
        async with Bot(tok) as tb:
            me = await tb.get_me()
    except Exception as e:
        log.info("Токен от %s не принят: %s", uid, e)
        await safe_send(ctx.application, uid, tr(lang, "fb_tok_bad"))
        return True
    ctx.user_data.pop("await_bot_token", None)
    b = ensure(uid)
    changed = b.get("token") != tok
    b["token"] = tok
    b["username"] = me.username or ""
    b["name"] = me.first_name or ""
    b["bot_id"] = me.id
    b["error"] = ""
    b["enabled"] = True
    PROCS.setdefault(str(uid), {"fails": []})["fails"] = []
    db.mark_dirty()
    await db.flush()
    text = tr(lang, "fb_tok_ok", u=html.escape(b["username"]))
    if is_paid(b):
        text += "\n" + tr(lang, "fb_tok_start")
        if changed:
            await stop_child(str(uid))
        start_child(str(uid), b)
    else:
        text += "\n" + tr(lang, "fb_tok_pay", price=PRICE)
    await safe_send(ctx.application, uid, text)
    mtext, kb = menu_view(uid)
    await safe_send(ctx.application, uid, mtext, kb)
    for a in C.ADMIN_IDS:
        await safe_send(ctx.application, a, f"🤖 Подключён бот @{html.escape(b['username'])} · владелец "
                                            f"{html.escape(update.effective_user.full_name)} (<code>{uid}</code>)", low=True)
    return True


# ================================================================ оплата
_last_inv: dict[int, float] = {}


async def _send_invoice(q, ctx, uid: int, lang: str):
    if not cryptopay.enabled():
        await qa(q, tr(lang, "fb_pay_off"), True)
        return
    if len(db.user_active_invoices(uid)) >= 3 or time.time() - _last_inv.get(uid, 0) < 5:
        await qa(q, tr(lang, "pay_too_many"), True)
        return
    _last_inv[uid] = time.time()
    await qa(q)
    app = ctx.application
    try:
        inv = await cryptopay.create_invoice(PRICE, f"{C.BOT_NAME}: own Mafia bot, {DAYS} days",
                                             f"bot:{uid}", app.bot.username)
    except cryptopay.CryptoPayError as e:
        log.warning("createInvoice (bot) failed: %s", e)
        _last_inv.pop(uid, None)
        await safe_send(app, uid, tr(lang, "fb_pay_err"))
        return
    url = cryptopay.pay_url(inv)
    db.invoice_add(inv["invoice_id"], uid, "bot", 0, PRICE, url)
    await db.flush()
    kb = Kb([[Btn(tr(lang, "fb_btn_paynow", price=PRICE), url=url)],
             [Btn(tr(lang, "fb_btn_check"), callback_data=f"fbc:{inv['invoice_id']}")],
             [Btn(tr(lang, "rc_back"), callback_data="fb")]])
    await edit_q(q, tr(lang, "fb_invoice", price=PRICE, days=DAYS), kb)


async def _check(q, ctx, inv_id: str, lang: str):
    inv = db.INVOICES.get(inv_id)
    if not inv or inv["uid"] != q.from_user.id:
        await qa(q)
        return
    if not inv["credited"]:
        from .vault import check_invoices
        try:
            await check_invoices(ctx.application, [inv_id])
        except cryptopay.CryptoPayError as e:
            log.warning("check (bot) failed: %s", e)
        inv = db.INVOICES.get(inv_id)
    if inv["credited"]:
        await qa(q, "✅")
        text, kb = menu_view(q.from_user.id)
        await edit_q(q, text, kb)
    elif inv["status"] == "expired":
        await qa(q, tr(lang, "fb_pay_expired"), True)
    else:
        await qa(q, tr(lang, "fb_pay_wait"), True)


def activate_from_invoice(inv: dict):
    """Вызывается из vault.check_invoices сразу после зачисления — до записи базы на диск."""
    b = extend(inv["uid"], DAYS, how="crypto")
    try:
        b["paid_usd"] = round(b.get("paid_usd", 0) + float(inv["amount"]), 2)
    except ValueError:
        pass


async def notify_paid(app, inv: dict):
    owner = inv["uid"]
    b = info(owner) or {}
    lang = lang_of(owner)
    text = tr(lang, "fb_paid", date=until_text(lang, b))
    if not b.get("token"):
        text += "\n" + tr(lang, "fb_paid_token")
    elif should_run(b) and not running(owner):
        start_child(str(owner), b)
    await safe_send(app, owner, text, menu_kb_short(lang))
    u = db.get(owner)
    name = html.escape(u["name"]) if u else str(owner)
    for a in C.ADMIN_IDS:
        await safe_send(app, a, f"💰 Свой бот: {inv['amount']} {C.CRYPTO_FIAT} · {name} (<code>{owner}</code>) · "
                                f"@{html.escape(b.get('username') or '—')}", low=True)


# ================================================================ команды админа

def _admin(update: Update) -> bool:
    return update.effective_user.id in C.ADMIN_IDS


def _child_players(owner: str) -> int:
    try:
        with open(os.path.join(C.FRANCHISE_DIR, owner, "data.json"), encoding="utf-8") as f:
            return len(json.load(f).get("users", {}))
    except (OSError, ValueError):
        return 0


async def cmd_bots(update: Update, ctx: ContextTypes.DEFAULT_TYPE):
    if not _admin(update):
        return
    items = list(bots().items())
    if not items:
        await update.message.reply_text("Купленных ботов пока нет.\nВыдать бесплатно: /grant_bot ID [срок]")
        return
    lines = [f"🤖 <b>Боты конструктора: {len(items)}</b>"]
    for owner, b in items:
        u = db.get(int(owner))
        st = status_key(int(owner), b)
        lines.append(
            f"• @{html.escape(b.get('username') or '—')} · {st} · до {until_text('ru', b)}\n"
            f"   владелец {html.escape(u['name']) if u else '?'} (<code>{owner}</code>) · игроков: {_child_players(owner)}"
            f" · оплачено ${b.get('paid_usd', 0)}"
        )
    lines.append("\n/grant_bot ID [срок] — выдать/продлить · /revoke_bot ID — отключить")
    await update.message.reply_text("\n".join(lines), parse_mode=ParseMode.HTML)


async def cmd_grant_bot(update: Update, ctx: ContextTypes.DEFAULT_TYPE):
    if not _admin(update):
        return
    from .group import parse_term
    a = ctx.args or []
    if not a or not a[0].lstrip("-").isdigit():
        await update.message.reply_text(
            f"Формат: /grant_bot ID_ИГРОКА [срок]\nСрок: 1w, 10d, 2m, 1y, forever. Без срока — {DAYS} дней.")
        return
    owner = int(a[0])
    days = DAYS
    if len(a) > 1:
        d = parse_term(a[1])
        if d is None:
            await update.message.reply_text("❌ Не понял срок. Примеры: 1w, 10d, 2m, 1y, forever")
            return
        days = d
    b = extend(owner, days, how="admin")
    await db.flush()
    lang = lang_of(owner)
    await safe_send(ctx.application, owner, tr(lang, "fb_granted", date=until_text(lang, b))
                    + ("" if b.get("token") else "\n" + tr(lang, "fb_paid_token")), menu_kb_short(lang))
    await update.message.reply_text(f"✅ Свой бот для <code>{owner}</code> — до {until_text('ru', b)}"
                                    + ("" if b.get("token") else " (ждём токен от владельца)"), parse_mode=ParseMode.HTML)


async def cmd_revoke_bot(update: Update, ctx: ContextTypes.DEFAULT_TYPE):
    if not _admin(update):
        return
    a = ctx.args or []
    if not a or not info(int(a[0]) if a[0].lstrip("-").isdigit() else 0):
        await update.message.reply_text("Формат: /revoke_bot ID_ВЛАДЕЛЬЦА (список — /bots)")
        return
    owner = a[0]
    b = info(int(owner))
    b["until"] = 0
    b["forever"] = False
    b["expired_sent"] = True
    db.mark_dirty()
    await stop_child(owner)
    await db.flush()
    await update.message.reply_text(f"⛔ Бот @{b.get('username') or '—'} отключён. База сохранена в franchise/{owner}/.")
