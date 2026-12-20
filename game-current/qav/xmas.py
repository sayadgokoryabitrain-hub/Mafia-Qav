"""🎄 Новогоднее обновление: ежедневные квесты, снежинки ❄️, магазин снежинок и финальный ивент.

• Каждый день игроку выпадают 3 квеста. Прогресс считается сам — по партиям и мини-играм.
• За квест — снежинки ❄️ и монеты; за все три за день — бонус и билет розыгрыша.
• Снежинки тратятся в магазине (билеты, монеты, VIP).
• В конце ивента (EVENT_END) топ-3 по снежинкам получают эксклюзивную карту «🌟 Новогодняя звезда»,
  VIP и монеты; итоги публикуются в канале.
Настройки можно переопределить в config.py теми же именами.
"""
import html
import logging
import random
from datetime import datetime

from telegram import InlineKeyboardButton as Btn, InlineKeyboardMarkup as Kb, Update
from telegram.ext import ContextTypes

from . import config as C, db
from .i18n import tr
from .net import edit_q, post_news_or_queue, qa, safe_send

log = logging.getLogger("mafia_qav.xmas")

EVENT_START = getattr(C, "EVENT_START", "2026-12-01 00:00")
EVENT_END = getattr(C, "EVENT_END", "2026-12-31 22:00")      # время Еревана
QUESTS_PER_DAY = 3
ALL_DONE_SNOW = 20      # бонус за все квесты дня
EVENT_PRIZES = [        # места 1-3: карта, VIP дней, монеты
    {"card": "snowstar", "vip": 30, "coins": 3000},
    {"card": "snowstar", "vip": 21, "coins": 2000},
    {"card": "snowstar", "vip": 14, "coins": 1000},
]
EVENT_PRIZE_REST = 500  # места 4-10

# id: (событие, сколько нужно, снежинок, монет)
QUESTS = {
    "play3": ("games", 3, 15, 30),
    "play5": ("games", 5, 25, 50),
    "win1": ("wins", 1, 15, 30),
    "win3": ("wins", 3, 30, 60),
    "wmafia": ("win_mafia", 1, 25, 40),
    "wtown": ("win_town", 1, 20, 30),
    "kill2": ("kill", 2, 15, 30),
    "save1": ("save", 1, 20, 40),
    "find1": ("find", 1, 20, 40),
    "vote2": ("vote", 2, 15, 30),
    "mg5": ("mg", 5, 10, 20),
    "mgwin": ("mg_win", 3, 15, 20),
    "daily": ("daily", 1, 5, 10),
}

# магазин снежинок: id -> (тип награды, значение, цена ❄️)
SNOW_SHOP = {
    "ticket": ("raffle", 1, 40),
    "coins": ("coins", 500, 60),
    "vip1": ("vip", 1, 100),
    "tickets5": ("raffle", 5, 180),
}

# эксклюзивная карта ивента — в магазине не продаётся
C.COLLECTIBLES.setdefault("snowstar", {
    "emoji": "🌟", "rarity": "legendary", "price": 0, "supply": 3, "shop": False,
    "fx": {"pts": 0.25, "coins": 0.5, "daily": 3},
})


def _dt(s: str) -> datetime:
    return datetime.strptime(s, "%Y-%m-%d %H:%M").replace(tzinfo=C.TZ)


def active() -> bool:
    n = datetime.now(C.TZ)
    return _dt(EVENT_START) <= n < _dt(EVENT_END)


# ---------------------------------------------------------------- квесты

def todays(u: dict, uid: int) -> dict:
    """Квесты игрока на сегодня (создаёт при первом обращении за день)."""
    q = u.get("quests") or {}
    today = db.day_key()
    if q.get("day") != today:
        rng = random.Random(f"{uid}:{today}")
        ids = rng.sample(sorted(QUESTS), QUESTS_PER_DAY)
        q = {"day": today, "list": {i: 0 for i in ids}, "done": [], "bonus": False}
        u["quests"] = q
        db.mark_dirty()
    return q


def progress(uid: int, events: dict) -> list[str]:
    """Засчитывает события (games, wins, kill, mg, ...). Возвращает тексты о выполненных квестах."""
    if not active():
        return []
    u = db.get(uid)
    if not u:
        return []
    q = todays(u, uid)
    lang = u["lang"]
    out = []
    for qid in list(q["list"]):
        if qid in q["done"]:
            continue
        ev, need, snow, coins = QUESTS[qid]
        if events.get(ev):
            q["list"][qid] = min(need, q["list"][qid] + events[ev])
            if q["list"][qid] >= need:
                q["done"].append(qid)
                db.apply_reward(u, "snow", snow)
                db.apply_reward(u, "coins", coins)
                out.append(tr(lang, "q_done", name=tr(lang, "q_" + qid, n=need), snow=snow, coins=coins))
    if len(q["done"]) >= len(q["list"]) and not q["bonus"]:
        q["bonus"] = True
        db.apply_reward(u, "snow", ALL_DONE_SNOW)
        db.raffle_issue(uid, 1)
        out.append(tr(lang, "q_all_done", snow=ALL_DONE_SNOW))
    if out:
        db.mark_dirty()
    return out


async def notify(app, uid: int, lines: list[str]):
    if lines:
        await safe_send(app, uid, "\n".join(lines), Kb([[Btn("🎄", callback_data="xmas")]]), low=True)


async def progress_and_notify(app, uid: int, events: dict):
    await notify(app, uid, progress(uid, events))


# ---------------------------------------------------------------- экраны

def snow_place(uid: int) -> int:
    ranked = sorted(db.USERS.items(), key=lambda kv: -kv[1].get("snow_total", 0))
    for i, (k, _) in enumerate(ranked, 1):
        if k == str(uid):
            return i
    return 0


def xmas_view(uid: int):
    u = db.get(uid)
    lang = u["lang"]
    lines = [tr(lang, "xmas_head", end=EVENT_END[:10])]
    if active():
        q = todays(u, uid)
        lines.append("\n" + tr(lang, "q_today"))
        for qid, prog in q["list"].items():
            ev, need, snow, coins = QUESTS[qid]
            mark = "✅" if qid in q["done"] else "▫️"
            lines.append(f"{mark} {tr(lang, 'q_' + qid, n=need)} — {prog}/{need} · ❄️{snow} 🪙{coins}")
        lines.append(tr(lang, "q_bonus", snow=ALL_DONE_SNOW) + (" ✅" if q["bonus"] else ""))
    else:
        lines.append("\n" + tr(lang, "xmas_over"))
    lines.append("\n" + tr(lang, "xmas_wallet", snow=u.get("snow", 0), total=u.get("snow_total", 0), place=snow_place(uid) or "—"))
    rows = [
        [Btn(tr(lang, "btn_snow_shop"), callback_data="xshop"), Btn(tr(lang, "btn_event_top"), callback_data="xtop")],
        [Btn(tr(lang, "btn_minigames"), callback_data="mg")],
        [Btn(tr(lang, "btn_menu"), callback_data="menu")],
    ]
    return "\n".join(lines), Kb(rows)


def shop_view(uid: int):
    u = db.get(uid)
    lang = u["lang"]
    rows = []
    for sid, (kind, val, price) in SNOW_SHOP.items():
        rows.append([Btn(tr(lang, "xs_" + sid, v=val) + f" — ❄️{price}", callback_data=f"xbuy:{sid}")])
    rows.append([Btn("⬅️ 🎄", callback_data="xmas")])
    return tr(lang, "xshop_head", snow=u.get("snow", 0)), Kb(rows)


def top_view(uid: int):
    u = db.get(uid)
    lang = u["lang"]
    ranked = sorted(((k, v) for k, v in db.USERS.items() if v.get("snow_total", 0) > 0),
                    key=lambda kv: -kv[1]["snow_total"])[:15]
    medals = ["🥇", "🥈", "🥉"]
    lines = [tr(lang, "xtop_head", end=EVENT_END)]
    for i, (k, v) in enumerate(ranked):
        lines.append(f"{medals[i] if i < 3 else str(i + 1) + '.'} {html.escape(db.deco(v) + v.get('name', '?')[:22])} — ❄️ {v['snow_total']}")
    if not ranked:
        lines.append(tr(lang, "top_empty"))
    lines.append("\n" + tr(lang, "xtop_prizes"))
    return "\n".join(lines), Kb([[Btn("⬅️ 🎄", callback_data="xmas")]])


async def cmd_xmas(update: Update, ctx: ContextTypes.DEFAULT_TYPE):
    db.ensure(update.effective_user.id, update.effective_user.full_name)
    text, kb = xmas_view(update.effective_user.id)
    await update.message.reply_text(text, reply_markup=kb, parse_mode="HTML")


async def xmas_cb(update: Update, ctx: ContextTypes.DEFAULT_TYPE):
    q = update.callback_query
    uid = q.from_user.id
    db.ensure(uid, q.from_user.full_name)
    u = db.get(uid)
    lang = u["lang"]
    if q.data.startswith("xbuy:"):
        sid = q.data.split(":", 1)[1]
        item = SNOW_SHOP.get(sid)
        if not item:
            await qa(q)
            return
        kind, val, price = item
        if u.get("snow", 0) < price:
            await qa(q, tr(lang, "xs_no", need=price - u.get("snow", 0)), True)
            return
        u["snow"] -= price
        db.apply_reward(u, kind, val)
        await qa(q, tr(lang, "xs_ok"), True)
        text, kb = shop_view(uid)
    else:
        await qa(q)
        view = {"xmas": xmas_view, "xshop": shop_view, "xtop": top_view}.get(q.data, xmas_view)
        text, kb = view(uid)
    await edit_q(q, text, kb)


# ---------------------------------------------------------------- финал ивента

async def tick(app):
    """Раз в минуту: подвести итоги ивента, когда он закончился."""
    if db.EVENT.get("done") or datetime.now(C.TZ) < _dt(EVENT_END):
        return
    db.EVENT["done"] = True
    db.mark_dirty()
    ranked = sorted(((int(k), v) for k, v in db.USERS.items() if v.get("snow_total", 0) > 0),
                    key=lambda kv: -kv[1]["snow_total"])[:10]
    if not ranked:
        return
    cl = C.CHANNEL_LANG
    medals = ["🥇", "🥈", "🥉"]
    lines = [tr(cl, "xfinal_head", bot=C.BOT_NAME), ""]
    admin = ["🎆 <b>Итоги новогоднего ивента</b>\n"]
    for i, (uid, u) in enumerate(ranked):
        name = html.escape(u.get("name", "?")[:24])
        if i < len(EVENT_PRIZES):
            p = EVENT_PRIZES[i]
            serial = db.mint_card(u, p["card"])
            db.add_vip_days(u, p["vip"])
            db.apply_reward(u, "coins", p["coins"])
            lines.append(f"{medals[i]} <b>{name}</b> — ❄️ {u['snow_total']} · 🌟 + 👑 VIP {p['vip']} + 🪙 {p['coins']}")
            await safe_send(app, uid, tr(u["lang"], "xfinal_won", place=i + 1, vip=p["vip"], coins=p["coins"]))
            admin.append(f"{medals[i]} {name} (<code>{uid}</code>) · карта #{serial or '—'}")
        else:
            db.apply_reward(u, "coins", EVENT_PRIZE_REST)
            lines.append(f"{i + 1}. {name} — ❄️ {u['snow_total']} · 🪙 {EVENT_PRIZE_REST}")
            await safe_send(app, uid, tr(u["lang"], "xfinal_rest", place=i + 1, coins=EVENT_PRIZE_REST), low=True)
    lines += ["", tr(cl, "xfinal_foot")]
    await db.flush()
    await post_news_or_queue(app, "\n".join(lines))
    for a in C.ADMIN_IDS:
        await safe_send(app, a, "\n".join(admin))
