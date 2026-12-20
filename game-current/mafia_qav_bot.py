"""
Mafia QAV — Telegram-бот «Мафия». Игра в личке с ботом, а также в группах (после оплаты активации чата).

Запуск:
    pip install "python-telegram-bot>=21"
    python mafia_qav_bot.py

Структура:
    mafia_qav_bot.py   — запуск и регистрация обработчиков (этот файл)
    qav/config.py      — ВСЕ настройки: токен, админы, цены, награды, лимиты
    qav/i18n.py        — переводы (русский, английский, армянский)
    qav/db.py          — игроки, монеты, VIP, рефералы, промокоды, топы
    qav/net.py         — отправка в Telegram с общим лимитером
    qav/core.py        — столы и игровая логика
    qav/game.py        — ночь / день / голосование / итоги
    qav/lobby.py       — меню, лобби, столы, профиль, рейтинг
    qav/economy.py     — магазин, бонус дня, рефералы, промокоды
    qav/admin.py       — команды администратора (/admin), подключение канала
    qav/tops.py        — автопосты топов дня / недели / месяца / за всё время в канал
    qav/vault.py       — кристаллы 💠 (оплата через @CryptoBot) и коллекционные карты
    qav/cryptopay.py   — Crypto Pay API
    qav/cards.py       — картинки карт (assets/cards), номер копии печатается при выдаче
    qav/franchise.py   — конструктор ботов: «свой мафия-бот» за $10/мес, запуск купленных ботов
    qav/roles_extra.py — новые роли (адвокат, бомж, сыщик, счастливчик, подрывник) и настройки ролей
    qav/cup.py         — Mafia QAV: мафия с камерами (Mini App), команда /cup, кнопки, inline-режим

Токен: переменная окружения BOT_TOKEN или файл bot_token.txt рядом со скриптом.
Crypto Pay: переменная CRYPTO_PAY_TOKEN или файл cryptopay_token.txt.
Админы: ADMIN_IDS в qav/config.py (свой id — командой /myid).
Канал: добавь бота в канал администратором — он запомнит его сам (или /setchannel).
"""
import asyncio
import logging
import os
import sys
import threading
import time

from telegram.error import TelegramError
from telegram.ext import (
    Application, CallbackQueryHandler, ChatMemberHandler, CommandHandler, InlineQueryHandler, MessageHandler, filters,
)

from qav import (
    admin, clans, config as C, cryptopay, cup, db, economy, franchise, game, group, lobby, minigames, raffle, rematch,
    roles_extra, tops, vault, xmas,
)
from qav.core import TABLES, drop_table, refund_if_unstarted
from qav.i18n import tr
from qav.net import NEWS, explain_error, flush_outbox, resolve_news_target, safe_send

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("mafia_qav")


async def janitor(app: Application):
    """Раз в минуту: закрывает забытые столы, подводит итоги дня/недели/месяца,
    публикует посты, которые не удалось отправить раньше."""
    while True:
        await asyncio.sleep(60)
        try:
            now = time.time()
            for t in list(TABLES.values()):
                if t.phase == "lobby" and now - t.touched > C.LOBBY_TTL:
                    players = list(t.players)
                    refund_if_unstarted(t)
                    drop_table(t)
                    for u in players:
                        await safe_send(app, u, tr(lobby.lang_of(u), "lobby_closed", id=t.id), low=True)
            events = db.take_events()
            if events:
                await tops.announce_all(app, events)
                await db.flush()
            if not C.CHILD_MODE:
                await raffle.tick(app)
                await xmas.tick(app)
            await group.tick(app)
            await flush_outbox(app)
        except Exception:
            log.exception("Ошибка в janitor")


async def on_error(update: object, ctx):
    log.error("Ошибка обработчика", exc_info=ctx.error)


async def post_init(app: Application):
    db.load()
    db.install_exit_save()
    log.info("База: %s · загружена из: %s · игроков: %d · монет у игроков: %d",
             C.DB_FILE, db.STATE["loaded_from"], len(db.USERS), sum(u.get("coins", 0) for u in db.USERS.values()))
    await db.flush()
    lobby.BOT["username"] = app.bot.username
    clans.BOT["username"] = app.bot.username
    group.BOT["username"] = app.bot.username
    franchise.BOT["username"] = app.bot.username
    await cup.setup(app)   # Mafia QAV: кнопка меню, ссылки на Mini App
    NEWS["target"] = resolve_news_target()
    app.bot_data["tasks"] = [
        asyncio.create_task(janitor(app)),
        asyncio.create_task(db.flusher()),
    ]
    if C.CHILD_MODE:
        C.BOT_NAME = app.bot.first_name or C.BOT_NAME
        log.info("Режим бота из конструктора: владелец %s, создан через @%s", C.CHILD_OWNER_ID, C.PARENT_BOT)
    else:
        app.bot_data["tasks"] += [
            asyncio.create_task(vault.payment_watcher(app)),
            asyncio.create_task(franchise.supervisor(app)),   # запуск купленных ботов
        ]
    log.info("Бот @%s запущен. Игроков в базе: %d. Админов: %d",
             app.bot.username, len(db.USERS), len(C.ADMIN_IDS))
    if cryptopay.enabled():
        try:
            me = await cryptopay.get_me()
            log.info("Crypto Pay подключён: %s (%s)", me.get("name"), "testnet" if C.CRYPTO_PAY_TESTNET else "mainnet")
        except cryptopay.CryptoPayError as e:
            log.warning("Crypto Pay недоступен: %s", e)
    else:
        log.warning("Токен Crypto Pay не задан — пополнение кристаллов отключено.")
    if not C.ADMIN_IDS:
        log.warning("ADMIN_IDS пуст — админ-команды недоступны. Узнай id командой /myid и впиши в qav/config.py")
    if NEWS["target"] is None:
        log.warning("Канал не подключён. Добавь бота в канал администратором с правом публикации "
                    "(или /setchannel). Топы будут копиться в очереди и уйдут, когда канал подключится.")
    else:
        try:
            chat = await app.bot.get_chat(NEWS["target"])
            log.info("Официальный канал: %s (%s)", chat.title, chat.id)
        except TelegramError as e:
            log.warning("Канал %s недоступен: %s", NEWS["target"], explain_error(e))
    events = db.take_events()
    if events:
        await tops.announce_all(app, events)


async def post_shutdown(app: Application):
    for task in app.bot_data.get("tasks", []):
        task.cancel()
    cup.shutdown()   # остановить сервер Mafia QAV и туннель
    await db.flush()
    if not C.CHILD_MODE:
        franchise.stop_all_sync()   # остановить купленные боты (они сохранят свои базы)


def setup_child_mode():
    """Бот из конструктора: выключаем всё, что связано с призами и реальными деньгами."""
    raffle.TICKETS_PER_WIN = 0          # билеты розыгрыша за победы не выдаются

    async def _no_quests(*a, **k):
        return None
    xmas.progress_and_notify = _no_quests   # новогодние квесты с призами выключены

    def _watch_parent():
        # основной бот держит наш stdin открытым; закрыл (или сам упал) — сохраняемся и выходим
        try:
            while sys.stdin.read(1024):
                pass
        except Exception:
            pass
        log.info("Основной бот остановил этот бот — сохраняю базу и выхожу")
        db.save_now_sync()
        os._exit(0)

    threading.Thread(target=_watch_parent, daemon=True).start()


def main():
    if C.CHILD_MODE:
        setup_child_mode()
    if not db.acquire_lock():
        raise SystemExit(
            "Бот уже запущен из этой папки (в другом окне/терминале). Закрой его и запусти снова.\n"
            "Две копии бота одновременно перезаписывали бы базу друг друга."
        )
    if not C.BOT_TOKEN:
        raise SystemExit(
            "Не задан токен бота. Задай переменную окружения BOT_TOKEN "
            "или положи токен в файл bot_token.txt рядом со скриптом."
        )
    app = (
        Application.builder()
        .token(C.BOT_TOKEN)
        .concurrent_updates(True)      # обработчики разных игроков идут параллельно
        .connection_pool_size(256)
        .pool_timeout(30)
        .post_init(post_init)
        .post_shutdown(post_shutdown)
        .build()
    )
    private = filters.ChatType.PRIVATE
    commands = [
        (["start", "menu"], lobby.cmd_start), ("rules", lobby.cmd_rules), ("top", lobby.cmd_top),
        ("me", lobby.cmd_me), ("myid", lobby.cmd_myid), ("lang", lobby.cmd_lang),
        ("shop", economy.cmd_shop), ("daily", economy.cmd_daily), ("ref", economy.cmd_ref),
        ("promo", economy.cmd_promo),
        ("admin", admin.cmd_admin), ("promo_new", admin.cmd_promo_new), ("promo_list", admin.cmd_promo_list),
        ("promo_del", admin.cmd_promo_del), ("give", admin.cmd_give), ("botstats", admin.cmd_botstats),
        ("news", admin.cmd_news), ("posttop", admin.cmd_posttop), ("broadcast", admin.cmd_broadcast),
        ("setchannel", admin.cmd_setchannel), ("channel", admin.cmd_channel),
        ("cryptocheck", admin.cmd_cryptocheck), ("payments", admin.cmd_payments),
        (["gems", "crystals"], vault.cmd_gems), (["cards", "collection"], vault.cmd_cards), ("vault", vault.cmd_vault),
        (["raffle", "giveaway"], raffle.cmd_raffle), ("join", lobby.cmd_join),
        ("games", admin.cmd_games), ("watchall", admin.cmd_watchall), ("dbinfo", admin.cmd_dbinfo),
        (["xmas", "quests", "newyear"], xmas.cmd_xmas), (["games_mini", "mini", "mg"], minigames.cmd_mg),
        (["clan", "clans"], clans.cmd_clan), ("balance", admin.cmd_balance), ("backup", admin.cmd_backup), ("raffle_now", raffle.cmd_raffle_now), ("gifts", raffle.cmd_gifts),
    ]
    # в ботах из конструктора нет розыгрышей, кристаллов, карт, новогодних призов и оплат
    child_off = {"gems", "cards", "vault", "raffle", "xmas", "raffle_now", "gifts", "cryptocheck", "payments"}
    commands.append(("roles_setup", roles_extra.cmd_roles_setup))
    if not C.CHILD_MODE:
        commands.append((["cup", "camera", "video"], cup.cmd_cup))   # Mafia QAV — мафия с камерами
        commands += [("mybot", franchise.cmd_mybot), ("bots", franchise.cmd_bots),
                     ("grant_bot", franchise.cmd_grant_bot), ("revoke_bot", franchise.cmd_revoke_bot)]
    for name, fn in commands:
        names = name if isinstance(name, list) else [name]
        if C.CHILD_MODE and names[0] in child_off:
            continue
        app.add_handler(CommandHandler(name, fn, filters=private))

    # ---- игра в группах (платная активация чата)
    groups_f = filters.ChatType.GROUPS
    group_commands = [
        (["game", "mafia", "newgame"], group.cmd_game), ("start", group.cmd_group_start),
        (["begin", "go"], group.cmd_begin), ("extend", group.cmd_extend), ("stop", group.cmd_stop),
        ("leave", group.cmd_leave), ("lang", group.cmd_group_lang),
        (["roles", "settings"], roles_extra.cmd_group_roles),
    ]
    for name, fn in group_commands:
        app.add_handler(CommandHandler(name, fn, filters=groups_f))
    if not C.CHILD_MODE:
        app.add_handler(CommandHandler(["cup", "camera", "video"], cup.cmd_cup, filters=groups_f))
        app.add_handler(InlineQueryHandler(cup.inline_query))   # @бот в любом чате → карточка Mafia QAV
    app.add_handler(CommandHandler("grant_group", group.cmd_grant_group))
    app.add_handler(CommandHandler("revoke_group", group.cmd_revoke_group))
    app.add_handler(CommandHandler("groups", group.cmd_groups, filters=private))

    callbacks = [
        (r"^menu$", lobby.menu_cb), (r"^rules$", lobby.rules_cb), (r"^roles$", lobby.roles_cb),
        (r"^top(:|$)", lobby.top_cb), (r"^me$", lobby.me_cb), (r"^lang$", lobby.lang_cb),
        (r"^setlang:", lobby.setlang_cb),
        (r"^lobby(:|$)", lobby.lobby_cb), (r"^new$", lobby.new_cb), (r"^n[lp]:", lobby.newlang_cb), (r"^code$", lobby.code_cb), (r"^rm:", rematch.rematch_cb), (r"^nm:", game.sheriff_mode_cb),
        (r"^(xmas|xshop|xtop|xbuy:\w+)$", xmas.xmas_cb), (r"^(mg|mgp:\d)$", minigames.mg_cb),
        (r"^(clan|clc|clj|cll|cly|clk|clt|cle:\d+|clx:\d+)$", clans.clan_cb), (r"^rmw:", rematch.wait_cb), (r"^tset:", lobby.tset_cb),
        (r"^(games|watchall|watch:\d+|unwatch:\d+)$", admin.games_cb),
        (r"^j:", lobby.join_cb), (r"^leave:", lobby.leave_cb), (r"^begin:", lobby.begin_cb),
        (r"^n:", game.night_cb), (r"^skip:", game.skip_cb), (r"^v:", game.vote_cb),
        (r"^shop(:|$)", economy.shop_cb), (r"^buy:", economy.buy_cb), (r"^eq:", economy.equip_cb),
        (r"^daily$", economy.daily_cb), (r"^ref$", economy.ref_cb), (r"^promo$", economy.promo_cb),
        (r"^(vault|gems|cards|mycards|gx)$", vault.vault_cb), (r"^card:", vault.card_cb), (r"^bc:", vault.buy_card_cb),
        (r"^gx:", vault.exchange_cb), (r"^pay:", vault.pay_cb), (r"^chk:", vault.check_cb),
        (r"^raffle$", raffle.raffle_cb),
        (r"^gn:", group.night_cb), (r"^gv:", group.vote_cb), (r"^gr:", group.ready_cb),
        (r"^gnew$", group.new_game_cb), (r"^gbegin:", group.begin_cb), (r"^gchk:", group.check_cb), (r"^glang:", group.lang_cb),
        (r"^rc[obx]?:", roles_extra.rc_cb),
    ]
    if C.CHILD_MODE:
        child_cb_off = {vault.vault_cb, vault.card_cb, vault.buy_card_cb, vault.exchange_cb, vault.pay_cb,
                        vault.check_cb, raffle.raffle_cb, xmas.xmas_cb}
        callbacks = [(p, f) for p, f in callbacks if f not in child_cb_off]
    else:
        callbacks.append((r"^(fb|fbt|fbp|fbr|fbs|fbc:\d+)$", franchise.fb_cb))
    for pattern, fn in callbacks:
        app.add_handler(CallbackQueryHandler(fn, pattern=pattern))
    app.add_handler(ChatMemberHandler(admin.on_my_chat_member, ChatMemberHandler.MY_CHAT_MEMBER))
    app.add_handler(MessageHandler(private & filters.FORWARDED, admin.on_forward))
    app.add_handler(MessageHandler(private & filters.TEXT & ~filters.COMMAND, lobby.on_text))
    app.add_handler(MessageHandler(private & (filters.VOICE | filters.VIDEO_NOTE), lobby.on_voice))
    app.add_handler(MessageHandler(filters.StatusUpdate.MIGRATE, group.on_migrate))
    app.add_handler(MessageHandler(filters.ChatType.GROUPS & ~filters.COMMAND & ~filters.StatusUpdate.ALL,
                                   group.on_group_message))
    app.add_error_handler(on_error)
    app.run_polling(allowed_updates=["message", "callback_query", "my_chat_member", "inline_query"], drop_pending_updates=True)


if __name__ == "__main__":
    main()
