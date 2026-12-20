"""Команды администратора (тексты только на русском)."""
import asyncio
import html
import logging
import time

from telegram import Update
from telegram.constants import ChatMemberStatus, ChatType, ParseMode
from telegram.error import TelegramError
from telegram.ext import ContextTypes

from . import config as C, cryptopay, db
from .core import TABLES, running_games, running_players
from .i18n import LANGS, tr
from .lobby import top_text
from .net import NEWS, explain_error, flush_outbox, post_news, safe_send, set_news_target

log = logging.getLogger("mafia_qav.admin")

HELP = (
    "🛠 <b>Админ-панель</b>\n\n"
    "<b>Промокоды</b>\n"
    "/promo_new КОД ТИП ЗНАЧЕНИЕ [ИСПОЛЬЗОВАНИЙ] [ДНЕЙ_ДЕЙСТВИЯ]\n"
    "  типы: coins · vip (дни) · tickets · boost (игры) · title (cool, eagle, joker, gent, shadow, wolf, diamond, legend)\n"
    "  КОД = auto — случайный. ИСПОЛЬЗОВАНИЙ 0 — без лимита (по умолчанию 1). ДНЕЙ 0 — бессрочно.\n"
    "  пример: /promo_new SUMMER coins 100 50 7\n"
    "/promo_list — список промокодов\n"
    "/promo_del КОД — удалить\n\n"
    "<b>Игроки</b>\n"
    "/give ID ТИП ЗНАЧЕНИЕ — выдать награду (те же типы + gems N, card ID_КАРТЫ)\n"
    "  карты: " + ", ".join(C.COLLECTIBLES) + "\n"
    "/botstats — статистика бота\n\n"
    "<b>Официальный канал</b>\n"
    "Проще всего: добавь бота в канал администратором с правом «Публикация сообщений» — "
    "он сам запомнит канал. Или перешли сюда любой пост из канала.\n"
    "/setchannel -100… или @username — указать канал вручную\n"
    "/channel — проверить канал и отправить тестовый пост\n"
    "/news текст — пост в канал\n"
    "/posttop [day|week|month|all] [ru|en|hy] — опубликовать рейтинг\n"
    "Топ дня/недели/месяца публикуется автоматически в 00:00 (Ереван), топ за всё время — "
    + ("каждый день" if C.ALLTIME_POST == "day" else "раз в неделю" if C.ALLTIME_POST == "week" else "выключен") + ".\n"
    "/broadcast текст — рассылка всем игрокам\n\n"
    "<b>Crypto Bot</b>\n"
    "/cryptocheck — проверить токен Crypto Pay\n"
    "/payments — последние оплаты\n\n"
    "<b>🎄 Новогоднее обновление</b>\n"
    "/xmas — квесты и снежинки · /mini — мини-игры · /clan — кланы\n"
    "/give ID snow 100 — выдать снежинки\n"
    "Ивент заканчивается в EVENT_END (по умолчанию 31.12 22:00) — итоги сами уйдут в канал.\n"
    "Клановый турнир закрывается каждый понедельник в 00:00.\n\n"
    "<b>Баланс</b>\n"
    "/balance — кто чаще побеждает (мафия/город/маньяк) при каждом размере стола\n\n"
    "<b>База данных</b>\n"
    "/dbinfo — где лежит база, когда сохранена, резервные копии\n"
    "/backup — прислать файл базы сюда (храни копию у себя)\n\n"
    "<b>Наблюдение за играми</b>\n"
    "/games — все столы: наблюдать за любым (роли, ночные ходы, чаты, голоса)\n"
    "/watchall — получать события всех игр сразу (вкл/выкл)\n\n"
    "<b>Розыгрыш подарков</b>\n"
    "Билет за каждую победу, розыгрыш раз в неделю автоматически, результат — в канал.\n"
    "/raffle — состояние розыгрыша\n"
    "/raffle_now — провести розыгрыш прямо сейчас\n"
    "/gifts — подарки Telegram и их id (для автоотправки)\n"
    "/give ID raffle 3 — выдать игроку билеты розыгрыша\n\n"
    "<b>🎭 Роли</b>\n"
    "/roles_setup — какие роли участвуют во всех играх бота (вкл/выкл). "
    "Ведущий стола может выключать роли кнопкой «🎭 Роли в игре», админы групп — командой /roles в группе.\n\n"
    "<b>🤖 Конструктор ботов ($" + C.BOT_PRICE_USD + " / " + str(C.BOT_DAYS) + " дней)</b>\n"
    "Игроки покупают свой бот в меню «🤖 Свой бот» (/mybot). Купленные боты запускаются автоматически.\n"
    "/bots — список ботов · /grant_bot ID [срок] — выдать/продлить бесплатно · /revoke_bot ID — отключить"
)

HELP_CHILD = (
    "🛠 <b>Админ-панель твоего бота</b>\n\n"
    "<b>🎭 Роли</b>\n"
    "/roles_setup — какие роли участвуют во всех играх (вкл/выкл)\n\n"
    "<b>Промокоды</b>\n"
    "/promo_new КОД ТИП ЗНАЧЕНИЕ [ИСПОЛЬЗОВАНИЙ] [ДНЕЙ]\n"
    "  типы: coins · vip (дни) · tickets · boost (игры) · title\n"
    "/promo_list · /promo_del КОД\n\n"
    "<b>Игроки</b>\n"
    "/give ID ТИП ЗНАЧЕНИЕ — выдать награду (coins, vip, tickets, boost, title)\n"
    "/botstats — статистика · /broadcast текст — рассылка всем игрокам\n\n"
    "<b>Свой канал</b>\n"
    "Добавь бота в свой канал администратором с правом «Публикация сообщений» — туда пойдут топы.\n"
    "/setchannel · /channel · /news текст · /posttop\n\n"
    "<b>Игры</b>\n"
    "/games — наблюдать за столами · /watchall · /balance\n"
    "Группы: добавь бота в группу, /game — начать игру, /roles — роли этой группы.\n\n"
    "<b>База</b>\n"
    "/dbinfo · /backup"
)


def is_admin(update: Update) -> bool:
    return update.effective_user.id in C.ADMIN_IDS


async def _deny(update: Update):
    await update.message.reply_text("Эта команда только для администраторов бота. Свой id: /myid")


async def cmd_admin(update: Update, ctx: ContextTypes.DEFAULT_TYPE):
    if not is_admin(update):
        return await _deny(update)
    await update.message.reply_text(HELP_CHILD if C.CHILD_MODE else HELP, parse_mode=ParseMode.HTML)


def _check_reward(kind: str, value: str, kinds=db.PROMO_KINDS):
    """Возвращает (значение | None, ошибка)."""
    if kind not in kinds:
        return None, f"Неизвестный тип «{kind}». Доступно: {', '.join(kinds)}"
    if kind == "card":
        if value not in C.COLLECTIBLES:
            return None, f"Неизвестная карта. Доступно: {', '.join(C.COLLECTIBLES)}"
        if db.left_of(value) <= 0:
            return None, "Тираж этой карты распродан."
        return value, ""
    if kind == "title":
        if value not in C.TITLES:
            return None, f"Неизвестный титул. Доступно: {', '.join(C.TITLES)}"
        return value, ""
    if not value.isdigit() or int(value) <= 0:
        return None, "Значение должно быть положительным числом."
    return int(value), ""


async def cmd_promo_new(update: Update, ctx: ContextTypes.DEFAULT_TYPE):
    if not is_admin(update):
        return await _deny(update)
    a = ctx.args
    if len(a) < 3:
        await update.message.reply_text("Формат: /promo_new КОД ТИП ЗНАЧЕНИЕ [ИСПОЛЬЗОВАНИЙ] [ДНЕЙ]\nПодробнее: /admin")
        return
    code, kind, raw = a[0].upper(), a[1].lower(), a[2].lower()
    value, err = _check_reward(kind, raw)
    if err:
        await update.message.reply_text("❌ " + err)
        return
    try:
        uses = int(a[3]) if len(a) > 3 else 1
        days = int(a[4]) if len(a) > 4 else 0
    except ValueError:
        await update.message.reply_text("❌ ИСПОЛЬЗОВАНИЙ и ДНЕЙ — целые числа.")
        return
    if code == "AUTO":
        code = db.random_code()
    elif not (3 <= len(code) <= 32 and all(c.isalnum() or c in "_-" for c in code)):
        await update.message.reply_text("❌ Код: 3–32 символа, буквы/цифры/_/-.")
        return
    if code in db.PROMO:
        await update.message.reply_text("❌ Такой код уже есть. Удали его: /promo_del " + code)
        return
    db.promo_create(code, kind, value, max(0, uses), max(0, days), update.effective_user.id)
    await update.message.reply_text(
        f"✅ Промокод создан: <code>{html.escape(code)}</code>\n"
        f"Награда: {kind} {value} · использований: {uses or '∞'} · "
        f"{'до ' + str(days) + ' дн.' if days else 'бессрочно'}\n"
        "Игроки вводят: /promo КОД или кнопка «Промокод» в меню.",
        parse_mode=ParseMode.HTML,
    )


async def cmd_promo_list(update: Update, ctx: ContextTypes.DEFAULT_TYPE):
    if not is_admin(update):
        return await _deny(update)
    if not db.PROMO:
        await update.message.reply_text("Промокодов нет.")
        return
    now = time.time()
    lines = ["🎟 <b>Промокоды</b>\n"]
    for code, p in sorted(db.PROMO.items(), key=lambda kv: -kv[1]["created"])[:50]:
        state = "⌛ истёк" if p["expires"] and now > p["expires"] else (
            "⛔ исчерпан" if p["max_uses"] and p["used"] >= p["max_uses"] else "✅"
        )
        lines.append(
            f"<code>{html.escape(code)}</code> · {p['kind']} {p['value']} · "
            f"{p['used']}/{p['max_uses'] or '∞'} {state}"
        )
    await update.message.reply_text("\n".join(lines), parse_mode=ParseMode.HTML)


async def cmd_promo_del(update: Update, ctx: ContextTypes.DEFAULT_TYPE):
    if not is_admin(update):
        return await _deny(update)
    if not ctx.args:
        await update.message.reply_text("Формат: /promo_del КОД")
        return
    code = ctx.args[0].upper()
    if db.PROMO.pop(code, None) is None:
        await update.message.reply_text("Такого кода нет.")
        return
    db.mark_dirty()
    await update.message.reply_text(f"🗑 Промокод {code} удалён.")


async def cmd_give(update: Update, ctx: ContextTypes.DEFAULT_TYPE):
    if not is_admin(update):
        return await _deny(update)
    a = ctx.args
    if len(a) < 3 or not a[0].isdigit():
        await update.message.reply_text("Формат: /give ID ТИП ЗНАЧЕНИЕ  (например: /give 123456 coins 500)")
        return
    uid, kind = int(a[0]), a[1].lower()
    u = db.get(uid)
    if not u:
        await update.message.reply_text("Игрок не найден (он должен хотя бы раз нажать /start).")
        return
    value, err = _check_reward(kind, a[2].lower(), db.GIVE_KINDS)
    if err:
        await update.message.reply_text("❌ " + err)
        return
    if kind == "card" and value in u["cards"]:
        await update.message.reply_text("❌ У игрока уже есть эта карта.")
        return
    db.apply_reward(u, kind, value)
    await update.message.reply_text(f"✅ {u['name']}: выдано {kind} {value}.")
    from .game import reward_text
    await safe_send(ctx.application, uid, tr(u["lang"], "gift", reward=reward_text(u["lang"], kind, value)))


async def cmd_botstats(update: Update, ctx: ContextTypes.DEFAULT_TYPE):
    if not is_admin(update):
        return await _deny(update)
    s = db.stats_summary()
    await update.message.reply_text(
        "📊 <b>Статистика</b>\n"
        f"Игроков всего: {s['users']} · VIP: {s['vip']} · играли сегодня: {s['active_today']}\n"
        f"Столов: {len(TABLES)} · игр идёт: {running_games()}/{C.MAX_ACTIVE_GAMES} · игроков в играх: {running_players()}\n"
        f"Монет в обороте: {s['coins']} · промокодов: {s['promos']}\n"
        f"💠 Кристаллов: {s['gems']} · 🃏 карт: {s['cards']} · 💰 оплачено: {s['paid_usd']} {C.CRYPTO_FIAT}\n"
        f"Канал: {NEWS['target'] or 'не настроен'} · в очереди постов: {len(db.SETTINGS.get('outbox', []))}",
        parse_mode=ParseMode.HTML,
    )


def _no_channel_text() -> str:
    return (
        "❌ Канал не настроен.\n\n"
        "По ссылке-приглашению (t.me/+...) бот писать не может — ему нужен id канала. Сделай одно из:\n"
        "1) добавь бота в канал администратором с правом «Публикация сообщений» — он запомнит канал сам;\n"
        "2) перешли боту сюда любой пост из канала;\n"
        "3) /setchannel -100xxxxxxxxxx (или /setchannel @username для публичного канала)."
    )


async def cmd_news(update: Update, ctx: ContextTypes.DEFAULT_TYPE):
    if not is_admin(update):
        return await _deny(update)
    parts = (update.message.text_html or "").split(None, 1)
    if len(parts) < 2:
        await update.message.reply_text("Напиши так: /news текст новости")
        return
    if NEWS["target"] is None:
        await update.message.reply_text(_no_channel_text())
        return
    ok = await post_news(ctx.application, parts[1])
    await update.message.reply_text("✅ Опубликовано в канале." if ok else f"❌ Не получилось: {NEWS['error']}")


async def cmd_posttop(update: Update, ctx: ContextTypes.DEFAULT_TYPE):
    if not is_admin(update):
        return await _deny(update)
    if NEWS["target"] is None:
        await update.message.reply_text(_no_channel_text())
        return
    args = [x.lower() for x in ctx.args]
    kind = next((x for x in args if x in ("all",) + db.PERIOD_KINDS), "all")
    lang = next((x for x in args if x in LANGS), C.CHANNEL_LANG)
    if kind == "all":
        from .tops import alltime_post
        text = alltime_post(lang)
    else:
        text = top_text(kind, None, lang, limit=C.CHANNEL_TOP_SIZE)
    ok = await post_news(ctx.application, text, lang)
    await update.message.reply_text("✅ Рейтинг опубликован." if ok else f"❌ Не получилось: {NEWS['error']}")


async def _apply_channel(update: Update, ctx: ContextTypes.DEFAULT_TYPE, target) -> None:
    bot = ctx.application.bot
    try:
        chat = await bot.get_chat(target)
    except TelegramError as e:
        await update.message.reply_text(f"❌ Канал {target} недоступен: {explain_error(e)}")
        return
    try:
        me = await bot.get_chat_member(chat.id, bot.id)
        can_post = me.status == ChatMemberStatus.OWNER or (
            me.status == ChatMemberStatus.ADMINISTRATOR and getattr(me, "can_post_messages", True) is not False
        )
    except TelegramError:
        can_post = False
    set_news_target(chat.id)
    await db.flush()
    title = html.escape(chat.title or str(chat.id))
    if can_post:
        sent = await flush_outbox(ctx.application)
        extra = f"\nОпубликовано отложенных постов: {sent}." if sent else ""
        await update.message.reply_text(f"✅ Канал сохранён: <b>{title}</b> (<code>{chat.id}</code>).{extra}\nПроверка: /channel",
                                        parse_mode=ParseMode.HTML)
    else:
        await update.message.reply_text(
            f"⚠️ Канал сохранён: <b>{title}</b> (<code>{chat.id}</code>), но у бота нет права публиковать.\n"
            "Сделай бота администратором канала с правом «Публикация сообщений».",
            parse_mode=ParseMode.HTML,
        )


async def cmd_setchannel(update: Update, ctx: ContextTypes.DEFAULT_TYPE):
    if not is_admin(update):
        return await _deny(update)
    if not ctx.args:
        await update.message.reply_text(
            "Формат: /setchannel -100xxxxxxxxxx  или  /setchannel @username\n"
            "Проще: добавь бота в канал админом или перешли сюда любой пост из канала."
        )
        return
    raw = ctx.args[0].strip()
    from .net import _parse_target
    target = _parse_target(raw)
    if target is None:
        await update.message.reply_text("❌ Это ссылка-приглашение или неверный формат. Нужен id (-100…) или @username.")
        return
    await _apply_channel(update, ctx, target)


async def cmd_channel(update: Update, ctx: ContextTypes.DEFAULT_TYPE):
    if not is_admin(update):
        return await _deny(update)
    if NEWS["target"] is None:
        await update.message.reply_text(_no_channel_text())
        return
    ok = await post_news(ctx.application, "✅ Тест: бот подключён к каналу и может публиковать посты.")
    box = len(db.SETTINGS.get("outbox", []))
    if ok:
        sent = await flush_outbox(ctx.application)
        await update.message.reply_text(
            f"✅ Канал {NEWS['target']} работает — тестовый пост отправлен (можешь его удалить)."
            + (f"\nОпубликовано отложенных постов: {sent}." if sent else "")
        )
    else:
        await update.message.reply_text(f"❌ Канал {NEWS['target']}: {NEWS['error']}\nПостов в очереди: {box}")


async def on_my_chat_member(update: Update, ctx: ContextTypes.DEFAULT_TYPE):
    """Бота добавили в канал / сделали админом — запоминаем канал автоматически."""
    cm = update.my_chat_member
    if cm and cm.chat.type in (ChatType.GROUP, ChatType.SUPERGROUP):
        from .group import on_added
        await on_added(update, ctx)
        return
    if not cm or cm.chat.type != ChatType.CHANNEL:
        return
    new = cm.new_chat_member
    who = cm.from_user.id if cm.from_user else 0
    if who not in C.ADMIN_IDS and C.ADMIN_IDS:
        log.info("Бота добавил в канал %s не админ бота (%s) — игнорирую", cm.chat.id, who)
        return
    app = ctx.application
    title = html.escape(cm.chat.title or str(cm.chat.id))
    if new.status == ChatMemberStatus.ADMINISTRATOR and getattr(new, "can_post_messages", True) is not False:
        set_news_target(cm.chat.id)
        await db.flush()
        sent = await flush_outbox(app)
        msg = f"✅ Канал <b>{title}</b> подключён (<code>{cm.chat.id}</code>). Топы будут публиковаться туда."
        if sent:
            msg += f"\nОпубликовано отложенных постов: {sent}."
    elif new.status == ChatMemberStatus.ADMINISTRATOR:
        msg = f"⚠️ Бот — админ канала <b>{title}</b>, но без права «Публикация сообщений». Включи его."
    elif new.status in (ChatMemberStatus.LEFT, ChatMemberStatus.BANNED):
        msg = f"⚠️ Бота удалили из канала <b>{title}</b> — публикации туда остановлены."
    else:
        msg = f"ℹ️ Бот в канале <b>{title}</b>, но не администратор. Сделай его админом с правом публикации."
    for a in (C.ADMIN_IDS or {who}):
        if a:
            await safe_send(app, a, msg)


async def on_forward(update: Update, ctx: ContextTypes.DEFAULT_TYPE):
    """Админ переслал пост из канала — подключаем этот канал."""
    msg = update.message
    origin = getattr(msg, "forward_origin", None)
    chat = getattr(origin, "chat", None) or getattr(msg, "forward_from_chat", None)
    if is_admin(update) and chat is not None and chat.type == ChatType.CHANNEL:
        await _apply_channel(update, ctx, chat.id)
        return
    from .lobby import on_text
    if msg.text:
        await on_text(update, ctx)


async def cmd_cryptocheck(update: Update, ctx: ContextTypes.DEFAULT_TYPE):
    if not is_admin(update):
        return await _deny(update)
    if not cryptopay.enabled():
        await update.message.reply_text("❌ Токен Crypto Pay не задан (файл cryptopay_token.txt или CRYPTO_PAY_TOKEN).")
        return
    try:
        me = await cryptopay.get_me()
    except cryptopay.CryptoPayError as e:
        from .vault import _hint
        await update.message.reply_text(f"❌ Crypto Pay: {e}\n\n{_hint(str(e))}")
        return
    net = "testnet" if C.CRYPTO_PAY_TESTNET else "mainnet"
    await update.message.reply_text(
        f"✅ Crypto Pay работает ({net}).\nПриложение: {html.escape(str(me.get('name', '?')))} · id {me.get('app_id', '?')}",
    )


async def cmd_payments(update: Update, ctx: ContextTypes.DEFAULT_TYPE):
    if not is_admin(update):
        return await _deny(update)
    paid = sorted((inv for inv in db.INVOICES.values() if inv["credited"]), key=lambda i: -i.get("paid", 0))[:20]
    if not paid:
        await update.message.reply_text("Оплат пока нет.")
        return
    lines = ["💰 <b>Последние оплаты</b>\n"]
    for inv in paid:
        u = db.USERS.get(str(inv["uid"]), {})
        when = time.strftime("%d.%m %H:%M", time.localtime(inv.get("paid", 0)))
        lines.append(f"{when} · {html.escape(u.get('name', '?')[:20])} · {inv['amount']} {C.CRYPTO_FIAT} · +{inv['gems']} 💠")
    s = db.stats_summary()
    lines.append(f"\nВсего: {s['paid_usd']} {C.CRYPTO_FIAT}")
    await update.message.reply_text("\n".join(lines), parse_mode=ParseMode.HTML)


async def cmd_broadcast(update: Update, ctx: ContextTypes.DEFAULT_TYPE):
    if not is_admin(update):
        return await _deny(update)
    parts = (update.message.text_html or "").split(None, 1)
    if len(parts) < 2:
        await update.message.reply_text("Напиши так: /broadcast текст")
        return
    text, admin_id, app = parts[1], update.effective_user.id, ctx.application
    ids = [int(k) for k in db.USERS]
    await update.message.reply_text(f"📣 Рассылка запущена: {len(ids)} получателей. Сообщу, когда закончу.")

    async def run():
        sent = 0
        for uid in ids:
            if await safe_send(app, uid, text, low=False):
                sent += 1
            await asyncio.sleep(0.04)   # не занимаем весь лимит — игры должны идти
        await safe_send(app, admin_id, f"📣 Рассылка завершена: доставлено {sent} из {len(ids)}.")

    app.bot_data.setdefault("bg", set())
    task = asyncio.create_task(run())
    app.bot_data["bg"].add(task)
    task.add_done_callback(app.bot_data["bg"].discard)


# ================================================================ наблюдение за играми
PHASE_RU = {"lobby": "⏳ лобби", "starting": "🎬 старт", "night": "🌙 ночь", "day": "☀️ день", "vote": "🗳 голосование", "ended": "🏁 конец"}


def games_view(admin_id: int):
    from telegram import InlineKeyboardButton as Btn, InlineKeyboardMarkup as Kb
    from .core import WATCH_ALL
    tables = sorted(TABLES.values(), key=lambda t: (t.phase == "lobby", t.id))
    lines = [f"👁 <b>Столы</b>: {len(tables)} · идёт игр: {running_games()}\n"]
    rows = []
    for t in tables[:40]:
        lock = "🔒" if t.private else ""
        lines.append(
            f"#{t.id} {lock}{t.lang} · {PHASE_RU.get(t.phase, t.phase)}"
            + (f" р.{t.round}" if t.round else "")
            + f" · 👥 {len(t.players)} · код <code>{t.code}</code>"
            + (" · 👁" if admin_id in t.watchers else "")
        )
        if admin_id in t.watchers:
            rows.append([Btn(f"🛑 Не смотреть #{t.id}", callback_data=f"unwatch:{t.id}")])
        elif admin_id not in t.players:
            rows.append([Btn(f"👁 Смотреть #{t.id} ({len(t.players)})", callback_data=f"watch:{t.id}")])
    if not tables:
        lines.append("Столов нет.")
    on = admin_id in WATCH_ALL
    rows.append([Btn(("✅ " if on else "") + "👁 Все игры сразу", callback_data="watchall")])
    rows.append([Btn("🔄 Обновить", callback_data="games")])
    return "\n".join(lines), Kb(rows)


async def cmd_games(update: Update, ctx: ContextTypes.DEFAULT_TYPE):
    if not is_admin(update):
        return await _deny(update)
    text, kb = games_view(update.effective_user.id)
    await update.message.reply_text(text, reply_markup=kb, parse_mode=ParseMode.HTML)


async def cmd_watchall(update: Update, ctx: ContextTypes.DEFAULT_TYPE):
    if not is_admin(update):
        return await _deny(update)
    from .core import WATCH_ALL
    uid = update.effective_user.id
    if uid in WATCH_ALL:
        WATCH_ALL.discard(uid)
        await update.message.reply_text("👁 Наблюдение за всеми играми выключено.")
    else:
        WATCH_ALL.add(uid)
        await update.message.reply_text("👁 Теперь ты получаешь события всех игр. Выключить: /watchall")


async def games_cb(update: Update, ctx: ContextTypes.DEFAULT_TYPE):
    from .core import WATCH_ALL
    from .game import roles_overview
    from .net import edit_q, qa
    q = update.callback_query
    uid = q.from_user.id
    if uid not in C.ADMIN_IDS:
        await qa(q)
        return
    data = q.data
    if data == "watchall":
        if uid in WATCH_ALL:
            WATCH_ALL.discard(uid)
            await qa(q, "Все игры: выкл")
        else:
            WATCH_ALL.add(uid)
            await qa(q, "Все игры: вкл")
    elif data.startswith(("watch:", "unwatch:")):
        try:
            t = TABLES.get(int(data.split(":")[1]))
        except ValueError:
            t = None
        if not t:
            await qa(q, "Стол уже закрыт", True)
        elif data.startswith("unwatch:"):
            t.watchers.discard(uid)
            await qa(q, f"Больше не смотришь #{t.id}")
        else:
            t.watchers.add(uid)
            await qa(q, f"Смотришь #{t.id}")
            names = "\n".join(f"• {t.name(u)}" for u in t.players)
            state = roles_overview(t) if t.roles else names
            alive = ""
            if t.roles:
                alive = "\nЖивы: " + ", ".join(t.name(u) for u in t.players if u in t.alive)
            await safe_send(ctx.application, uid,
                            f"👁 <b>#{t.id}</b> · {PHASE_RU.get(t.phase, t.phase)}"
                            + (f", раунд {t.round}" if t.round else "") + f"\n\n{state}{alive}")
    else:
        await qa(q)
    text, kb = games_view(uid)
    await edit_q(q, text, kb)


# ================================================================ база данных

async def cmd_dbinfo(update: Update, ctx: ContextTypes.DEFAULT_TYPE):
    if not is_admin(update):
        return await _deny(update)
    import os
    await db.flush()
    st = db.STATE
    when = lambda ts: time.strftime("%d.%m %H:%M:%S", time.localtime(ts)) if ts else "—"
    size = os.path.getsize(C.DB_FILE) if os.path.exists(C.DB_FILE) else 0
    backups = db._backups()
    await update.message.reply_text(
        "💾 <b>База данных</b>\n"
        f"Файл: <code>{html.escape(C.DB_FILE)}</code> ({size // 1024} КБ)\n"
        f"Загружена из: <code>{html.escape(st['loaded_from'])}</code>\n"
        f"Игроков: {len(db.USERS)} · монет у игроков: {sum(u.get('coins', 0) for u in db.USERS.values())}\n"
        f"Последнее сохранение: {when(st['last_save'])}\n"
        f"Резервных копий: {len(backups)} (последняя: {when(st['last_backup'])})\n"
        f"Папка копий: <code>{html.escape(db.BACKUP_DIR)}</code>"
        + (f"\n\n❌ Ошибка сохранения: <code>{html.escape(st['error'])}</code>" if st["error"] else "\n\n✅ Сохраняется нормально"),
        parse_mode=ParseMode.HTML,
    )


async def cmd_backup(update: Update, ctx: ContextTypes.DEFAULT_TYPE):
    if not is_admin(update):
        return await _deny(update)
    await db.flush()
    name = time.strftime("mafia_qav_data_%Y-%m-%d_%H-%M.json")
    try:
        with open(C.DB_FILE, "rb") as f:
            await update.message.reply_document(f, filename=name, caption=f"💾 База: {len(db.USERS)} игроков")
    except (OSError, TelegramError) as e:
        await update.message.reply_text(f"❌ {e}")


async def cmd_balance(update: Update, ctx: ContextTypes.DEFAULT_TYPE):
    if not is_admin(update):
        return await _deny(update)
    from .core import BALANCE, make_roles
    bal = db.SETTINGS.get("balance") or {}
    names = {"classic": "🎯 Классика", "hardcore": "🔥 Хардкор", "nomaniac": "🚫 Без маньяка"}
    lines = ["⚖️ <b>Баланс побед</b> (🏙 город · 🔪 мафия · 🔪🩸 маньяк · 🤝 ничья)\n"]
    for mode, sizes in bal.items():
        lines.append(f"<b>{names.get(mode, mode)}</b>")
        for n in sorted(sizes, key=int):
            w = sizes[n]
            total = sum(w.values()) or 1
            pct = lambda k: round(100 * w.get(k, 0) / total)
            lines.append(f"{n} игр.: 🏙 {pct('town')}% · 🔪 {pct('mafia')}% · 🩸 {pct('maniac')}% · 🤝 {pct('draw')}% (партий: {total})")
        lines.append("")
    if not bal:
        lines.append("Пока нет сыгранных партий с новым балансом.\n")
    lines.append("<b>Состав по умолчанию:</b>")
    for n in sorted(BALANCE):
        roles = make_roles(n)
        team = roles.count('mafia') + roles.count('don')
        solo = [x for x in ("maniac", "jester") if x in roles]
        special = len(roles) - team - len(solo) - roles.count('civilian')
        lines.append(f"{n}: мафия {team}" + (" (с доном)" if 'don' in roles else "")
                     + (f", одиночки: {', '.join({'maniac': 'маньяк', 'jester': 'шут'}[x] for x in solo)}" if solo else "")
                     + f", активный город {special}, мирных {roles.count('civilian')}")
    await update.message.reply_text("\n".join(lines), parse_mode=ParseMode.HTML)
