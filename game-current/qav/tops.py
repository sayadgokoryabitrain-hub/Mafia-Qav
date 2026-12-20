"""Посты с топами в официальный канал: день, неделя, месяц и «зал славы» за всё время."""
import html
import logging

from . import config as C, db
from .i18n import tr
from .lobby import top_text
from .net import post_news_or_queue, safe_send

log = logging.getLogger("mafia_qav.tops")
MEDALS = ["🥇", "🥈", "🥉"]


def period_post(ev: dict, lang: str) -> str:
    kind = ev["kind"]
    prize = {w["uid"]: w for w in ev["winners"]}
    lines = [f"{tr(lang, f'top_{kind}')} · {ev['key']}", ""]
    for i, row in enumerate(ev.get("board") or []):
        u = db.USERS.get(str(row["uid"]), {})
        mark = MEDALS[i] if i < 3 else f"{i + 1}."
        name = html.escape(db.deco(u) + (u.get("name") or row["name"])[:24])
        extra = ""
        w = prize.get(row["uid"])
        if w:
            extra = f" (+{w['coins']} 🪙" + (f", 👑 VIP {w['vip']}" if w["vip"] else "") + ")"
        lines.append(f"{mark} {name} — <b>{row['pts']}</b> ⭐{extra}")
    lines += ["", tr(lang, "ch_players", n=ev.get("players", len(ev.get("board") or []))), tr(lang, "ch_prizes")]
    return "\n".join(lines)


def alltime_post(lang: str) -> str:
    body = top_text("all", None, lang, limit=C.CHANNEL_TOP_SIZE)
    # заменяем заголовок «Рейтинг» на «Зал славы»
    first, _, rest = body.partition("\n")
    return tr(lang, "ch_alltime") + "\n" + rest


# Подарки Telegram топ-3 месяца (отправляет админ — бот присылает список)
MONTH_GIFTS = getattr(C, "MONTH_GIFTS", [
    {"emoji": "🏆", "name": {"ru": "Кубок", "en": "Trophy", "hy": "Գավաթ"}},
    {"emoji": "💐", "name": {"ru": "Букет", "en": "Bouquet", "hy": "Ծաղկեփունջ"}},
    {"emoji": "🌹", "name": {"ru": "Роза", "en": "Rose", "hy": "Վարդ"}},
])


def month_gifts_text(ev: dict, lang: str) -> str:
    lines = [tr(lang, "month_gifts_head")]
    for i, row in enumerate((ev.get("board") or [])[:len(MONTH_GIFTS)]):
        g = MONTH_GIFTS[i]
        lines.append(f"{MEDALS[i]} {g['emoji']} {g['name'].get(lang, g['name']['ru'])} — {html.escape(row['name'][:24])}")
    return "\n".join(lines)


async def month_gifts_admin(app, ev: dict):
    lines = [f"🎁 <b>Подарки за топ месяца {ev['key']}</b> — отправь в Telegram:\n"]
    for i, row in enumerate((ev.get("board") or [])[:len(MONTH_GIFTS)]):
        g = MONTH_GIFTS[i]
        u = db.get(row["uid"])
        lines.append(f'{MEDALS[i]} {g["emoji"]} {g["name"]["ru"]} → <a href="tg://user?id={row["uid"]}">{html.escape(row["name"][:24])}</a> (<code>{row["uid"]}</code>)')
        if u:
            await safe_send(app, row["uid"], tr(u["lang"], "month_gift_won", place=i + 1,
                                                gift=f"{g['emoji']} {g['name'].get(u['lang'], g['name']['ru'])}"))
    for a in C.ADMIN_IDS:
        await safe_send(app, a, "\n".join(lines))


async def announce_period(app, ev: dict):
    """Итоги прошедшего дня/недели/месяца: личные сообщения призёрам + пост в канал."""
    kind = ev["kind"]
    for w in ev["winners"]:
        u = db.get(w["uid"])
        if not u:
            continue
        lang = u["lang"]
        vip = tr(lang, "period_vip", d=w["vip"]) if w["vip"] else ""
        await safe_send(
            app, w["uid"],
            tr(lang, "period_won", place=w["place"], kind=tr(lang, f"tab_{kind}"), pts=w["pts"], coins=w["coins"], vip=vip),
            low=True,
        )
    if kind == "week":
        from .clans import announce_tournament
        await announce_tournament(app, ev)
    if not ev.get("board"):
        return
    text = period_post(ev, C.CHANNEL_LANG)
    if kind == "month":
        text += "\n\n" + month_gifts_text(ev, C.CHANNEL_LANG)
        await month_gifts_admin(app, ev)
    await post_news_or_queue(app, text)
    if C.ALLTIME_POST == kind and db.SETTINGS.get("alltime_posted") != ev["key"]:
        db.SETTINGS["alltime_posted"] = ev["key"]
        db.mark_dirty()
        if db.USERS:
            await post_news_or_queue(app, alltime_post(C.CHANNEL_LANG))


async def announce_all(app, events: list[dict]):
    # порядок: день → неделя → месяц
    order = {k: i for i, k in enumerate(db.PERIOD_KINDS)}
    for ev in sorted(events, key=lambda e: order.get(e["kind"], 9)):
        try:
            await announce_period(app, ev)
        except Exception:
            log.exception("Не удалось объявить итоги %s", ev.get("kind"))
