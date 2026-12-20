"""Отправка сообщений в Telegram с общим лимитером и защитой от лишних запросов.

Telegram позволяет боту ≈30 запросов в секунду. Когда идёт много игр, мы не должны
упираться в этот лимит, иначе ответы начнут «залипать». Поэтому:
  * все отправки/правки идут через общий лимитер (очередь по слотам);
  * обновления таймера — «низкого приоритета»: если очередь длинная, они пропускаются,
    а важные сообщения (роли, итоги ночи, результаты) всегда доставляются;
  * одинаковый текст повторно не отправляется.
"""
import asyncio
import logging
import re
from collections import OrderedDict

from telegram import InlineKeyboardButton, InlineKeyboardMarkup
from telegram.constants import ParseMode
from telegram.error import BadRequest, Forbidden, RetryAfter, TelegramError

from . import config as C
from .i18n import tr

log = logging.getLogger("mafia_qav.net")


class Limiter:
    def __init__(self, rate: float):
        self.interval = 1.0 / rate
        self.next = 0.0

    async def wait(self, low: bool = False) -> bool:
        loop = asyncio.get_running_loop()
        now = loop.time()
        if low and self.next - now > C.LOW_PRIORITY_MAX_WAIT:
            return False
        slot = max(now, self.next)
        self.next = slot + self.interval
        if slot > now:
            await asyncio.sleep(slot - now)
        return True

    def penalty(self, seconds: float):
        loop = asyncio.get_running_loop()
        self.next = max(self.next, loop.time() + seconds)


LIM = Limiter(C.API_RATE)

_LAST: "OrderedDict[tuple, tuple]" = OrderedDict()
_LAST_MAX = 20000


def _sig(text: str, kb) -> tuple:
    keys = ()
    if kb is not None:
        keys = tuple((b.text, b.callback_data, b.url) for row in kb.inline_keyboard for b in row)
    return (text, keys)


def _remember(key, sig):
    _LAST[key] = sig
    _LAST.move_to_end(key)
    while len(_LAST) > _LAST_MAX:
        _LAST.popitem(last=False)


def _retry_seconds(e: RetryAfter) -> float:
    ra = e.retry_after
    return ra.total_seconds() if hasattr(ra, "total_seconds") else float(ra)


async def _on_retry(e: RetryAfter):
    sec = _retry_seconds(e) + 0.5
    LIM.penalty(sec)
    await asyncio.sleep(sec)


async def safe_send(app, uid: int, text: str, kb=None, low: bool = False) -> int | None:
    for _ in range(2):
        if not await LIM.wait(low):
            return None
        try:
            m = await app.bot.send_message(uid, text, reply_markup=kb, parse_mode=ParseMode.HTML)
            return m.message_id
        except RetryAfter as e:
            await _on_retry(e)
        except Forbidden:
            log.debug("user %s blocked the bot", uid)
            return None
        except TelegramError as e:
            log.warning("send to %s failed: %s", uid, e)
            return None
    return None


async def _do_edit(call, key, text: str, kb, low: bool):
    sig = _sig(text, kb)
    if _LAST.get(key) == sig:
        return
    for _ in range(2):
        if not await LIM.wait(low):
            return
        try:
            await call()
            _remember(key, sig)
            return
        except RetryAfter as e:
            await _on_retry(e)
        except BadRequest as e:
            if "not modified" in str(e).lower():
                _remember(key, sig)
            else:
                log.warning("edit %s failed: %s", key, e)
            return
        except TelegramError as e:
            log.warning("edit %s failed: %s", key, e)
            return


async def safe_edit(app, uid: int, mid: int, text: str, kb=None, low: bool = False):
    await _do_edit(
        lambda: app.bot.edit_message_text(
            text, chat_id=uid, message_id=mid, reply_markup=kb, parse_mode=ParseMode.HTML
        ),
        (uid, mid), text, kb, low,
    )


async def edit_q(q, text: str, kb=None):
    msg = q.message
    key = (msg.chat_id, msg.message_id) if msg else (q.from_user.id, 0)
    await _do_edit(
        lambda: q.edit_message_text(text, reply_markup=kb, parse_mode=ParseMode.HTML),
        key, text, kb, False,
    )


async def qa(q, text: str | None = None, alert: bool = False):
    """Безопасный answer: устаревший callback не роняет обработчик."""
    try:
        await q.answer(text, show_alert=alert)
    except TelegramError:
        pass


async def broadcast(app, uids, text: str, kb=None):
    await asyncio.gather(*(safe_send(app, u, text, kb) for u in uids))


def valid_url(url: str) -> bool:
    return url.startswith(("https://", "http://"))


# ---------------------------------------------------------------- официальный канал
NEWS = {"target": None, "error": ""}


def _parse_target(ch) -> int | str | None:
    if ch is None:
        return None
    ch = str(ch).strip()
    if not ch:
        return None
    if ch.lstrip("-").isdigit():
        return int(ch)
    m = re.match(r"^(?:https?://)?t\.me/([A-Za-z][A-Za-z0-9_]{3,})/?$", ch)
    if m:
        return "@" + m.group(1)
    if ch.startswith("@"):
        return ch
    if re.match(r"^[A-Za-z][A-Za-z0-9_]{3,}$", ch):
        return "@" + ch
    return None


def resolve_news_target():
    """Куда публиковать: 1) канал, запомненный ботом (/setchannel или добавление админом),
    2) NEWS_CHANNEL из config, 3) публичная ссылка NEWS_URL. Ссылка-приглашение t.me/+... не годится."""
    from . import db
    for src in (db.SETTINGS.get("channel"), C.NEWS_CHANNEL, C.NEWS_URL):
        t = _parse_target(src)
        if t is not None:
            return t
    return None


def set_news_target(target) -> None:
    from . import db
    db.SETTINGS["channel"] = target
    db.mark_dirty()
    NEWS["target"] = _parse_target(target)


def _play_kb(app, lang: str):
    return InlineKeyboardMarkup(
        [[InlineKeyboardButton(tr(lang, "btn_play", bot=C.BOT_NAME), url=f"https://t.me/{app.bot.username}")]]
    )


def explain_error(e: Exception | str) -> str:
    s = str(e)
    low = s.lower()
    if "chat not found" in low:
        return "канал не найден — бот не добавлен в канал или неверный id"
    if "not enough rights" in low or "have no rights" in low or "need administrator rights" in low:
        return "у бота нет права «Публикация сообщений» в канале"
    if "bot is not a member" in low or "forbidden" in low or "kicked" in low:
        return "бот не состоит в канале — добавь его администратором"
    return s


async def post_news(app, text: str, lang: str | None = None, photo=None) -> bool:
    """Пост в официальный канал. photo — путь к файлу (необязательно).
    Причина неудачи кладётся в NEWS['error']."""
    lang = lang or C.CHANNEL_LANG
    target = NEWS["target"]
    if target is None:
        NEWS["error"] = "канал не настроен — добавь бота в канал админом или используй /setchannel"
        return False
    kb = _play_kb(app, lang)

    async def send(plain: bool):
        body = re.sub(r"<[^>]+>", "", text) if plain else text
        mode = None if plain else ParseMode.HTML
        if photo:
            with open(photo, "rb") as f:
                if len(body) <= 1024:
                    await app.bot.send_photo(target, f, caption=body, parse_mode=mode, reply_markup=kb)
                    return
                await app.bot.send_photo(target, f)
        await app.bot.send_message(target, body, parse_mode=mode, reply_markup=kb, disable_web_page_preview=True)

    for attempt in range(3):
        await LIM.wait()
        try:
            await send(plain=False)
            NEWS["error"] = ""
            return True
        except RetryAfter as e:
            await _on_retry(e)
        except BadRequest as e:
            if "parse entities" in str(e).lower() or "can't parse" in str(e).lower():
                try:
                    await send(plain=True)
                    NEWS["error"] = ""
                    return True
                except TelegramError as e2:
                    e = e2
            NEWS["error"] = explain_error(e)
            log.warning("news post failed: %s", e)
            return False
        except (TelegramError, OSError) as e:
            NEWS["error"] = explain_error(e)
            log.warning("news post failed: %s", e)
            return False
    NEWS["error"] = "Telegram просит подождать (flood limit)"
    return False


async def post_news_or_queue(app, text: str, photo=None) -> bool:
    """Важные посты (топы): если канал недоступен — кладём в очередь и опубликуем позже."""
    from . import db
    if await post_news(app, text, photo=photo):
        return True
    box = db.SETTINGS.setdefault("outbox", [])
    box.append({"text": text, "photo": photo, "ts": db.now()})
    del box[:-30]
    db.mark_dirty()
    return False


async def flush_outbox(app) -> int:
    from . import db
    box = db.SETTINGS.get("outbox") or []
    if not box or NEWS["target"] is None:
        return 0
    sent = 0
    while box:
        item = box[0]
        if not await post_news(app, item["text"], photo=item.get("photo")):
            break
        box.pop(0)
        sent += 1
        db.mark_dirty()
    return sent
