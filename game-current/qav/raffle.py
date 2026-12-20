"""Еженедельный розыгрыш подарков Telegram.

За каждую победу в партии игрок получает 🎟 билет с номером. Раз в неделю (по умолчанию —
воскресенье 21:00 по Еревану) бот случайно выбирает выигрышные билеты, пишет победителям,
публикует результат в канал и сообщает админам, кому отправить подарок.

Настройки ниже можно переопределить в qav/config.py (те же имена) — этот файл менять не обязательно.
"""
import html
import logging
from datetime import datetime, timedelta

from telegram import InlineKeyboardButton as Btn, InlineKeyboardMarkup as Kb, Update
from telegram.constants import ParseMode
from telegram.error import TelegramError
from telegram.ext import ContextTypes

from . import config as C, db
from .i18n import tr
from .net import edit_q, post_news_or_queue, qa, safe_send

log = logging.getLogger("mafia_qav.raffle")

# ---------------------------------------------------------------- настройки
TICKETS_PER_WIN = getattr(C, "RAFFLE_TICKETS_PER_WIN", 1)   # билетов за победу в партии
WEEKDAY = getattr(C, "RAFFLE_WEEKDAY", 6)                   # 0 — понедельник … 6 — воскресенье
HOUR = getattr(C, "RAFFLE_HOUR", 21)                        # час розыгрыша (время Еревана)
# Призы по местам. gift_id — id подарка Telegram для автоотправки (узнать: /gifts).
# Если gift_id пустой или у бота не хватает звёзд — админ получит сообщение, кому отправить подарок вручную.
PRIZES = getattr(C, "RAFFLE_PRIZES", [   # еженедельно — один главный приз
    {"emoji": "🧸", "name": {"ru": "Мишка", "en": "Teddy bear", "hy": "Արջուկ"}, "gift_id": ""},
])


def prize_name(lang: str, p: dict) -> str:
    return f"{p['emoji']} {p['name'].get(lang) or p['name'].get('ru', '')}"


# ---------------------------------------------------------------- расписание

def _slot_dt(n: datetime) -> datetime:
    """Последний момент розыгрыша, который уже наступил (<= n)."""
    s = (n - timedelta(days=(n.weekday() - WEEKDAY) % 7)).replace(hour=HOUR, minute=0, second=0, microsecond=0)
    if s > n:
        s -= timedelta(days=7)
    return s


def next_draw() -> datetime:
    return _slot_dt(datetime.now(C.TZ)) + timedelta(days=7)


def due_slot() -> str | None:
    """Ключ розыгрыша, который пора провести (или None)."""
    slot = _slot_dt(datetime.now(C.TZ)).strftime("%Y-%m-%d %H:00")
    if not db.RAFFLE.get("last_slot"):
        # первый запуск: прошлые розыгрыши не догоняем
        db.RAFFLE["last_slot"] = slot
        db.mark_dirty()
        return None
    return slot if db.RAFFLE["last_slot"] < slot else None


def when_text(lang: str) -> str:
    nd = next_draw()
    left = int((nd - datetime.now(C.TZ)).total_seconds())
    d, h, m = left // 86400, left % 86400 // 3600, left % 3600 // 60
    return tr(lang, "raffle_when", day=tr(lang, f"wd_{nd.weekday()}"), time=nd.strftime("%H:%M"),
              left=(tr(lang, "time_d", d=d) + " " if d else "") + tr(lang, "time_hm", h=h, m=m))


# ---------------------------------------------------------------- экран игрока

def raffle_view(uid: int):
    u = db.get(uid)
    lang = u["lang"]
    mine = db.raffle_user_tickets(uid)
    nums = ", ".join(f"№{n}" for n in mine[:15]) + (" …" if len(mine) > 15 else "")
    text = tr(
        lang, "raffle_screen", per_win=TICKETS_PER_WIN,
        prizes="\n".join(f"{i + 1}. {prize_name(lang, p)}" for i, p in enumerate(PRIZES)),
        when=when_text(lang), mine=len(mine), nums=(f" ({nums})" if mine else ""),
        total=len(db.RAFFLE["tickets"]), players=len({x for _, x in db.RAFFLE["tickets"]}),
    )
    last = db.RAFFLE["history"][-1] if db.RAFFLE["history"] else None
    if last and last["winners"]:
        lines = [tr(lang, "raffle_last")]
        for w in last["winners"]:
            p = PRIZES[w["place"]] if w["place"] < len(PRIZES) else {"emoji": "🎁", "name": {}}
            lines.append(f"{p['emoji']} №{w['num']} — {html.escape(w['name'][:20])}")
        text += "\n\n" + "\n".join(lines)
    kb = Kb([
        [Btn(tr(lang, "btn_lobby"), callback_data="lobby")],
        [Btn(tr(lang, "btn_menu"), callback_data="menu")],
    ])
    return text, kb


async def cmd_raffle(update: Update, ctx: ContextTypes.DEFAULT_TYPE):
    db.ensure(update.effective_user.id, update.effective_user.full_name)
    text, kb = raffle_view(update.effective_user.id)
    await update.message.reply_text(text, reply_markup=kb, parse_mode=ParseMode.HTML)


async def raffle_cb(update: Update, ctx: ContextTypes.DEFAULT_TYPE):
    q = update.callback_query
    db.ensure(q.from_user.id, q.from_user.full_name)
    await qa(q)
    text, kb = raffle_view(q.from_user.id)
    await edit_q(q, text, kb)


# ---------------------------------------------------------------- проведение

def channel_text(res: dict, lang: str) -> str:
    lines = [tr(lang, "raffle_ch_head", bot=C.BOT_NAME, date=res["slot"][:10]),
             tr(lang, "raffle_ch_stats", total=res["total"], players=res["players"]), ""]
    for w in res["winners"]:
        p = PRIZES[w["place"]]
        u = db.USERS.get(str(w["uid"]), {})
        lines.append(f"{prize_name(lang, p)} — 🎟 №{w['num']} · <b>{html.escape(db.deco(u) + w['name'][:24])}</b>")
    lines += ["", tr(lang, "raffle_ch_foot", per_win=TICKETS_PER_WIN, when=when_text(lang))]
    return "\n".join(lines)


async def _send_gift(app, uid: int, gift_id: str) -> bool:
    if not gift_id or not hasattr(app.bot, "send_gift"):
        return False
    try:
        await app.bot.send_gift(user_id=uid, gift_id=gift_id, text=f"{C.BOT_NAME} 🎉")
        return True
    except TypeError:
        try:
            await app.bot.send_gift(chat_id=uid, gift_id=gift_id, text=f"{C.BOT_NAME} 🎉")
            return True
        except TelegramError as e:
            log.warning("send_gift %s: %s", uid, e)
    except TelegramError as e:
        log.warning("send_gift %s: %s", uid, e)
    return False


async def run_draw(app, slot: str) -> dict:
    res = db.raffle_draw(len(PRIZES), slot)
    await db.flush()
    if not res["total"]:
        log.info("Розыгрыш %s: билетов нет, пропускаю", slot)
        return res
    await post_news_or_queue(app, channel_text(res, C.CHANNEL_LANG))
    admin_lines = [f"🎰 <b>Розыгрыш {slot}</b> · билетов {res['total']} · участников {res['players']}\n"]
    for w in res["winners"]:
        p = PRIZES[w["place"]]
        auto = await _send_gift(app, w["uid"], p.get("gift_id", ""))
        u = db.get(w["uid"])
        if u:
            key = "raffle_won_auto" if auto else "raffle_won"
            await safe_send(app, w["uid"], tr(u["lang"], key, num=w["num"], prize=prize_name(u["lang"], p)))
        link = f'<a href="tg://user?id={w["uid"]}">{html.escape(w["name"][:24])}</a>'
        status = "✅ отправлен ботом" if auto else "⚠️ отправь подарок вручную"
        admin_lines.append(f"{prize_name('ru', p)} — №{w['num']} · {link} (<code>{w['uid']}</code>) · {status}")
    for a in C.ADMIN_IDS:
        await safe_send(app, a, "\n".join(admin_lines))
    return res


async def tick(app):
    """Вызывается раз в минуту из janitor."""
    slot = due_slot()
    if slot:
        await run_draw(app, slot)


# ---------------------------------------------------------------- админ

async def cmd_raffle_now(update: Update, ctx: ContextTypes.DEFAULT_TYPE):
    if update.effective_user.id not in C.ADMIN_IDS:
        return
    if not ctx.args or ctx.args[0].lower() != "да":
        await update.message.reply_text(
            f"Сейчас в барабане {len(db.RAFFLE['tickets'])} билетов. Провести розыгрыш прямо сейчас?\n"
            "Билеты сгорят, результат уйдёт в канал. Подтверди: /raffle_now да"
        )
        return
    slot = datetime.now(C.TZ).strftime("%Y-%m-%d %H:%M") + " (вручную)"
    res = await run_draw(ctx.application, slot)
    if not res["total"]:
        await update.message.reply_text("Билетов нет — розыгрыш не проведён.")


async def cmd_gifts(update: Update, ctx: ContextTypes.DEFAULT_TYPE):
    """Список подарков Telegram с id — для автоотправки (RAFFLE_PRIZES → gift_id)."""
    if update.effective_user.id not in C.ADMIN_IDS:
        return
    bot = ctx.application.bot
    if not hasattr(bot, "get_available_gifts"):
        await update.message.reply_text("Обнови библиотеку: pip install -U python-telegram-bot — тогда появятся подарки.")
        return
    try:
        gifts = (await bot.get_available_gifts()).gifts
    except TelegramError as e:
        await update.message.reply_text(f"❌ {e}")
        return
    lines = ["🎁 <b>Подарки Telegram</b> (цена в ⭐ — списывается со звёзд бота)\n"]
    for g in gifts[:40]:
        emoji = getattr(getattr(g, "sticker", None), "emoji", "") or "🎁"
        lines.append(f"{emoji} {g.star_count}⭐ — <code>{g.id}</code>")
    lines.append("\nЧтобы бот отправлял подарки сам: впиши id в gift_id в RAFFLE_PRIZES и пополни звёзды бота.")
    await update.message.reply_text("\n".join(lines), parse_mode=ParseMode.HTML)
