"""⚔️ Кланы и еженедельные клановые турниры.

• Создать клан — CLAN_CREATE_COST монет; название + эмблема. До CLAN_MAX участников.
• Вступить — по коду (/clan КОД), по ссылке t.me/бот?start=c_КОД или кнопкой.
• Очки клана за неделю = сумма очков рейтинга его участников за неделю.
• В понедельник в 00:00 турнир закрывается: клан-победитель получает 🏆 трофей,
  его участники — монеты и билет розыгрыша, результат — в канале.
"""
import html
import secrets
import time

from telegram import InlineKeyboardButton as Btn, InlineKeyboardMarkup as Kb, Update
from telegram.constants import ParseMode
from telegram.ext import ContextTypes
from urllib.parse import quote

from . import config as C, db
from .i18n import tr
from .net import edit_q, post_news_or_queue, qa, safe_send

CLAN_CREATE_COST = getattr(C, "CLAN_CREATE_COST", 5000)
CLAN_MAX = getattr(C, "CLAN_MAX", 20)
CLAN_WIN_COINS = getattr(C, "CLAN_WIN_COINS", [300, 150, 75])   # каждому участнику клана за 1/2/3 место
EMBLEMS = ["⚔️", "🛡", "🐺", "🦅", "🐉", "🔥", "💀", "👑", "🌹", "🎭", "🦁", "❄️", "🐍", "🦂", "⚡", "🍷"]
_ABC = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
BOT = {"username": ""}


# ---------------------------------------------------------------- данные

def clan_of(uid: int) -> dict | None:
    u = db.get(uid)
    cid = (u or {}).get("clan") or ""
    c = db.CLANS.get(cid)
    if u and cid and not c:
        u["clan"] = ""
    return c


def week_score(c: dict) -> int:
    pts = db.PERIODS["week"]["pts"]
    return sum(pts.get(str(m), 0) for m in c["members"])


def total_score(c: dict) -> int:
    return sum(db.USERS.get(str(m), {}).get("points", 0) for m in c["members"])


def find_code(code: str) -> tuple[str, dict] | tuple[None, None]:
    code = (code or "").strip().upper()
    if code.startswith("C_"):
        code = code[2:]
    for cid, c in db.CLANS.items():
        if c["code"] == code:
            return cid, c
    return None, None


def name_taken(name: str) -> bool:
    n = name.strip().lower()
    return any(c["name"].lower() == n for c in db.CLANS.values())


def create(uid: int, name: str, emblem: str) -> tuple[str, str | None]:
    u = db.get(uid)
    if clan_of(uid):
        return "", "clan_already"
    if u["coins"] < CLAN_CREATE_COST:
        return "", "clan_no_coins"
    if name_taken(name):
        return "", "clan_name_taken"
    u["coins"] -= CLAN_CREATE_COST
    cid = f"c{int(time.time())}{secrets.randbelow(1000)}"
    while True:
        code = "".join(secrets.choice(_ABC) for _ in range(6))
        if not find_code(code)[0]:
            break
    db.CLANS[cid] = {"name": name, "emblem": emblem, "owner": uid, "members": [uid], "code": code,
                     "trophies": 0, "created": time.time()}
    u["clan"] = cid
    db.mark_dirty()
    return cid, None


def join(uid: int, cid: str) -> str | None:
    c = db.CLANS.get(cid)
    if not c:
        return "clan_bad_code"
    if clan_of(uid):
        return "clan_already"
    if len(c["members"]) >= CLAN_MAX:
        return "clan_full"
    c["members"].append(uid)
    db.get(uid)["clan"] = cid
    db.mark_dirty()
    return None


def leave(uid: int) -> None:
    c = clan_of(uid)
    if not c:
        return
    cid = db.get(uid)["clan"]
    c["members"] = [m for m in c["members"] if m != uid]
    db.get(uid)["clan"] = ""
    if not c["members"]:
        db.CLANS.pop(cid, None)
    elif c["owner"] == uid:
        c["owner"] = max(c["members"], key=lambda m: db.USERS.get(str(m), {}).get("points", 0))
    db.mark_dirty()


def invite_link(c: dict) -> str:
    return f"https://t.me/{BOT['username']}?start=c_{c['code']}" if BOT["username"] else ""


# ---------------------------------------------------------------- экраны

def clan_view(uid: int):
    u = db.get(uid)
    lang = u["lang"]
    c = clan_of(uid)
    if not c:
        text = tr(lang, "clan_none", cost=CLAN_CREATE_COST, mx=CLAN_MAX)
        rows = [[Btn(tr(lang, "btn_clan_create", cost=CLAN_CREATE_COST), callback_data="clc")],
                [Btn(tr(lang, "btn_clan_join"), callback_data="clj")],
                [Btn(tr(lang, "btn_clan_top"), callback_data="clt")],
                [Btn(tr(lang, "btn_menu"), callback_data="menu")]]
        return text, Kb(rows)
    wk = db.PERIODS["week"]["pts"]
    members = sorted(c["members"], key=lambda m: -wk.get(str(m), 0))
    lines = [tr(lang, "clan_head", emblem=c["emblem"], name=html.escape(c["name"]), n=len(c["members"]), mx=CLAN_MAX,
                week=week_score(c), total=total_score(c), trophies=c["trophies"], place=clan_place(c) or "—")]
    for m in members:
        mu = db.USERS.get(str(m), {})
        crown = "👑 " if m == c["owner"] else "• "
        lines.append(f"{crown}{html.escape(mu.get('name', '?')[:22])} — ⭐ {wk.get(str(m), 0)}")
    link = invite_link(c)
    lines.append("\n" + tr(lang, "clan_invite", code=c["code"], link=link))
    rows = []
    if link:
        share = f"https://t.me/share/url?url={quote(link)}&text={quote(tr(lang, 'clan_share', name=c['name']))}"
        rows.append([Btn(tr(lang, "btn_invite"), url=share)])
    rows.append([Btn(tr(lang, "btn_clan_top"), callback_data="clt")])
    if c["owner"] == uid and len(c["members"]) > 1:
        rows.append([Btn(tr(lang, "btn_clan_kick"), callback_data="clk")])
    rows.append([Btn(tr(lang, "btn_clan_leave"), callback_data="cll")])
    rows.append([Btn(tr(lang, "btn_menu"), callback_data="menu")])
    return "\n".join(lines), Kb(rows)


def clan_place(c: dict) -> int:
    ranked = sorted(db.CLANS.values(), key=lambda x: -week_score(x))
    for i, x in enumerate(ranked, 1):
        if x is c:
            return i
    return 0


def top_view(uid: int):
    lang = db.get(uid)["lang"]
    ranked = sorted(db.CLANS.values(), key=lambda x: (-week_score(x), -total_score(x)))[:15]
    medals = ["🥇", "🥈", "🥉"]
    lines = [tr(lang, "clan_top_head")]
    for i, c in enumerate(ranked):
        lines.append(f"{medals[i] if i < 3 else str(i + 1) + '.'} {c['emblem']} <b>{html.escape(c['name'])}</b> — "
                     f"⭐ {week_score(c)} · 👥 {len(c['members'])} · 🏆 {c['trophies']}")
    if not ranked:
        lines.append(tr(lang, "top_empty"))
    pr = " / ".join(str(x) for x in CLAN_WIN_COINS)
    lines.append("\n" + tr(lang, "clan_tourney_info", coins=pr, left=_left(lang)))
    return "\n".join(lines), Kb([[Btn("⬅️ ⚔️", callback_data="clan")]])


def _left(lang: str) -> str:
    s = db.reset_in("week")
    d, h, m = s // 86400, s % 86400 // 3600, s % 3600 // 60
    return (tr(lang, "time_d", d=d) + " " if d else "") + tr(lang, "time_hm", h=h, m=m)


# ---------------------------------------------------------------- обработчики

async def cmd_clan(update: Update, ctx: ContextTypes.DEFAULT_TYPE):
    uid = update.effective_user.id
    db.ensure(uid, update.effective_user.full_name)
    if ctx.args:
        await join_by_code(update, ctx, ctx.args[0])
        return
    text, kb = clan_view(uid)
    await update.message.reply_text(text, reply_markup=kb, parse_mode=ParseMode.HTML)


async def join_by_code(update: Update, ctx: ContextTypes.DEFAULT_TYPE, code: str):
    uid = update.effective_user.id
    lang = db.get(uid)["lang"]
    cid, c = find_code(code)
    err = join(uid, cid) if cid else "clan_bad_code"
    if err:
        await update.message.reply_text(tr(lang, err, mx=CLAN_MAX))
        return
    text, kb = clan_view(uid)
    await update.message.reply_text(tr(lang, "clan_joined", name=html.escape(c["name"])) + "\n\n" + text,
                                    reply_markup=kb, parse_mode=ParseMode.HTML)
    for m in c["members"]:
        if m != uid:
            mu = db.get(m)
            await safe_send(ctx.application, m, tr(mu["lang"], "clan_new_member", name=html.escape(db.get(uid)["name"])), low=True)


async def clan_cb(update: Update, ctx: ContextTypes.DEFAULT_TYPE):
    q = update.callback_query
    uid = q.from_user.id
    db.ensure(uid, q.from_user.full_name)
    u = db.get(uid)
    lang = u["lang"]
    d = q.data
    if d == "clc":
        if clan_of(uid):
            await qa(q, tr(lang, "clan_already"), True)
            return
        if u["coins"] < CLAN_CREATE_COST:
            await qa(q, tr(lang, "clan_no_coins", cost=CLAN_CREATE_COST), True)
            return
        await qa(q)
        ctx.user_data["await_clan_name"] = time.time()
        await edit_q(q, tr(lang, "clan_ask_name"), Kb([[Btn("⬅️", callback_data="clan")]]))
        return
    if d.startswith("cle:"):
        name = ctx.user_data.get("clan_name")
        if not name:
            await qa(q)
            return
        try:
            emblem = EMBLEMS[int(d.split(":")[1])]
        except (ValueError, IndexError):
            await qa(q)
            return
        cid, err = create(uid, name, emblem)
        if err:
            await qa(q, tr(lang, err, cost=CLAN_CREATE_COST), True)
            return
        ctx.user_data.pop("clan_name", None)
        await qa(q, "🎉")
        text, kb = clan_view(uid)
        await edit_q(q, tr(lang, "clan_created", emblem=emblem, name=html.escape(name)) + "\n\n" + text, kb)
        return
    if d == "clj":
        await qa(q)
        ctx.user_data["await_clan_code"] = time.time()
        await edit_q(q, tr(lang, "clan_ask_code"), Kb([[Btn("⬅️", callback_data="clan")]]))
        return
    if d == "cll":
        await qa(q)
        await edit_q(q, tr(lang, "clan_leave_confirm"), Kb([
            [Btn(tr(lang, "btn_clan_leave_yes"), callback_data="cly")],
            [Btn("⬅️", callback_data="clan")]]))
        return
    if d == "cly":
        leave(uid)
        await qa(q, "👋")
    elif d == "clk":
        c = clan_of(uid)
        if not c or c["owner"] != uid:
            await qa(q)
            return
        await qa(q)
        rows = [[Btn(f"❌ {db.USERS.get(str(m), {}).get('name', '?')[:24]}", callback_data=f"clx:{m}")]
                for m in c["members"] if m != uid]
        rows.append([Btn("⬅️", callback_data="clan")])
        await edit_q(q, tr(lang, "clan_kick_choose"), Kb(rows))
        return
    elif d.startswith("clx:"):
        c = clan_of(uid)
        try:
            m = int(d.split(":")[1])
        except ValueError:
            m = 0
        if c and c["owner"] == uid and m in c["members"] and m != uid:
            leave(m)
            mu = db.get(m)
            if mu:
                await safe_send(ctx.application, m, tr(mu["lang"], "clan_kicked", name=html.escape(c["name"])), low=True)
            await qa(q, "✅")
        else:
            await qa(q)
    elif d == "clt":
        await qa(q)
        await edit_q(q, *top_view(uid))
        return
    else:
        await qa(q)
    await edit_q(q, *clan_view(uid))


async def on_clan_text(update: Update, ctx: ContextTypes.DEFAULT_TYPE) -> bool:
    """Ввод названия клана или кода. True — сообщение обработано."""
    msg = update.message
    uid = update.effective_user.id
    lang = db.get(uid)["lang"]
    ts = ctx.user_data.pop("await_clan_name", None)
    if ts and time.time() - ts < 300:
        name = " ".join(msg.text.split())[:20]
        if len(name) < 3:
            ctx.user_data["await_clan_name"] = time.time()
            await msg.reply_text(tr(lang, "clan_name_short"))
            return True
        if name_taken(name):
            ctx.user_data["await_clan_name"] = time.time()
            await msg.reply_text(tr(lang, "clan_name_taken"))
            return True
        ctx.user_data["clan_name"] = name
        rows = [[Btn(e, callback_data=f"cle:{i}") for i, e in enumerate(EMBLEMS[k:k + 4], start=k)]
                for k in range(0, len(EMBLEMS), 4)]
        await msg.reply_text(tr(lang, "clan_ask_emblem", name=html.escape(name), cost=CLAN_CREATE_COST),
                             reply_markup=Kb(rows), parse_mode=ParseMode.HTML)
        return True
    ts = ctx.user_data.pop("await_clan_code", None)
    if ts and time.time() - ts < 300:
        await join_by_code(update, ctx, msg.text.strip()[:20])
        return True
    return False


# ---------------------------------------------------------------- турнир

async def announce_tournament(app, ev: dict):
    """Итоги клановой недели (вызывается из tops при закрытии недели)."""
    scores = {cid: s for cid, s in (ev.get("clans") or {}).items() if cid in db.CLANS and s > 0}
    if not scores:
        return
    ranked = sorted(scores.items(), key=lambda kv: -kv[1])
    cl = C.CHANNEL_LANG
    medals = ["🥇", "🥈", "🥉"]
    lines = [tr(cl, "clan_t_head", week=ev["key"]), ""]
    for i, (cid, sc) in enumerate(ranked[:10]):
        c = db.CLANS[cid]
        prize = ""
        if i < len(CLAN_WIN_COINS):
            for m in c["members"]:
                mu = db.get(m)
                if mu:
                    db.apply_reward(mu, "coins", CLAN_WIN_COINS[i])
                    if i == 0:
                        db.raffle_issue(m, 1)
                    await safe_send(app, m, tr(mu["lang"], "clan_t_won", place=i + 1, coins=CLAN_WIN_COINS[i],
                                               extra=(" + 🎟" if i == 0 else "")), low=True)
            prize = " · " + tr(cl, "clan_t_per", coins=CLAN_WIN_COINS[i])
            if i == 0:
                c["trophies"] += 1
        lines.append(f"{medals[i] if i < 3 else str(i + 1) + '.'} {c['emblem']} <b>{html.escape(c['name'])}</b> — ⭐ {sc}{prize}")
    lines += ["", tr(cl, "clan_t_foot")]
    db.mark_dirty()
    await post_news_or_queue(app, "\n".join(lines))
