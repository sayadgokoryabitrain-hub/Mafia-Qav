"""Меню, лобби, столы, язык, рейтинг, профиль, чат внутри бота."""
import asyncio
import html
import logging
import random
import time
from urllib.parse import quote

from telegram import InlineKeyboardButton as Btn, InlineKeyboardMarkup as Kb, Update
from telegram.constants import ParseMode
from telegram.error import TelegramError
from telegram.ext import ContextTypes

from . import config as C, cup, db, economy
from .core import (
    MAFIA_TEAM, MODES, ROLE_ORDER, TABLES, bot_roles_off, effective_off, USER_TABLE, Table, composition, first_at, drop_table, find_by_code, make_roles, new_table_id,
    refund_if_unstarted, running_games, spectators,
)
from .game import game_loop, roles_overview, spect
from .i18n import FLAGS, LANG_NAMES, LANGS, tr
from .net import LIM, broadcast, edit_q, qa, safe_edit, safe_send, valid_url

log = logging.getLogger("mafia_qav.lobby")
BOT = {"username": ""}   # заполняется при запуске (нужно для ссылок-приглашений)



# ================================================================ помощники

def guess_lang(code: str | None) -> str:
    code = (code or "").lower()
    if code.startswith("hy"):
        return "hy"
    if code.startswith("ru"):
        return "ru"
    return "en"


def me(tg) -> dict:
    """Игрок из базы (создаётся при необходимости)."""
    return db.ensure(tg.id, tg.full_name)


def lang_of(uid: int) -> str:
    u = db.get(uid)
    return u["lang"] if u else "ru"


def back_kb(lang: str):
    return Kb([[Btn(tr(lang, "btn_menu"), callback_data="menu")]])


async def reply(update: Update, text: str, kb=None):
    await update.message.reply_text(text, reply_markup=kb, parse_mode=ParseMode.HTML)


# ================================================================ тексты: правила, роли

def unlock_text(lang: str) -> str:
    """«комиссар (4+), доктор (5+) …» — считается прямо из таблицы баланса."""
    parts = []
    off = bot_roles_off()
    for r in ROLE_ORDER:
        if r in ("civilian", "mafia") or r in off:
            continue
        n = first_at(r)
        if n:
            parts.append((n, f"{tr(lang, 'role_' + r)} ({n}+)"))
    return ", ".join(p for _, p in sorted(parts, key=lambda x: x[0]))


def rules_text(lang: str) -> str:
    return tr(
        lang, "rules", unlock=unlock_text(lang), bot=C.BOT_NAME, mn=C.MIN_PLAYERS, mx=C.MAX_PLAYERS, win=C.WIN_PTS, play=C.PLAY_PTS,
        kill=C.PTS["kill"], save=C.PTS["save"], find=C.PTS["find"], guard=C.PTS["guard"],
        block=C.PTS["block"], vote=C.PTS["vote"], cplay=C.COIN_PLAY, cwin=C.COIN_WIN, ctask=C.COIN_TASK,
    )


def roles_text(lang: str) -> str:
    blocks = [tr(lang, "roles_head", bot=C.BOT_NAME)]
    off = bot_roles_off()
    for r in ROLE_ORDER:
        if r in off:
            continue
        n = first_at(r)
        when = tr(lang, "when_" + r) if r in ("civilian", "mafia") else tr(lang, "when_from", n=n or C.MAX_PLAYERS)
        blocks.append(f"<b>{tr(lang, 'role_' + r)}</b> · {when}\n{tr(lang, 'hint_' + r)}")
    return "\n\n".join(blocks)


# ================================================================ главное меню

def main_menu(uid: int):
    u = db.get(uid)
    lang = u["lang"]
    status = tr(lang, "menu_status", coins=u["coins"], tickets=u["tickets"]) + f" · 💠 {u['gems']}"
    if db.is_vip(u):
        status += " · " + vip_label(lang, u)
    if C.CHILD_MODE:
        status = tr(lang, "menu_status", coins=u["coins"], tickets=u["tickets"])
        if db.is_vip(u):
            status += " · " + vip_label(lang, u)
    text = tr(lang, "menu", bot=C.BOT_NAME) + "\n\n" + status
    b = lambda key, data: Btn(tr(lang, key), callback_data=data)
    if C.CHILD_MODE:
        # бот из конструктора: без розыгрышей, кристаллов, карт и новогодних призов
        text += "\n\n" + C.powered_line(lang)
        rows = [
            [b("btn_lobby", "lobby")],
            [b("btn_new", "new"), b("btn_join_code", "code")],
            [b("btn_top", "top:all"), b("btn_me", "me")],
            [b("btn_shop", "shop"), b("btn_daily", "daily")],
            [b("btn_clans", "clan"), b("btn_minigames", "mg")],
            [b("btn_ref", "ref"), b("btn_promo", "promo")],
            [b("btn_rules", "rules"), b("btn_roles", "roles")],
        ]
        if C.PARENT_BOT:
            rows.append([Btn(tr(lang, "btn_mybot"), url=f"https://t.me/{C.PARENT_BOT}?start=mybot")])
    else:
        rows = [
            [b("btn_lobby", "lobby")],
            [b("btn_new", "new"), b("btn_join_code", "code")],
            [b("btn_top", "top:all"), b("btn_me", "me")],
            [b("btn_shop", "shop"), b("btn_daily", "daily")],
            [b("btn_xmas", "xmas"), b("btn_minigames", "mg")],
            [b("btn_clans", "clan"), b("btn_raffle", "raffle")],
            [b("btn_vault", "vault")],
            [b("btn_ref", "ref"), b("btn_promo", "promo")],
            [b("btn_rules", "rules"), b("btn_roles", "roles")],
            [b("btn_mybot", "fb")],
        ]
        cup_row = cup.menu_row(lang)   # 🏆 Mafia QAV — с камерами (появится, когда задан CUP_URL)
        if cup_row:
            rows.insert(0, cup_row)
    last = [b("btn_lang", "lang")]
    if valid_url(C.NEWS_URL):
        last.insert(0, Btn(tr(lang, "btn_news"), url=C.NEWS_URL))
    rows.append(last)
    return text, Kb(rows)


def vip_label(lang: str, u: dict) -> str:
    if db.fx(u)["vip"]:
        return tr(lang, "vip_forever")
    return tr(lang, "vip_tag", days=db.vip_days_left(u))


def lang_kb(prefix: str = "setlang"):
    return Kb([[Btn(f"{FLAGS[l]} {LANG_NAMES[l]}", callback_data=f"{prefix}:{l}") for l in LANGS]])


# ================================================================ /start

async def cmd_start(update: Update, ctx: ContextTypes.DEFAULT_TYPE):
    tg = update.effective_user
    uid = tg.id
    if ctx.args and ctx.args[0][:1] == "g" and ctx.args[0][1:].lstrip("-").isdigit():
        from .group import join_deeplink          # кнопка «Присоединиться» из группы
        await join_deeplink(update, ctx, ctx.args[0][1:])
        return
    if ctx.args and ctx.args[0].startswith("cup") and not C.CHILD_MODE:
        await cup.start_payload(update, ctx, ctx.args[0][3:])   # кнопка Mafia QAV из группы / приглашение
        return
    if ctx.args and ctx.args[0] == "mybot" and not C.CHILD_MODE:
        from .franchise import cmd_mybot          # кнопка «Свой бот» из дочернего бота
        await cmd_mybot(update, ctx)
        return
    if ctx.args and ctx.args[0].startswith("buy") and ctx.args[0][3:].lstrip("-").isdigit():
        from .group import buy_deeplink           # покупка активации группы
        await buy_deeplink(update, ctx, ctx.args[0][3:])
        return
    ref = 0
    if ctx.args and ctx.args[0].startswith("ref_") and ctx.args[0][4:].isdigit():
        ref = int(ctx.args[0][4:])
    code = ctx.args[0][2:] if ctx.args and ctx.args[0].startswith("t_") else ""
    clan_code = ctx.args[0][2:] if ctx.args and ctx.args[0].startswith("c_") else ""
    u, _, _ = db.register(uid, tg.full_name, guess_lang(tg.language_code), ref)
    if code:
        ctx.user_data["join_code"] = code
    if not u["lang_set"]:
        await reply(update, tr("ru", "choose_lang"), lang_kb())
        return
    if ctx.user_data.pop("join_code", None):
        await join_by_code_msg(update, ctx, code)
        return
    if clan_code:
        from .clans import join_by_code
        await join_by_code(update, ctx, clan_code)
        return
    t = TABLES.get(USER_TABLE.get(uid))
    if t and t.phase == "lobby":
        text, kb = table_view(t, uid)
        m = await update.message.reply_text(text, reply_markup=kb, parse_mode=ParseMode.HTML)
        t.lobby_msgs[uid] = m.message_id
        return
    if t:
        await reply(update, tr(u["lang"], "in_game_now", id=t.id))
        return
    text, kb = main_menu(uid)
    await reply(update, text, kb)


async def setlang_cb(update: Update, ctx: ContextTypes.DEFAULT_TYPE):
    q = update.callback_query
    lang = q.data.split(":")[1]
    if lang not in LANGS:
        await qa(q)
        return
    u = me(q.from_user)
    first = not u["lang_set"]
    u["lang"], u["lang_set"] = lang, True
    db.mark_dirty()
    await qa(q, tr(lang, "lang_set", name=LANG_NAMES[lang]))
    code = ctx.user_data.pop("join_code", None)
    if code:
        t, err = seat_by_code(q.from_user, code)
        if t:
            t.lobby_msgs[q.from_user.id] = q.message.message_id
            text, kb = table_view(t, q.from_user.id)
            if first:
                text = tr(lang, "welcome", days=C.TRIAL_DAYS) + "\n\n" + text
            await edit_q(q, text, kb)
            await refresh_table(ctx.application, t, skip=q.from_user.id)
            return
        text, kb = main_menu(q.from_user.id)
        await edit_q(q, tr(lang, err[0], **err[1]) + "\n\n" + text, kb)
        return
    text, kb = main_menu(q.from_user.id)
    if first:
        welcome = tr(lang, "welcome", days=C.TRIAL_DAYS)
        if u["ref_by"]:
            welcome += "\n" + tr(lang, "welcome_ref", coins=C.REF_WELCOME_COINS)
        text = welcome + "\n\n" + text
    await edit_q(q, text, kb)


async def cmd_lang(update: Update, ctx: ContextTypes.DEFAULT_TYPE):
    me(update.effective_user)
    await reply(update, tr("ru", "choose_lang"), lang_kb())


async def lang_cb(update: Update, ctx: ContextTypes.DEFAULT_TYPE):
    q = update.callback_query
    await qa(q)
    me(q.from_user)
    await edit_q(q, tr("ru", "choose_lang"), lang_kb())


async def cmd_myid(update: Update, ctx: ContextTypes.DEFAULT_TYPE):
    await update.message.reply_text(f"Telegram id: {update.effective_user.id}")


# ================================================================ простые экраны

async def menu_cb(update, ctx):
    q = update.callback_query
    await qa(q)
    me(q.from_user)
    text, kb = main_menu(q.from_user.id)
    await edit_q(q, text, kb)


async def cmd_rules(update, ctx):
    await reply(update, rules_text(me(update.effective_user)["lang"]))


async def rules_cb(update, ctx):
    q = update.callback_query
    await qa(q)
    lang = me(q.from_user)["lang"]
    await edit_q(q, rules_text(lang), back_kb(lang))


async def roles_cb(update, ctx):
    q = update.callback_query
    await qa(q)
    lang = me(q.from_user)["lang"]
    await edit_q(q, roles_text(lang), back_kb(lang))


# ================================================================ рейтинг / профиль

def fmt_hm(lang: str, seconds: int) -> str:
    return tr(lang, "time_hm", h=seconds // 3600, m=seconds % 3600 // 60)


def fmt_left(lang: str, seconds: int) -> str:
    days = seconds // 86400
    rest = fmt_hm(lang, seconds % 86400)
    return tr(lang, "time_d", d=days) + " " + rest if days else rest


def top_text(kind: str, uid: int | None, lang: str, limit: int = 10) -> str:
    medals = ["🥇", "🥈", "🥉"]
    if kind == "all":
        entries = [(k, u["points"], f" · {u['wins']}/{u['games']}") for k, u in db.leaderboard_all()]
        head = tr(lang, "top_all", bot=C.BOT_NAME)
    else:
        entries = [(k, p, "") for k, p in db.leaderboard_period(kind)]
        head = tr(lang, f"top_{kind}")
    if not entries:
        return f"{head}\n\n{tr(lang, 'top_empty')}"
    lines = [f"{head}\n"]
    for i, (k, pts, extra) in enumerate(entries[:limit]):
        u = db.USERS.get(k, {})
        mark = medals[i] if i < 3 else f"{i + 1}."
        lines.append(f"{mark} {html.escape(db.deco(u) + u.get('name', '?')[:24])} — <b>{pts}</b> ⭐{extra}")
    if uid is not None:
        for i, (k, pts, _) in enumerate(entries):
            if k == str(uid) and i >= limit:
                lines.append(f"…\n{i + 1}. {tr(lang, 'you')} — <b>{pts}</b> ⭐")
    if kind == "all":
        lines.append("\n" + tr(lang, "top_note"))
    else:
        prizes = {"day": C.PRIZES_DAY, "week": C.PRIZES_WEEK, "month": C.PRIZES_MONTH}[kind]
        pr = " ".join(f"{medals[i]} {p}🪙" for i, p in enumerate(prizes))
        lines.append("\n" + tr(lang, "top_prizes", prizes=pr, left=fmt_left(lang, db.reset_in(kind))))
        if kind == "week":
            lines.append(tr(lang, "top_week_vip", d=C.WEEK_WINNER_VIP_DAYS))
        if kind == "month":
            lines.append(tr(lang, "top_month_vip", d=C.MONTH_WINNER_VIP_DAYS))
    return "\n".join(lines)


def top_kb(lang: str, active: str):
    def tab(kind, key):
        return Btn(("• " if kind == active else "") + tr(lang, key), callback_data=f"top:{kind}")
    return Kb([
        [tab("day", "tab_day"), tab("week", "tab_week"), tab("month", "tab_month")],
        [tab("all", "tab_all")],
        [Btn(tr(lang, "btn_menu"), callback_data="menu")],
    ])


async def cmd_top(update, ctx):
    u = me(update.effective_user)
    kind = ctx.args[0] if ctx.args and ctx.args[0] in db.PERIOD_KINDS else "all"
    await reply(update, top_text(kind, update.effective_user.id, u["lang"]), top_kb(u["lang"], kind))


async def top_cb(update, ctx):
    q = update.callback_query
    await qa(q)
    u = me(q.from_user)
    kind = q.data.split(":")[1] if ":" in q.data else "all"
    if kind not in ("all",) + db.PERIOD_KINDS:
        kind = "all"
    await edit_q(q, top_text(kind, q.from_user.id, u["lang"]), top_kb(u["lang"], kind))


def profile_text(uid: int, name: str) -> str:
    u = db.get(uid)
    lang = u["lang"]
    if not u["games"] and not u["points"]:
        place_line = ""
    else:
        place = next((i + 1 for i, (k, _) in enumerate(db.leaderboard_all()) if k == str(uid)), 0)
        place_line = tr(lang, "p_place", place=place, total=len(db.USERS))
    winrate = round(100 * u["wins"] / u["games"]) if u["games"] else 0
    lines = [
        f"👤 <b>{html.escape(db.deco(u) + name)}</b>",
        tr(lang, "p_rank", rank=tr(lang, db.rank_key(u["points"]))),
        tr(lang, "p_points", pts=u["points"]) + (" " + place_line if place_line else ""),
        tr(lang, "p_games", g=u["games"], w=u["wins"], wr=winrate),
        tr(lang, "p_wallet", coins=u["coins"], tickets=u["tickets"]),
        tr(lang, "p_gems", gems=u["gems"], cards=" ".join(C.COLLECTIBLES[c]["emoji"] for c in u["cards"] if c in C.COLLECTIBLES) or "—"),
    ]
    if db.is_vip(u):
        lines.append(vip_label(lang, u) if db.fx(u)["vip"] else tr(lang, "p_vip", days=db.vip_days_left(u)))
    if db.trial_days_left(u) > 0:
        lines.append(tr(lang, "p_trial", days=db.trial_days_left(u)))
    if u["boost_games"] > 0:
        lines.append(tr(lang, "p_boost", n=u["boost_games"]))
    t = C.TITLES.get(u["title"])
    if t:
        lines.append(tr(lang, "p_title", title=f"{t[0]} {tr(lang, 'tn_' + u['title'])}"))
    lines.append(tr(lang, "p_refs", n=u["refs"]))
    lines += ["", tr(lang, "p_tasks")]
    for k in ("kill", "save", "find", "guard", "block", "vote"):
        lines.append(f"{tr(lang, 'task_' + k)}: {u['tasks'].get(k, 0)}")
    return "\n".join(lines)


async def cmd_me(update, ctx):
    tg = update.effective_user
    u = me(tg)
    await reply(update, profile_text(tg.id, tg.full_name), back_kb(u["lang"]))


async def me_cb(update, ctx):
    q = update.callback_query
    await qa(q)
    u = me(q.from_user)
    await edit_q(q, profile_text(q.from_user.id, q.from_user.full_name), back_kb(u["lang"]))


# ================================================================ лобби

def lobby_view(uid: int, flt: str = "all"):
    lang = lang_of(uid)
    open_tables = sorted(
        (t for t in TABLES.values() if t.phase == "lobby" and not t.private and (flt == "all" or t.lang == flt)),
        key=lambda t: t.id,
    )
    text = tr(lang, "lobby_head", open=len(open_tables), running=running_games()) + "\n\n" + (
        tr(lang, "lobby_pick") if open_tables else tr(lang, "lobby_none")
    )
    rows = [[
        Btn(("• " if flt == "all" else "") + f"🌍 {tr(lang, 'flt_all')}", callback_data="lobby:all")
    ] + [
        Btn(("• " if flt == l else "") + FLAGS[l], callback_data=f"lobby:{l}") for l in LANGS
    ]]
    for t in open_tables[:20]:
        hide = "🙈 " if not (t.reveal_night and t.reveal_vote) else ""
        rows.append([Btn(
            f"{FLAGS[t.lang]} {hide}#{t.id} · {t.deco.get(t.host_id, '')}{t.players[t.host_id][:14]} · {len(t.players)}/{C.MAX_PLAYERS}",
            callback_data=f"j:{t.id}",
        )])
    rows.append([Btn(tr(lang, "btn_new"), callback_data="new"), Btn(tr(lang, "btn_join_code"), callback_data="code")])
    rows.append([
        Btn(tr(lang, "btn_refresh"), callback_data=f"lobby:{flt}"),
        Btn(tr(lang, "btn_menu"), callback_data="menu"),
    ])
    return text, Kb(rows)


async def lobby_cb(update, ctx):
    q = update.callback_query
    u = me(q.from_user)
    if q.from_user.id in USER_TABLE:
        await qa(q, tr(u["lang"], "already_seated"), True)
        return
    await qa(q)
    flt = q.data.split(":")[1] if ":" in q.data else ctx.user_data.get("lf", "all")
    if flt not in ("all",) + LANGS:
        flt = "all"
    ctx.user_data["lf"] = flt
    text, kb = lobby_view(q.from_user.id, flt)
    await edit_q(q, text, kb)


# ================================================================ стол

def table_view(t: Table, uid: int):
    lang = lang_of(uid)
    names = "\n".join(f"{'👑 ' if u == t.host_id else '• '}{t.name(u)}" for u in t.players)
    text = tr(
        lang, "table_view", id=t.id, flag=FLAGS[t.lang], lname=LANG_NAMES[t.lang],
        n=len(t.players), mx=C.MAX_PLAYERS, mn=C.MIN_PLAYERS, names=names,
    )
    link = invite_link(t)
    text += "\n\n" + (tr(lang, "private_tag") + "\n" if t.private else "") + tr(lang, "table_invite", code=t.code, link=link)
    onoff = lambda v: tr(lang, "tset_open" if v else "tset_hidden")
    text += "\n\n" + "\n".join([
        tr(lang, "tset_head"),
        tr(lang, "tset_night", v=onoff(t.reveal_night)),
        tr(lang, "tset_vote", v=onoff(t.reveal_vote)),
        tr(lang, "tset_mode", v=tr(lang, "mode_" + t.mode)),
        tr(lang, "tset_sheriff", v=tr(lang, "tset_sh_on" if t.sheriff_shoot else "tset_sh_off")),
        tr(lang, "tset_roles", roles=comp_text(t, lang, make_roles(max(len(t.players), C.MIN_PLAYERS), t.mode,
                                                                 effective_off(t.roles_off)))),
    ])
    rows = []
    if uid == t.host_id:
        text += "\n" + tr(lang, "tset_hint")
        rows.append([Btn(tr(lang, "btn_begin"), callback_data=f"begin:{t.id}")])
        rows.append([Btn(tr(lang, "tset_night", v=onoff(t.reveal_night)), callback_data=f"tset:{t.id}:night")])
        rows.append([Btn(tr(lang, "tset_vote", v=onoff(t.reveal_vote)), callback_data=f"tset:{t.id}:vote")])
        rows.append([Btn(tr(lang, "tset_mode", v=tr(lang, "mode_" + t.mode)), callback_data=f"tset:{t.id}:mode")])
        rows.append([Btn(tr(lang, "tset_sheriff", v=tr(lang, "tset_sh_on" if t.sheriff_shoot else "tset_sh_off")),
                         callback_data=f"tset:{t.id}:sheriff")])
        rows.append([Btn(tr(lang, "rc_btn"), callback_data=f"rco:t:{t.id}")])
    if link:
        share = f"https://t.me/share/url?url={quote(link)}&text={quote(tr(t.lang, 'invite_share', bot=C.BOT_NAME, code=t.code))}"
        rows.append([Btn(tr(lang, "btn_invite"), url=share)])
    rows.append([Btn(tr(lang, "btn_leave"), callback_data=f"leave:{t.id}")])
    return text, Kb(rows)


def comp_text(t: Table, lang: str, roles: list[str]) -> str:
    return " · ".join(tr(lang, "role_" + r) + (f" ×{k}" if k > 1 else "") for r, k in composition(roles))


def invite_link(t: Table) -> str:
    return f"https://t.me/{BOT['username']}?start=t_{t.code}" if BOT["username"] else ""


async def refresh_table(app, t: Table, skip: int = 0):
    for uid, mid in list(t.lobby_msgs.items()):
        if uid == skip:
            continue
        text, kb = table_view(t, uid)
        await safe_edit(app, uid, mid, text, kb, low=True)


async def new_cb(update, ctx):
    q = update.callback_query
    uid = q.from_user.id
    u = me(q.from_user)
    lang = u["lang"]
    if uid in USER_TABLE:
        await qa(q, tr(lang, "already_seated_leave"), True)
        return
    await qa(q)
    if not db.can_create(uid):
        kb = Kb([
            [Btn(tr(lang, "btn_ref"), callback_data="ref"), Btn(tr(lang, "btn_shop"), callback_data="shop:tickets")],
            [Btn(tr(lang, "btn_menu"), callback_data="menu")],
        ])
        await edit_q(q, tr(lang, "no_ticket", days=C.TRIAL_DAYS), kb)
        return
    rows = [[Btn(f"{FLAGS[l]} {LANG_NAMES[l]}", callback_data=f"nl:{l}") for l in LANGS]]
    rows.append([Btn(tr(lang, "btn_menu"), callback_data="menu")])
    await edit_q(q, tr(lang, "choose_table_lang"), Kb(rows))


async def newlang_cb(update, ctx):
    q = update.callback_query
    uid = q.from_user.id
    u = me(q.from_user)
    lang = u["lang"]
    tlang = q.data.split(":")[1]
    if tlang not in LANGS:
        await qa(q)
        return
    if uid in USER_TABLE:
        await qa(q, tr(lang, "already_seated_leave"), True)
        return
    how = db.can_create(uid)
    if not how:
        await qa(q, tr(lang, "no_ticket_short"), True)
        return
    private = None
    if q.data.startswith("np:"):
        private = q.data.split(":")[2] == "1"
    elif how in ("vip", "admin"):
        # VIP и админы выбирают: открытый или приватный стол
        await qa(q)
        await edit_q(q, tr(lang, "choose_privacy"), Kb([
            [Btn(tr(lang, "btn_public"), callback_data=f"np:{tlang}:0")],
            [Btn(tr(lang, "btn_private"), callback_data=f"np:{tlang}:1")],
            [Btn(tr(lang, "btn_menu"), callback_data="menu")],
        ]))
        return
    private = bool(private) and how in ("vip", "admin")
    if how == "ticket":
        u["tickets"] -= 1
        db.mark_dirty()
    t = Table(new_table_id(), uid, q.from_user.full_name, db.deco(u), tlang, how, private)
    prefs = u.get("table_prefs") or {}
    t.reveal_night = prefs.get("night", True)
    t.reveal_vote = prefs.get("vote", True)
    t.mode = prefs.get("mode", "classic") if prefs.get("mode") in MODES else "classic"
    t.sheriff_shoot = bool(prefs.get("sheriff", False))
    t.roles_off = set(prefs.get("off", []))
    TABLES[t.id] = t
    USER_TABLE[uid] = t.id
    t.lobby_msgs[uid] = q.message.message_id
    await qa(q, tr(lang, f"created_{how}"))
    text, kb = table_view(t, uid)
    await edit_q(q, text, kb)


async def join_cb(update, ctx):
    q = update.callback_query
    uid = q.from_user.id
    u = me(q.from_user)
    lang = u["lang"]
    try:
        t = TABLES.get(int(q.data.split(":")[1]))
    except ValueError:
        await qa(q)
        return
    if uid in USER_TABLE:
        await qa(q, tr(lang, "already_seated_leave"), True)
        return
    if not t or t.phase != "lobby" or t.private:
        await qa(q, tr(lang, "table_gone"), True)
        text, kb = lobby_view(uid, ctx.user_data.get("lf", "all"))
        await edit_q(q, text, kb)
        return
    if len(t.players) >= C.MAX_PLAYERS:
        await qa(q, tr(lang, "table_full"), True)
        return
    t.players[uid] = q.from_user.full_name
    t.deco[uid] = db.deco(u)
    USER_TABLE[uid] = t.id
    t.lobby_msgs[uid] = q.message.message_id
    t.touch()
    await qa(q, tr(lang, "seated", flag=FLAGS[t.lang]))
    text, kb = table_view(t, uid)
    await edit_q(q, text, kb)
    await refresh_table(ctx.application, t)


async def leave_cb(update, ctx):
    q = update.callback_query
    uid = q.from_user.id
    lang = me(q.from_user)["lang"]
    try:
        t = TABLES.get(int(q.data.split(":")[1]))
    except ValueError:
        t = None
    if not t or uid not in t.players:
        await qa(q)
        text, kb = main_menu(uid)
        await edit_q(q, text, kb)
        return
    if t.phase != "lobby":
        await qa(q, tr(lang, "cant_leave"), True)
        return
    del t.players[uid]
    t.deco.pop(uid, None)
    t.lobby_msgs.pop(uid, None)
    USER_TABLE.pop(uid, None)
    t.touch()
    await qa(q, tr(lang, "left"))
    text, kb = main_menu(uid)
    await edit_q(q, text, kb)
    if not t.players:
        refund_if_unstarted(t)
        TABLES.pop(t.id, None)
        return
    if t.host_id == uid:
        t.host_id = next(iter(t.players))
    await refresh_table(ctx.application, t)


# ================================================================ старт игры

async def begin_cb(update, ctx):
    q = update.callback_query
    uid = q.from_user.id
    lang = me(q.from_user)["lang"]
    try:
        t = TABLES.get(int(q.data.split(":")[1]))
    except ValueError:
        t = None
    if not t or t.phase != "lobby":
        await qa(q, tr(lang, "already_started"))
        return
    if uid != t.host_id:
        await qa(q, tr(lang, "only_host"), True)
        return
    if len(t.players) < C.MIN_PLAYERS:
        await qa(q, tr(lang, "need_min", mn=C.MIN_PLAYERS), True)
        return
    if running_games() >= C.MAX_ACTIVE_GAMES:
        await qa(q, tr(lang, "server_full"), True)
        return
    t.phase = "starting"
    await qa(q)

    ids = list(t.players)
    random.shuffle(ids)
    n = len(ids)
    t.roles = dict(zip(ids, make_roles(n, t.mode, effective_off(t.roles_off))))
    t.alive = set(ids)
    t.fx = {u: db.fx(db.get(u)) for u in ids}

    app = ctx.application
    await asyncio.gather(*(
        safe_edit(app, u, mid, t.tr("game_started", id=t.id, n=n)
                  + "\n" + t.tr("in_game_roles", roles=comp_text(t, t.lang, list(t.roles.values())))
                  + ("\n" + t.tr("sh_rule_on") if t.sheriff_shoot else "")
                  + ("" if (t.reveal_night and t.reveal_vote) else "\n" + t.tr("tset_roles_hidden")))
        for u, mid in list(t.lobby_msgs.items())
    ))
    mafia_ids = [u for u in ids if t.roles[u] in MAFIA_TEAM]
    mafia_names = ", ".join(t.name(u) for u in mafia_ids)

    async def tell(u: int):
        r = t.roles[u]
        text = t.tr("your_role", role=t.role_name(r), hint=t.tr(f"hint_{r}"))
        if r in MAFIA_TEAM and len(mafia_ids) > 1:
            text += "\n" + t.tr("all_mafia", names=mafia_names)
        if t.has(u, "eye"):
            pool = [x for x in ids if x != u and not (r in MAFIA_TEAM and t.roles[x] in MAFIA_TEAM)]
            if pool:
                x = random.choice(pool)
                text += "\n\n" + t.tr("eye_reveal", name=t.name(x), role=t.role_name(t.roles[x]))
        await safe_send(app, u, text)

    await asyncio.gather(*(tell(u) for u in ids))
    if spectators(t):
        await spect(app, t, t.tr("game_started", id=t.id, n=n) + "\n\n" + roles_overview(t))
    t.task = asyncio.create_task(game_loop(app, t))


# ================================================================ чат внутри бота

async def on_text(update: Update, ctx: ContextTypes.DEFAULT_TYPE):
    msg = update.message
    if not msg or not msg.text:
        return
    uid = update.effective_user.id
    if not C.CHILD_MODE:
        from .franchise import try_token_text
        if await try_token_text(update, ctx):      # токен для «своего бота»
            return
    from .group import on_dm_text
    if await on_dm_text(update, ctx):              # игрок групповой партии
        return
    u = me(update.effective_user)
    t = TABLES.get(USER_TABLE.get(uid))
    if not t:
        from .clans import on_clan_text
        if await on_clan_text(update, ctx):
            return
        ts = ctx.user_data.pop("await_code", None)
        if ts and time.time() - ts < 300:
            await join_by_code_msg(update, ctx, msg.text.strip()[:20])
            return
        if await economy.try_promo_text(update, ctx):
            return
        await msg.reply_text(tr(u["lang"], "press_start"))
        return
    text = html.escape(msg.text[:C.MAX_MSG_LEN])
    name = t.name(uid)
    if take_last_word(t, uid):
        await deliver_last_word(ctx.application, t, uid, text=text)
        return
    targets, prefix, err = chat_route(t, uid)
    if err:
        await msg.reply_text(t.tr(err))
        return
    if targets is None:
        return
    await asyncio.gather(*(safe_send(ctx.application, x, f"{prefix} <b>{name}:</b> {text}") for x in targets))
    if t.phase != "lobby" and spectators(t):
        await spect(ctx.application, t, f"{prefix} <b>{name}:</b> {text}")


def chat_route(t: Table, uid: int):
    """Кому доставить сообщение игрока. Возвращает (получатели | None, значок, ключ_ошибки)."""
    others = [x for x in t.players if x != uid]
    if t.phase == "lobby":
        t.touch()
        return others, "💬", ""
    if t.phase in ("day", "vote"):
        if uid not in t.alive:
            return None, "", "out_silent"
        return others, "💬", ""
    if t.phase == "night":
        if uid in t.alive and t.roles.get(uid) in MAFIA_TEAM:
            return [x for x in t.mafia_alive() if x != uid], "🔪", ""
        return None, "", "night_silent"
    return None, "", ""


# ================================================================ голосовые и «кружочки»
MAX_VOICE_SECONDS = getattr(C, "MAX_VOICE_SECONDS", 60)   # длиннее — не пересылаем
VOICE_COOLDOWN = getattr(C, "VOICE_COOLDOWN", 3)          # секунд между голосовыми одного игрока
_last_voice: dict[int, float] = {}


async def on_voice(update: Update, ctx: ContextTypes.DEFAULT_TYPE):
    """Голосовое (или видеокружок) за столом — пересылается по тем же правилам, что и текст:
    в лобби и днём — всем, ночью — только мафии, выбывшие молчат."""
    msg = update.message
    if not msg:
        return
    media = msg.voice or msg.video_note
    if media is None:
        return
    uid = update.effective_user.id
    from .group import on_dm_voice
    if await on_dm_voice(update, ctx):             # игрок групповой партии
        return
    u = me(update.effective_user)
    t = TABLES.get(USER_TABLE.get(uid))
    if not t:
        await msg.reply_text(tr(u["lang"], "press_start"))
        return
    if (media.duration or 0) > MAX_VOICE_SECONDS:
        await msg.reply_text(tr(u["lang"], "voice_too_long", s=MAX_VOICE_SECONDS))
        return
    if take_last_word(t, uid):
        await deliver_last_word(ctx.application, t, uid, voice=media.file_id if msg.voice else None,
                                video_note=None if msg.voice else media.file_id)
        return
    now = time.time()
    if now - _last_voice.get(uid, 0) < VOICE_COOLDOWN:
        await msg.reply_text(tr(u["lang"], "voice_slow"))
        return
    targets, prefix, err = chat_route(t, uid)
    if err:
        await msg.reply_text(t.tr(err))
        return
    if targets is None:
        return
    _last_voice[uid] = now
    name = t.name(uid)
    app = ctx.application
    is_voice = msg.voice is not None
    head = f"{prefix}🎙 <b>{name}</b>" if is_voice else f"{prefix}📹 <b>{name}:</b>"

    async def deliver(x: int, caption: str):
        if not await LIM.wait():
            return
        try:
            if is_voice:
                await app.bot.send_voice(x, media.file_id, caption=caption, parse_mode=ParseMode.HTML)
            else:
                await app.bot.send_message(x, caption, parse_mode=ParseMode.HTML)
                await LIM.wait()
                await app.bot.send_video_note(x, media.file_id)
        except TelegramError as e:
            # у получателя запрещены голосовые (настройка приватности) — шлём уведомление текстом
            log.debug("voice to %s failed: %s", x, e)
            await safe_send(app, x, f"{head} — {tr(lang_of(x), 'voice_blocked')}", low=True)

    await asyncio.gather(*(deliver(x, head) for x in targets))
    if t.phase != "lobby":
        for x in spectators(t):
            await deliver(x, f"👁 <b>#{t.id}</b> · {head}")


# ================================================================ вход по коду / ссылке-приглашению

def seat_by_code(tg, code: str):
    """Сажает игрока за стол по коду. Возвращает (стол, None) или (None, (ключ_ошибки, параметры))."""
    uid = tg.id
    u = me(tg)
    t = find_by_code(code)
    if not t:
        return None, ("code_bad", {})
    cur = USER_TABLE.get(uid)
    if cur == t.id:
        return t, None
    if cur is not None and cur in TABLES:
        return None, ("code_other_table", {"id": cur})
    if t.phase != "lobby":
        return None, ("code_started", {})
    if len(t.players) >= C.MAX_PLAYERS:
        return None, ("table_full", {})
    t.players[uid] = tg.full_name
    t.deco[uid] = db.deco(u)
    USER_TABLE[uid] = t.id
    t.touch()
    return t, None


async def join_by_code_msg(update: Update, ctx: ContextTypes.DEFAULT_TYPE, code: str):
    """Вход по коду из обычного сообщения (/join, ссылка, введённый код)."""
    tg = update.effective_user
    lang = me(tg)["lang"]
    t, err = seat_by_code(tg, code)
    if not t:
        text, kb = main_menu(tg.id)
        await reply(update, tr(lang, err[0], **err[1]) + "\n\n" + text, kb)
        return
    text, kb = table_view(t, tg.id)
    m = await update.message.reply_text(text, reply_markup=kb, parse_mode=ParseMode.HTML)
    t.lobby_msgs[tg.id] = m.message_id
    await refresh_table(ctx.application, t, skip=tg.id)


async def cmd_join(update: Update, ctx: ContextTypes.DEFAULT_TYPE):
    u = me(update.effective_user)
    if ctx.args:
        await join_by_code_msg(update, ctx, ctx.args[0])
        return
    ctx.user_data["await_code"] = time.time()
    await reply(update, tr(u["lang"], "code_ask"))


async def code_cb(update: Update, ctx: ContextTypes.DEFAULT_TYPE):
    q = update.callback_query
    u = me(q.from_user)
    if q.from_user.id in USER_TABLE:
        await qa(q, tr(u["lang"], "already_seated_leave"), True)
        return
    await qa(q)
    ctx.user_data["await_code"] = time.time()
    await edit_q(q, tr(u["lang"], "code_ask"), back_kb(u["lang"]))


# ================================================================ настройки стола

async def tset_cb(update: Update, ctx: ContextTypes.DEFAULT_TYPE):
    """Ведущий переключает: открывать ли роль убитого ночью / казнённого днём."""
    q = update.callback_query
    uid = q.from_user.id
    u = me(q.from_user)
    lang = u["lang"]
    try:
        _, tid, what = q.data.split(":")
        t = TABLES.get(int(tid))
    except ValueError:
        t, what = None, ""
    if not t or t.phase != "lobby":
        await qa(q, tr(lang, "already_started"), True)
        return
    if uid != t.host_id:
        await qa(q, tr(lang, "tset_only_host"), True)
        return
    if what == "night":
        t.reveal_night = not t.reveal_night
    elif what == "vote":
        t.reveal_vote = not t.reveal_vote
    elif what == "mode":
        t.mode = MODES[(MODES.index(t.mode) + 1) % len(MODES)]
    elif what == "sheriff":
        t.sheriff_shoot = not t.sheriff_shoot
    else:
        await qa(q)
        return
    u["table_prefs"] = {"night": t.reveal_night, "vote": t.reveal_vote, "mode": t.mode, "sheriff": t.sheriff_shoot,
                        "off": sorted(t.roles_off)}   # запоминаем выбор на следующий раз
    db.mark_dirty()
    t.touch()
    await qa(q, "✅")
    t.lobby_msgs[uid] = q.message.message_id
    text, kb = table_view(t, uid)
    await edit_q(q, text, kb)
    await refresh_table(ctx.application, t, skip=uid)


# ================================================================ последнее слово

def take_last_word(t: Table, uid: int) -> bool:
    """True, если у игрока сейчас есть право на последнее слово (и забирает его — только одно сообщение)."""
    deadline = t.last_word.get(uid)
    if deadline is None:
        return False
    t.last_word.pop(uid, None)
    if not t.last_word and t.lw_event:
        t.lw_event.set()
    return time.time() <= deadline + 1


async def deliver_last_word(app, t: Table, uid: int, text: str = "", voice=None, video_note=None):
    head = t.tr("lw_head", name=t.name(uid))
    targets = [x for x in t.players if x != uid]
    watchers = list(spectators(t))

    async def one(x: int, prefix: str = ""):
        cap = prefix + head
        if text:
            await safe_send(app, x, f"{cap}\n«{text}»")
            return
        if not await LIM.wait():
            return
        try:
            if voice:
                await app.bot.send_voice(x, voice, caption=cap, parse_mode=ParseMode.HTML)
            else:
                await app.bot.send_message(x, cap, parse_mode=ParseMode.HTML)
                await LIM.wait()
                await app.bot.send_video_note(x, video_note)
        except TelegramError:
            await safe_send(app, x, f"{cap} — {tr(lang_of(x), 'voice_blocked')}", low=True)

    await asyncio.gather(*(one(x) for x in targets), *(one(x, f"👁 <b>#{t.id}</b> · ") for x in watchers))
    await safe_send(app, uid, t.tr("lw_sent"))
