"""Продолжение игры за тем же столом после окончания партии.

После итогов всем игрокам приходит «Продолжить?» с таймером. Кто нажал — остаётся за столом.
• нажавших ≥ MIN_PLAYERS — ведущему: «▶️ Начать сейчас» или «⏳ Подождать»;
• меньше — стол ждёт игроков (открытый виден в лобби, приватный — по коду/ссылке);
• никто не нажал — стол закрывается.
Настройки стола (язык, приватность, код, скрытие ролей, режим) сохраняются.
"""
import asyncio
import logging

from telegram import InlineKeyboardButton as Btn, InlineKeyboardMarkup as Kb, Update
from telegram.ext import ContextTypes

from . import config as C, db
from .core import CODES, TABLES, USER_TABLE, Table, new_table_id
from .net import qa, safe_edit, safe_send

log = logging.getLogger("mafia_qav.rematch")

REMATCH_SECONDS = getattr(C, "REMATCH_SECONDS", 15)
OFFERS: dict[int, dict] = {}   # id старого стола -> {"t", "yes", "msgs", "event"}


def _text(o: dict, rem: int | None) -> str:
    t = o["t"]
    names = ", ".join(t.name(u) for u in t.players if u in o["yes"]) or "—"
    timer = t.tr("timer", s=rem) if rem else t.tr("timer_done")
    return t.tr("rm_ask", yes=len(o["yes"]), total=len(t.players), mn=C.MIN_PLAYERS, names=names) + "\n" + timer


def _kb(o: dict):
    t = o["t"]
    return Kb([[Btn(t.tr("rm_btn", n=len(o["yes"]), total=len(t.players)), callback_data=f"rm:{t.id}")]])


async def offer(app, t: Table):
    """Вызывается из finish() после итогов. Длится REMATCH_SECONDS."""
    if REMATCH_SECONDS <= 0 or not t.players:
        return
    o = {"t": t, "yes": set(), "msgs": {}, "event": asyncio.Event()}
    OFFERS[t.id] = o
    try:
        async def first(u: int):
            o["msgs"][u] = await safe_send(app, u, _text(o, REMATCH_SECONDS), _kb(o))
        await asyncio.gather(*(first(u) for u in t.players))
        loop = asyncio.get_running_loop()
        end = loop.time() + REMATCH_SECONDS
        o["end"] = end
        while True:
            left = end - loop.time()
            if left <= 0:
                break
            try:
                await asyncio.wait_for(o["event"].wait(), timeout=min(5, left))
                break
            except asyncio.TimeoutError:
                await _refresh(app, o, max(1, round(end - loop.time())))
        await _refresh(app, o, None, final=True)
        await _resolve(app, o)
    finally:
        OFFERS.pop(t.id, None)


async def _refresh(app, o: dict, rem, final: bool = False):
    for u, mid in list(o["msgs"].items()):
        if mid:
            await safe_edit(app, u, mid, _text(o, rem), None if final else _kb(o), low=not final)


async def rematch_cb(update: Update, ctx: ContextTypes.DEFAULT_TYPE):
    q = update.callback_query
    uid = q.from_user.id
    try:
        o = OFFERS.get(int(q.data.split(":")[1]))
    except ValueError:
        o = None
    if not o or uid not in o["t"].players:
        await qa(q, "⌛")
        return
    t = o["t"]
    if uid in USER_TABLE:
        await qa(q, t.tr("already_seated_leave"), True)
        return
    if uid in o["yes"]:
        o["yes"].discard(uid)
        await qa(q, t.tr("rm_no"))
    else:
        o["yes"].add(uid)
        await qa(q, t.tr("rm_yes"))
    if len(o["yes"]) >= len(t.players):
        o["event"].set()
    else:
        loop = asyncio.get_running_loop()
        await _refresh(ctx.application, o, max(1, round(o['end'] - loop.time())))


async def _resolve(app, o: dict):
    from .lobby import table_view
    old = o["t"]
    yes = [u for u in old.players if u in o["yes"] and u not in USER_TABLE]
    if not yes:
        for u in old.players:
            await safe_send(app, u, old.tr("rm_closed"), low=True)
        return
    host = old.host_id if old.host_id in yes else yes[0]
    nt = Table(new_table_id(), host, old.players[host], db.deco(db.get(host)), old.lang, "rematch", old.private)
    # тот же код и ссылка-приглашение
    CODES.pop(nt.code, None)
    nt.code = old.code
    CODES[nt.code] = nt.id
    nt.reveal_night, nt.reveal_vote, nt.mode = old.reveal_night, old.reveal_vote, old.mode
    nt.sheriff_shoot = old.sheriff_shoot
    nt.watchers = set(old.watchers)
    for u in yes:
        nt.players[u] = old.players[u]
        nt.deco[u] = db.deco(db.get(u))
        USER_TABLE[u] = nt.id
    TABLES[nt.id] = nt
    for u in old.players:
        if u not in yes:
            await safe_send(app, u, old.tr("rm_left_out"), low=True)
    for u in yes:
        text, kb = table_view(nt, u)
        mid = await safe_send(app, u, text, kb)
        if mid:
            nt.lobby_msgs[u] = mid
    if len(yes) >= C.MIN_PLAYERS:
        await safe_send(app, host, nt.tr("rm_host_ready", n=len(yes)), Kb([
            [Btn(nt.tr("btn_begin"), callback_data=f"begin:{nt.id}")],
            [Btn(nt.tr("rm_wait"), callback_data=f"rmw:{nt.id}")],
        ]))
    else:
        for u in yes:
            await safe_send(app, u, nt.tr("rm_need_more", n=C.MIN_PLAYERS - len(yes)), low=True)


async def wait_cb(update: Update, ctx: ContextTypes.DEFAULT_TYPE):
    """Ведущий решил подождать других игроков."""
    q = update.callback_query
    try:
        t = TABLES.get(int(q.data.split(":")[1]))
    except ValueError:
        t = None
    if not t or t.phase != "lobby" or q.from_user.id != t.host_id:
        await qa(q)
        return
    await qa(q, "⏳")
    from .lobby import invite_link
    key = "rm_waiting_private" if t.private else "rm_waiting_public"
    try:
        await q.edit_message_text(t.tr(key, code=t.code, link=invite_link(t)), parse_mode="HTML")
    except Exception:
        pass
