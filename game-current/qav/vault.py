"""Кристаллы 💠 (только за реальные деньги через @CryptoBot) и коллекционные карты."""
import html
import logging
import time

from telegram import InlineKeyboardButton as Btn, InlineKeyboardMarkup as Kb, Update
from telegram.constants import ParseMode
from telegram.error import TelegramError
from telegram.ext import ContextTypes

from . import cards, config as C, cryptopay, db
from .i18n import tr
from .net import LIM, edit_q, post_news, qa, safe_send

log = logging.getLogger("mafia_qav.vault")


def _u(tg) -> dict:
    return db.ensure(tg.id, tg.full_name)


def card_name(lang: str, cid: str) -> str:
    return tr(lang, "cn_" + cid)


def fx_lines(lang: str, fx: dict) -> list[str]:
    out = []
    if fx.get("armor"):
        out.append(tr(lang, "fx_armor"))
    if fx.get("vote2"):
        out.append(tr(lang, "fx_vote2"))
    if fx.get("eye"):
        out.append(tr(lang, "fx_eye"))
    if fx.get("vip"):
        out.append(tr(lang, "fx_vip"))
    if fx.get("pts"):
        out.append(tr(lang, "fx_pts", v=round(fx["pts"] * 100)))
    if fx.get("coins"):
        out.append(tr(lang, "fx_coins", v=round(fx["coins"] * 100)))
    if fx.get("daily"):
        out.append(tr(lang, "fx_daily", v=fx["daily"]))
    return out


def _sorted_cards():
    order = {r: i for i, r in enumerate(C.RARITY_ORDER)}
    return sorted(C.COLLECTIBLES.items(), key=lambda kv: (order.get(kv[1]["rarity"], 9), -kv[1]["price"]))


# ================================================================ экраны

def vault_main(uid: int):
    u = db.get(uid)
    lang = u["lang"]
    text = tr(lang, "vault_head", bot=C.BOT_NAME, gems=u["gems"], cards=len(u["cards"]))
    rows = [
        [Btn(tr(lang, "btn_topup"), callback_data="gems")],
        [Btn(tr(lang, "btn_cards"), callback_data="cards")],
        [Btn(tr(lang, "btn_mycards"), callback_data="mycards"), Btn(tr(lang, "btn_exchange"), callback_data="gx")],
        [Btn(tr(lang, "btn_menu"), callback_data="menu")],
    ]
    return text, Kb(rows)


def topup_view(uid: int):
    u = db.get(uid)
    lang = u["lang"]
    rows = [[Btn(tr(lang, "pack", gems=g, amount=a), callback_data=f"pay:{pid}")] for pid, (g, a) in C.GEM_PACKS.items()]
    rows.append([Btn(tr(lang, "btn_vault_back"), callback_data="vault")])
    return tr(lang, "topup_head", gems=u["gems"]), Kb(rows)


def cards_view(uid: int):
    u = db.get(uid)
    lang = u["lang"]
    rows = []
    for cid, card in _sorted_cards():
        if card.get("shop") is False:
            continue   # эксклюзивные карты (ивенты) не продаются
        mark = "✅ " if cid in u["cards"] else ""
        rows.append([Btn(
            mark + tr(lang, "card_line", emoji=card["emoji"], name=card_name(lang, cid), price=card["price"],
                      left=db.left_of(cid), supply=card["supply"]),
            callback_data=f"card:{cid}",
        )])
    rows.append([Btn(tr(lang, "btn_vault_back"), callback_data="vault")])
    return tr(lang, "cards_head", gems=u["gems"]), Kb(rows)


def card_caption(uid: int, cid: str) -> str:
    u = db.get(uid)
    lang = u["lang"]
    card = C.COLLECTIBLES[cid]
    own = tr(lang, "card_own", serial=u["cards"][cid]) if cid in u["cards"] else ""
    return tr(
        lang, "card_info", emoji=card["emoji"], name=card_name(lang, cid), rarity=tr(lang, "r_" + card["rarity"]),
        fx="\n".join(fx_lines(lang, card["fx"])), price=card["price"], left=db.left_of(cid),
        supply=card["supply"], own=own,
    )


def card_kb(uid: int, cid: str):
    u = db.get(uid)
    lang = u["lang"]
    rows = []
    if cid not in u["cards"] and db.left_of(cid) > 0:
        rows.append([Btn(tr(lang, "btn_buy_card", price=C.COLLECTIBLES[cid]["price"]), callback_data=f"bc:{cid}")])
    rows.append([Btn(tr(lang, "btn_cards"), callback_data="cards"), Btn(tr(lang, "btn_topup"), callback_data="gems")])
    return Kb(rows)


def mycards_text(uid: int) -> str:
    u = db.get(uid)
    lang = u["lang"]
    lines = [tr(lang, "mycards_head"), ""]
    if not u["cards"]:
        lines.append(tr(lang, "mycards_none"))
        return "\n".join(lines)
    for cid, card in _sorted_cards():
        if cid in u["cards"]:
            lines.append(f"{card['emoji']} {card_name(lang, cid)} — #{u['cards'][cid]:03d}/{card['supply']}")
    lines += ["", tr(lang, "mycards_fx")] + ["• " + x for x in fx_lines(lang, db.fx(u))]
    return "\n".join(lines)


def exchange_view(uid: int):
    u = db.get(uid)
    lang = u["lang"]
    rows = [[Btn(tr(lang, "exchange_line", coins=c, gems=g), callback_data=f"gx:{xid}")] for xid, (c, g) in C.GEM_TO_COINS.items()]
    rows.append([Btn(tr(lang, "btn_vault_back"), callback_data="vault")])
    return tr(lang, "exchange_head", gems=u["gems"]), Kb(rows)


# ================================================================ обработчики

async def _show(update: Update, text: str, kb):
    q = update.callback_query
    if q is None:
        await update.message.reply_text(text, reply_markup=kb, parse_mode=ParseMode.HTML)
        return
    if q.message and q.message.photo:
        # сообщение с картинкой нельзя превратить в текстовое — шлём новое
        await q.message.reply_text(text, reply_markup=kb, parse_mode=ParseMode.HTML)
        return
    await edit_q(q, text, kb)


async def cmd_vault(update: Update, ctx: ContextTypes.DEFAULT_TYPE):
    _u(update.effective_user)
    await _show(update, *vault_main(update.effective_user.id))


async def cmd_gems(update: Update, ctx: ContextTypes.DEFAULT_TYPE):
    _u(update.effective_user)
    await _show(update, *topup_view(update.effective_user.id))


async def cmd_cards(update: Update, ctx: ContextTypes.DEFAULT_TYPE):
    _u(update.effective_user)
    await _show(update, *cards_view(update.effective_user.id))


async def vault_cb(update: Update, ctx: ContextTypes.DEFAULT_TYPE):
    q = update.callback_query
    _u(q.from_user)
    await qa(q)
    screens = {"vault": vault_main, "gems": topup_view, "cards": cards_view, "gx": exchange_view}
    if q.data == "mycards":
        lang = db.get(q.from_user.id)["lang"]
        kb = Kb([[Btn(tr(lang, "btn_cards"), callback_data="cards"), Btn(tr(lang, "btn_vault_back"), callback_data="vault")]])
        await _show(update, mycards_text(q.from_user.id), kb)
        return
    await _show(update, *screens.get(q.data, vault_main)(q.from_user.id))


async def card_cb(update: Update, ctx: ContextTypes.DEFAULT_TYPE):
    q = update.callback_query
    _u(q.from_user)
    uid = q.from_user.id
    cid = q.data.split(":", 1)[1]
    if cid not in C.COLLECTIBLES:
        await qa(q)
        return
    await qa(q)
    u = db.get(uid)
    img = cards.minted_image(cid, u["cards"][cid], u["name"]) if cid in u["cards"] else cards.base_image(cid)
    caption, kb = card_caption(uid, cid), card_kb(uid, cid)
    if img:
        try:
            await LIM.wait()
            with open(img, "rb") as f:
                await q.message.reply_photo(f, caption=caption, reply_markup=kb, parse_mode=ParseMode.HTML)
            return
        except (TelegramError, OSError) as e:
            log.warning("card photo failed: %s", e)
    await q.message.reply_text(caption, reply_markup=kb, parse_mode=ParseMode.HTML)


async def buy_card_cb(update: Update, ctx: ContextTypes.DEFAULT_TYPE):
    q = update.callback_query
    u = _u(q.from_user)
    lang = u["lang"]
    cid = q.data.split(":", 1)[1]
    if C.COLLECTIBLES.get(cid, {}).get("shop") is False:
        await qa(q)
        return
    status, serial = db.buy_card(q.from_user.id, cid)
    if status == "owned":
        await qa(q, tr(lang, "card_owned"), True)
        return
    if status == "sold_out":
        await qa(q, tr(lang, "card_sold_out"), True)
        return
    if status == "no_gems":
        await qa(q, tr(lang, "card_no_gems", need=C.COLLECTIBLES[cid]["price"] - u["gems"]), True)
        return
    if status != "ok":
        await qa(q)
        return
    card = C.COLLECTIBLES[cid]
    await qa(q, tr(lang, "card_bought", name=card_name(lang, cid), serial=serial, supply=card["supply"]), True)
    await db.flush()
    img = cards.minted_image(cid, serial, u["name"])
    caption = card_caption(q.from_user.id, cid)
    try:
        if img:
            with open(img, "rb") as f:
                await q.message.reply_photo(f, caption=caption, parse_mode=ParseMode.HTML, reply_markup=card_kb(q.from_user.id, cid))
        else:
            await q.message.reply_text(caption, parse_mode=ParseMode.HTML, reply_markup=card_kb(q.from_user.id, cid))
    except (TelegramError, OSError) as e:
        log.warning("card send failed: %s", e)
    if card["rarity"] in C.ANNOUNCE_CARDS:
        cl = C.CHANNEL_LANG
        await post_news(ctx.application, tr(
            cl, "ch_card", emoji=card["emoji"], name=html.escape(u["name"][:24]), card=card_name(cl, cid),
            serial=serial, supply=card["supply"], left=db.left_of(cid),
        ), photo=img)


async def exchange_cb(update: Update, ctx: ContextTypes.DEFAULT_TYPE):
    q = update.callback_query
    u = _u(q.from_user)
    lang = u["lang"]
    xid = q.data.split(":", 1)[1] if ":" in q.data else ""
    if xid not in C.GEM_TO_COINS:
        await qa(q)
        await _show(update, *exchange_view(q.from_user.id))
        return
    coins, gems = C.GEM_TO_COINS[xid]
    if u["gems"] < gems:
        await qa(q, tr(lang, "card_no_gems", need=gems - u["gems"]), True)
        return
    u["gems"] -= gems
    db.apply_reward(u, "coins", coins)
    await qa(q, tr(lang, "exchange_ok", coins=coins), True)
    await _show(update, *exchange_view(q.from_user.id))


# ================================================================ оплата

_last_create: dict[int, float] = {}


async def pay_cb(update: Update, ctx: ContextTypes.DEFAULT_TYPE):
    q = update.callback_query
    uid = q.from_user.id
    u = _u(q.from_user)
    lang = u["lang"]
    pid = q.data.split(":", 1)[1]
    if pid not in C.GEM_PACKS:
        await qa(q)
        return
    if not cryptopay.enabled():
        await qa(q, tr(lang, "pay_off"), True)
        return
    if len(db.user_active_invoices(uid)) >= 3 or time.time() - _last_create.get(uid, 0) < 5:
        await qa(q, tr(lang, "pay_too_many"), True)
        return
    _last_create[uid] = time.time()
    await qa(q)
    gems, amount = C.GEM_PACKS[pid]
    try:
        inv = await cryptopay.create_invoice(
            amount, f"{C.BOT_NAME}: {gems} crystals", f"{uid}:{pid}", ctx.application.bot.username,
        )
    except cryptopay.CryptoPayError as e:
        log.warning("createInvoice failed: %s", e)
        _last_create.pop(uid, None)
        text = tr(lang, "pay_err")
        if uid in C.ADMIN_IDS:
            text += f"\n\n🛠 Для админа — ответ Crypto Pay:\n<code>{html.escape(str(e))}</code>\n" + _hint(str(e))
        await q.message.reply_text(text, parse_mode=ParseMode.HTML)
        return
    url = cryptopay.pay_url(inv)
    db.invoice_add(inv["invoice_id"], uid, pid, gems, amount, url)
    await db.flush()
    kb = Kb([
        [Btn(tr(lang, "btn_pay", amount=amount), url=url)],
        [Btn(tr(lang, "btn_check"), callback_data=f"chk:{inv['invoice_id']}")],
    ])
    await q.message.reply_text(tr(lang, "invoice_text", gems=gems, amount=amount), reply_markup=kb, parse_mode=ParseMode.HTML)


def _hint(err: str) -> str:
    e = err.upper()
    if "UNAUTHORIZED" in e or "TOKEN" in e or "401" in e:
        return ("Токен не принят. Возьми токен в @CryptoBot → Crypto Pay → My Apps → твоё приложение → API-token "
                "и положи его в cryptopay_token.txt. Токен из @CryptoTestnetBot работает только с CRYPTO_PAY_TESTNET=1.")
    if "CERTIFICATE" in e or "SSL" in e:
        return "Проблема с сертификатами Python. Выполни: pip install -U certifi httpx"
    if "НЕТ СВЯЗИ" in e:
        return "Компьютер с ботом не достучался до pay.crypt.bot — проверь интернет/VPN/фаервол."
    return "Проверь /cryptocheck."


async def check_cb(update: Update, ctx: ContextTypes.DEFAULT_TYPE):
    q = update.callback_query
    u = _u(q.from_user)
    lang = u["lang"]
    inv_id = q.data.split(":", 1)[1]
    inv = db.INVOICES.get(inv_id)
    if not inv or inv["uid"] != q.from_user.id:
        await qa(q)
        return
    if inv["credited"]:
        await qa(q, tr(lang, "pay_ok", gems=inv["gems"], total=u["gems"]).replace("<b>", "").replace("</b>", ""), True)
        return
    try:
        await check_invoices(ctx.application, [inv_id])
    except cryptopay.CryptoPayError as e:
        log.warning("check failed: %s", e)
    inv = db.INVOICES.get(inv_id)
    if inv["credited"]:
        await qa(q)
    elif inv["status"] == "expired":
        await qa(q, tr(lang, "pay_expired"), True)
    else:
        await qa(q, tr(lang, "pay_wait"), True)


async def check_invoices(app, ids: list[str]):
    for i in range(0, len(ids), 100):
        chunk = ids[i:i + 100]
        for item in await cryptopay.get_invoices(chunk):
            inv_id = str(item.get("invoice_id"))
            status = item.get("status")
            if status == "paid":
                inv = db.invoice_paid(inv_id)
                if inv:
                    is_group = str(inv.get("pack", "")).startswith("grp:")
                    is_bot = str(inv.get("pack", "")) == "bot"
                    if is_group:   # оплата активации группы — активируем до записи базы
                        from .group import activate_from_invoice
                        activate_from_invoice(inv)
                    elif is_bot:   # оплата «своего бота»
                        from .franchise import activate_from_invoice as bot_activate
                        bot_activate(inv)
                    await db.flush()
                    if is_group:
                        from .group import notify_paid
                        await notify_paid(app, inv)
                    elif is_bot:
                        from .franchise import notify_paid as bot_notify
                        await bot_notify(app, inv)
                    else:
                        await _notify_paid(app, inv)
            elif status == "expired" and inv_id in db.INVOICES:
                db.INVOICES[inv_id]["status"] = "expired"
                db.mark_dirty()


async def _notify_paid(app, inv: dict):
    u = db.get(inv["uid"])
    if u:
        await safe_send(app, inv["uid"], tr(u["lang"], "pay_ok", gems=inv["gems"], total=u["gems"]),
                        Kb([[Btn(tr(u["lang"], "btn_cards"), callback_data="cards")]]))
    name = html.escape(u["name"]) if u else str(inv["uid"])
    for admin_id in C.ADMIN_IDS:
        await safe_send(app, admin_id, f"💰 Оплата {inv['amount']} {C.CRYPTO_FIAT} · {name} (<code>{inv['uid']}</code>) · +{inv['gems']} 💠", low=True)


async def payment_watcher(app):
    """Фоновая проверка оплат."""
    import asyncio
    while True:
        await asyncio.sleep(C.CRYPTO_CHECK_SECONDS)
        if not cryptopay.enabled():
            continue
        ids = db.invoices_active()
        if not ids:
            continue
        try:
            await check_invoices(app, ids)
        except cryptopay.CryptoPayError as e:
            log.warning("Проверка оплат: %s", e)
        except Exception:
            log.exception("Ошибка проверки оплат")
