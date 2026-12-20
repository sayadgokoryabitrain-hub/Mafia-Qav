"""Магазин, бонус дня, рефералы, промокоды."""
import html
import time
from urllib.parse import quote

from telegram import InlineKeyboardButton as Btn, InlineKeyboardMarkup as Kb, Update
from telegram.constants import ParseMode
from telegram.ext import ContextTypes

from . import config as C, db
from .game import reward_text
from .i18n import tr
from .net import edit_q, qa


def _u(tg) -> dict:
    return db.ensure(tg.id, tg.full_name)


async def _reply(update: Update, text: str, kb=None):
    await update.message.reply_text(text, reply_markup=kb, parse_mode=ParseMode.HTML, disable_web_page_preview=True)


def _menu_row(lang: str):
    return [Btn(tr(lang, "btn_menu"), callback_data="menu")]


# ================================================================ магазин

def item_name(lang: str, item_id: str) -> str:
    kind, value, _ = C.ITEMS[item_id]
    if kind == "title":
        return f"{C.TITLES[value][0]} {tr(lang, 'tn_' + value)}"
    return tr(lang, f"item_{item_id}")


def shop_main(uid: int):
    u = db.get(uid)
    lang = u["lang"]
    text = tr(lang, "shop_head", coins=u["coins"], tickets=u["tickets"])
    rows = [
        [Btn(tr(lang, "cat_vip"), callback_data="shop:vip"), Btn(tr(lang, "cat_tickets"), callback_data="shop:tickets")],
        [Btn(tr(lang, "cat_boost"), callback_data="shop:boost"), Btn(tr(lang, "cat_titles"), callback_data="shop:titles")],
        [Btn(tr(lang, "btn_ref"), callback_data="ref"), Btn(tr(lang, "btn_promo"), callback_data="promo")],
        _menu_row(lang),
    ]
    return text, Kb(rows)


def shop_cat(uid: int, cat: str):
    u = db.get(uid)
    lang = u["lang"]
    text = tr(lang, f"shopdesc_{cat}", coins=u["coins"], tickets=u["tickets"], bonus=int(C.VIP_COIN_BONUS * 100))
    rows = []
    for item_id in C.SHOP_CATS[cat]:
        kind, value, price = C.ITEMS[item_id]
        if kind == "title" and value in u["titles"]:
            if u["title"] == value:
                rows.append([Btn(f"✅ {item_name(lang, item_id)}", callback_data="eq:none")])
            else:
                rows.append([Btn(f"{item_name(lang, item_id)} · {tr(lang, 'equip')}", callback_data=f"eq:{item_id}")])
        else:
            rows.append([Btn(f"{item_name(lang, item_id)} — {price} 🪙", callback_data=f"buy:{item_id}")])
    rows.append([Btn(tr(lang, "btn_shop_back"), callback_data="shop")])
    return text, Kb(rows)


async def cmd_shop(update: Update, ctx: ContextTypes.DEFAULT_TYPE):
    _u(update.effective_user)
    text, kb = shop_main(update.effective_user.id)
    await _reply(update, text, kb)


async def shop_cb(update: Update, ctx: ContextTypes.DEFAULT_TYPE):
    q = update.callback_query
    _u(q.from_user)
    await qa(q)
    cat = q.data.split(":")[1] if ":" in q.data else ""
    text, kb = shop_cat(q.from_user.id, cat) if cat in C.SHOP_CATS else shop_main(q.from_user.id)
    await edit_q(q, text, kb)


def _cat_of(item_id: str) -> str:
    return next(c for c, items in C.SHOP_CATS.items() if item_id in items)


async def buy_cb(update: Update, ctx: ContextTypes.DEFAULT_TYPE):
    q = update.callback_query
    u = _u(q.from_user)
    lang = u["lang"]
    item_id = q.data.split(":")[1]
    if item_id not in C.ITEMS:
        await qa(q)
        return
    kind, value, price = C.ITEMS[item_id]
    cat = _cat_of(item_id)
    if kind == "title" and value in u["titles"]:
        await qa(q, tr(lang, "already_owned"), True)
        return
    if u["coins"] < price:
        await qa(q, tr(lang, "not_enough", need=price - u["coins"]), True)
        return
    # всё синхронно до первого await — двойной тап не спишет дважды
    u["coins"] -= price
    db.apply_reward(u, kind, value)
    if kind == "title":
        u["title"] = value
    db.mark_dirty()
    await qa(q, tr(lang, "bought", item=item_name(lang, item_id)), True)
    text, kb = shop_cat(q.from_user.id, cat)
    await edit_q(q, text, kb)


async def equip_cb(update: Update, ctx: ContextTypes.DEFAULT_TYPE):
    q = update.callback_query
    u = _u(q.from_user)
    lang = u["lang"]
    item_id = q.data.split(":")[1]
    if item_id == "none":
        u["title"] = ""
    elif item_id in C.ITEMS and C.ITEMS[item_id][0] == "title" and C.ITEMS[item_id][1] in u["titles"]:
        u["title"] = C.ITEMS[item_id][1]
    else:
        await qa(q)
        return
    db.mark_dirty()
    await qa(q, tr(lang, "equipped"))
    text, kb = shop_cat(q.from_user.id, "titles")
    await edit_q(q, text, kb)


# ================================================================ бонус дня

def _daily_text(lang: str, res: dict | None, u: dict) -> str:
    if res is None:
        return tr(lang, "daily_done", streak=u["streak"])
    text = tr(lang, "daily_ok", coins=res["coins"], streak=res["streak"])
    if res["ticket"]:
        text += "\n" + tr(lang, "daily_ticket")
    if res.get("gems"):
        text += "\n" + tr(lang, "daily_gems", gems=res["gems"])
    return text


async def cmd_daily(update: Update, ctx: ContextTypes.DEFAULT_TYPE):
    u = _u(update.effective_user)
    res = db.claim_daily(update.effective_user.id)
    await _reply(update, _daily_text(u["lang"], res, u))
    if res and res.get("coins"):
        from .xmas import progress_and_notify
        await progress_and_notify(ctx.application, update.effective_user.id, {"daily": 1})


async def daily_cb(update: Update, ctx: ContextTypes.DEFAULT_TYPE):
    q = update.callback_query
    u = _u(q.from_user)
    res = db.claim_daily(q.from_user.id)
    await qa(q, _daily_text(u["lang"], res, u), True)
    if res and res.get("coins"):
        from .xmas import progress_and_notify
        await progress_and_notify(ctx.application, q.from_user.id, {"daily": 1})


# ================================================================ рефералы

def ref_link(bot_username: str, uid: int) -> str:
    return f"https://t.me/{bot_username}?start=ref_{uid}"


def ref_screen(uid: int, bot_username: str):
    u = db.get(uid)
    lang = u["lang"]
    link = ref_link(bot_username, uid)
    ms = "\n".join(
        f"• {n} → {reward_text(lang, *r)}" for n, r in sorted(C.REF_MILESTONES.items())
    )
    text = tr(
        lang, "ref_text", link=link, tickets=C.REF_TICKETS, coins=C.REF_COINS,
        welcome=C.REF_WELCOME_COINS, days=C.TRIAL_DAYS, done=u["refs"],
        pending=max(0, u["refs_in"] - u["refs"]), have=u["tickets"], milestones=ms,
    )
    share = f"https://t.me/share/url?url={quote(link)}&text={quote(tr(lang, 'ref_share', bot=C.BOT_NAME))}"
    kb = Kb([[Btn(tr(lang, "btn_share"), url=share)], _menu_row(lang)])
    return text, kb


async def cmd_ref(update: Update, ctx: ContextTypes.DEFAULT_TYPE):
    _u(update.effective_user)
    text, kb = ref_screen(update.effective_user.id, ctx.application.bot.username)
    await _reply(update, text, kb)


async def ref_cb(update: Update, ctx: ContextTypes.DEFAULT_TYPE):
    q = update.callback_query
    _u(q.from_user)
    await qa(q)
    text, kb = ref_screen(q.from_user.id, ctx.application.bot.username)
    await edit_q(q, text, kb)


# ================================================================ промокоды
_fails: dict[int, list[float]] = {}


def _rate_limited(uid: int) -> bool:
    now = time.time()
    lst = [x for x in _fails.get(uid, []) if now - x < 600]
    _fails[uid] = lst
    return len(lst) >= 5


async def redeem(update: Update, ctx: ContextTypes.DEFAULT_TYPE, code: str):
    tg = update.effective_user
    u = _u(tg)
    lang = u["lang"]
    if _rate_limited(tg.id):
        await _reply(update, tr(lang, "promo_ratelimit"))
        return
    status, p = db.promo_redeem(tg.id, code)
    if status != "ok":
        _fails.setdefault(tg.id, []).append(time.time())
        await _reply(update, tr(lang, f"promo_{status}"))
        return
    await _reply(update, tr(lang, "promo_ok", reward=reward_text(lang, p["kind"], p["value"])))


async def cmd_promo(update: Update, ctx: ContextTypes.DEFAULT_TYPE):
    u = _u(update.effective_user)
    if ctx.args:
        await redeem(update, ctx, ctx.args[0])
        return
    ctx.user_data["await_promo"] = time.time()
    await _reply(update, tr(u["lang"], "promo_ask"))


async def promo_cb(update: Update, ctx: ContextTypes.DEFAULT_TYPE):
    q = update.callback_query
    u = _u(q.from_user)
    await qa(q)
    ctx.user_data["await_promo"] = time.time()
    await edit_q(q, tr(u["lang"], "promo_ask"), Kb([_menu_row(u["lang"])]))


async def try_promo_text(update: Update, ctx: ContextTypes.DEFAULT_TYPE) -> bool:
    """Если игрок нажимал «Промокод», то следующий текст — это код."""
    ts = ctx.user_data.pop("await_promo", None)
    if not ts or time.time() - ts > 300:
        return False
    await redeem(update, ctx, update.message.text.strip()[:40])
    return True
