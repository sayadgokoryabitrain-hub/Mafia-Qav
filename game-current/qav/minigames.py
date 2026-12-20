"""🎮 Мини-игры на анимациях Telegram (🎲 🎯 🏀 ⚽ 🎳 🎰).

Бесплатные попытки каждый день (MG_DAILY, у VIP — MG_DAILY_VIP). Без ставок: только выигрыш
монет 🪙, снежинок ❄️ (во время ивента) и, на джекпоте, билета розыгрыша.
Результат определяет сам Telegram (send_dice), подделать его нельзя.
"""
import asyncio
import logging

from telegram import InlineKeyboardButton as Btn, InlineKeyboardMarkup as Kb, Update
from telegram.error import TelegramError
from telegram.ext import ContextTypes

from . import config as C, db, xmas
from .i18n import tr
from .net import edit_q, qa, safe_send

log = logging.getLogger("mafia_qav.minigames")

MG_DAILY = getattr(C, "MG_DAILY", 10)
MG_DAILY_VIP = getattr(C, "MG_DAILY_VIP", 15)
GAMES = ["🎲", "🎯", "🏀", "⚽", "🎳", "🎰"]
_busy: set[int] = set()


def reward(emoji: str, value: int) -> tuple[int, int, int]:
    """(монеты, снежинки, билеты) за выпавшее значение."""
    if emoji in ("🎲", "🎯", "🎳"):
        return {6: (30, 3, 0), 5: (15, 1, 0), 4: (5, 0, 0)}.get(value, (0, 0, 0))
    if emoji == "🏀":
        return (20, 2, 0) if value in (4, 5) else (0, 0, 0)
    if emoji == "⚽":
        return (15, 1, 0) if value in (3, 4, 5) else (0, 0, 0)
    if emoji == "🎰":
        if value == 64:
            return (300, 10, 1)       # 777
        if value in (1, 22, 43):
            return (100, 5, 0)        # три одинаковых
        return (2, 0, 0)
    return (0, 0, 0)


def left_today(u: dict) -> int:
    mg = u.get("mg") or {}
    if mg.get("day") != db.day_key():
        mg = {"day": db.day_key(), "n": 0}
        u["mg"] = mg
    limit = MG_DAILY_VIP if db.is_vip(u) else MG_DAILY
    return max(0, limit - mg["n"])


def mg_view(uid: int):
    u = db.get(uid)
    lang = u["lang"]
    text = tr(lang, "mg_head", left=left_today(u), daily=MG_DAILY, vip=MG_DAILY_VIP)
    rows = [[Btn(e, callback_data=f"mgp:{i}") for i, e in enumerate(GAMES[:3])],
            [Btn(e, callback_data=f"mgp:{i + 3}") for i, e in enumerate(GAMES[3:])],
            [Btn("🎄", callback_data="xmas"), Btn(tr(lang, "btn_menu"), callback_data="menu")]]
    return text, Kb(rows)


async def cmd_mg(update: Update, ctx: ContextTypes.DEFAULT_TYPE):
    db.ensure(update.effective_user.id, update.effective_user.full_name)
    text, kb = mg_view(update.effective_user.id)
    await update.message.reply_text(text, reply_markup=kb, parse_mode="HTML")


async def mg_cb(update: Update, ctx: ContextTypes.DEFAULT_TYPE):
    q = update.callback_query
    uid = q.from_user.id
    db.ensure(uid, q.from_user.full_name)
    u = db.get(uid)
    lang = u["lang"]
    if q.data == "mg":
        await qa(q)
        await edit_q(q, *mg_view(uid))
        return
    try:
        emoji = GAMES[int(q.data.split(":")[1])]
    except (ValueError, IndexError):
        await qa(q)
        return
    if uid in _busy:
        await qa(q, "⏳")
        return
    if left_today(u) <= 0:
        await qa(q, tr(lang, "mg_none"), True)
        return
    _busy.add(uid)
    try:
        u["mg"]["n"] += 1
        db.mark_dirty()
        await qa(q)
        try:
            msg = await ctx.application.bot.send_dice(uid, emoji=emoji)
        except TelegramError as e:
            u["mg"]["n"] -= 1
            log.warning("send_dice: %s", e)
            return
        value = msg.dice.value
        await asyncio.sleep(3.5)   # ждём, пока проиграется анимация
        coins, snow, tickets = reward(emoji, value)
        if not xmas.active():
            snow = 0
        if coins:
            db.apply_reward(u, "coins", coins)
        if snow:
            db.apply_reward(u, "snow", snow)
        if tickets:
            db.raffle_issue(uid, tickets)
        if coins >= 5 or snow or tickets:
            parts = [f"🪙 +{coins}"] + ([f"❄️ +{snow}"] if snow else []) + ([f"🎟 +{tickets}"] if tickets else [])
            text = tr(lang, "mg_win", prize=" · ".join(parts))
        else:
            text = tr(lang, "mg_lose")
        text += "\n" + tr(lang, "mg_left", left=left_today(u))
        await safe_send(app := ctx.application, uid, text, Kb([
            [Btn(tr(lang, "mg_again", e=emoji), callback_data=q.data)],
            [Btn("🎮", callback_data="mg"), Btn("🎄", callback_data="xmas")],
        ]))
        await xmas.progress_and_notify(app, uid, {"mg": 1, "mg_win": 1 if (coins >= 5 or snow) else 0})
    finally:
        _busy.discard(uid)
