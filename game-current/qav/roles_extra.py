"""Новые роли и настройки ролей.

Новые роли:
  💼 Адвокат   — команда мафии. Ночью берёт под защиту игрока: если комиссар проверит его
                 этой ночью, увидит «не мафия». За нож мафии не голосует.
  🧥 Бомж      — город. Ночует у игрока и утром узнаёт, кто к нему приходил.
  👣 Сыщик     — город. Следит за игроком и утром узнаёт, к кому тот ходил ночью.
  🍀 Счастливчик — город. Переживает первое ночное нападение за партию.
  💣 Подрывник — город. Если его убьют ночью, забирает с собой одного из убийц.

Настройки ролей (какие роли участвуют в игре):
  * админ бота — для всех игр бота (/roles_setup), отключённое админом недоступно никому;
  * ведущий стола — кнопка «🎭 Роли» в настройках стола;
  * админ группы — команда /roles в группе.
"""
import html
import random

from telegram import InlineKeyboardButton as Btn, InlineKeyboardMarkup as Kb, Update
from telegram.constants import ChatType
from telegram.ext import ContextTypes

from . import config as C, db
from .core import NEW_ROLES, ROLE_ORDER, TABLES, TOGGLE_ROLES, bot_roles_off, composition, make_roles
from .i18n import _ as T, tr
from .net import edit_q, qa, safe_send

NIGHT_NEW = {"lawyer", "hobo", "tracker"}

# ================================================================ тексты
T("role_lawyer", "💼 Адвокат", "💼 Lawyer", "💼 Փաստաբան")
T("role_hobo", "🧥 Бомж", "🧥 Hobo", "🧥 Թափառաշրջիկ")
T("role_tracker", "👣 Сыщик", "👣 Tracker", "👣 Խուզարկու")
T("role_lucky", "🍀 Счастливчик", "🍀 Lucky", "🍀 Բախտավոր")
T("role_bomber", "💣 Подрывник", "💣 Bomber", "💣 Պայթեցնող")

T("hint_lawyer",
  "Ты в команде мафии, но не убиваешь. Каждую ночь берёшь одного игрока под защиту: если этой ночью "
  "комиссар проверит его — увидит «не мафия». Сам ты для комиссара — мафия, так что прикрывай и себя "
  "словами днём. Ночью можешь переписываться с мафией.",
  "You are on the mafia team, but you don't kill. Every night you defend one player: if the sheriff "
  "checks them that night, they look «not mafia». To the sheriff you yourself are mafia. "
  "You can chat with the mafia at night.",
  "Դու մաֆիայի թիմում ես, բայց չես սպանում։ Ամեն գիշեր մեկ խաղացողի պաշտպանության տակ ես վերցնում․ "
  "եթե այդ գիշեր կոմիսարը նրան ստուգի՝ կտեսնի «ոչ մաֆիա»։ Կոմիսարի համար դու ինքդ մաֆիա ես։ "
  "Գիշերը կարող ես գրել մաֆիայի հետ։")
T("hint_hobo",
  "Ты играешь за город. Каждую ночь ночуешь у одного игрока и утром узнаёшь, кто к нему приходил "
  "(имена, без ролей). Застал убийцу — расскажи городу.",
  "You play for the town. Every night you sleep at someone's door and in the morning you learn who "
  "visited them (names, no roles). Saw the killer? Tell the town.",
  "Դու խաղում ես քաղաքի կողմից։ Ամեն գիշեր մնում ես մեկ խաղացողի դռան մոտ և առավոտյան իմանում, "
  "ով է նրա մոտ եկել (անուններ, առանց դերերի)։")
T("hint_tracker",
  "Ты играешь за город. Каждую ночь следишь за одним игроком и утром узнаёшь, к кому он ходил.",
  "You play for the town. Every night you follow one player and in the morning learn whom they visited.",
  "Դու խաղում ես քաղաքի կողմից։ Ամեն գիշեր հետևում ես մեկ խաղացողի և առավոտյան իմանում, ում մոտ է նա գնացել։")
T("hint_lucky",
  "Ты играешь за город. Тебе везёт: первое ночное нападение за партию тебя не убьёт. Ночью ты спишь.",
  "You play for the town. You're lucky: the first night attack in a game won't kill you. You sleep at night.",
  "Դու խաղում ես քաղաքի կողմից։ Քո բախտը բերում է․ խաղի առաջին գիշերային հարձակումը քեզ չի սպանի։")
T("hint_bomber",
  "Ты играешь за город. Если тебя убьют ночью — ты подорвёшь одного из тех, кто на тебя напал. "
  "Ночью ты спишь.",
  "You play for the town. If you are killed at night you blow up one of your attackers. You sleep at night.",
  "Դու խաղում ես քաղաքի կողմից։ Եթե քեզ գիշերը սպանեն՝ կպայթեցնես հարձակվողներից մեկին։")

T("prompt_lawyer", "💼 Кого берёшь под защиту от проверки комиссара?",
  "💼 Whom do you defend from the sheriff's check?", "💼 Ում ես պաշտպանում կոմիսարի ստուգումից՝")
T("prompt_hobo", "🧥 У чьей двери ночуешь?", "🧥 At whose door do you sleep?", "🧥 Ում դռան մոտ ես գիշերում՝")
T("prompt_tracker", "👣 За кем следишь?", "👣 Whom do you follow?", "👣 Ում ես հետևում՝")

T("g_act_lawyer", "💼 Адвокат готовит защиту…", "💼 The lawyer prepares a defence…", "💼 Փաստաբանը պաշտպանություն է պատրաստում…")
T("g_act_hobo", "🧥 Бомж устроился у чьей-то двери…", "🧥 The hobo settled at someone's door…", "🧥 Թափառաշրջիկը տեղավորվեց ինչ-որ մեկի դռան մոտ…")
T("g_act_tracker", "👣 Сыщик вышел на след…", "👣 The tracker picked up a trail…", "👣 Խուզարկուն հետք գտավ…")

T("hobo_saw", "🧥 Ночью к {target} приходили: {names}", "🧥 Last night {target} was visited by: {names}",
  "🧥 Գիշերը {target}-ի մոտ եկել էին՝ {names}")
T("hobo_nobody", "🧥 Ночью к {target} никто не приходил.", "🧥 Nobody visited {target} last night.",
  "🧥 Գիշերը {target}-ի մոտ ոչ ոք չի եկել։")
T("tracker_saw", "👣 {target} этой ночью ходил к {name}.", "👣 {target} visited {name} last night.",
  "👣 {target}-ը այս գիշեր գնացել էր {name}-ի մոտ։")
T("tracker_nobody", "👣 {target} этой ночью никуда не выходил.", "👣 {target} stayed home last night.",
  "👣 {target}-ը այս գիշեր ոչ մի տեղ չի գնացել։")
T("lucky_saved", "🍀 На тебя напали этой ночью, но удача спасла! Второй раз не повезёт.",
  "🍀 You were attacked tonight, but luck saved you! It won't happen twice.",
  "🍀 Այս գիշեր քեզ վրա հարձակվեցին, բայց բախտը փրկեց։ Երկրորդ անգամ չի ստացվի։")
T("bomber_boom", "💣 {name} был подрывником — и забрал с собой {killer}!",
  "💣 {name} was the bomber — and took {killer} down too!",
  "💣 {name}-ը պայթեցնողն էր՝ և իր հետ տարավ {killer}-ին։")
T("lawyer_info", "💼 Адвокат берёт под защиту: {name}", "💼 The lawyer defends: {name}",
  "💼 Փաստաբանը պաշտպանում է՝ {name}")

# ---- настройки ролей
T("rc_head_bot", "🎭 <b>Роли для всех игр бота</b>\n\nНажми на роль, чтобы включить ✅ или выключить ❌. "
  "Выключенная здесь роль не появится ни за одним столом и ни в одной группе.",
  "🎭 <b>Roles for all games of this bot</b>\n\nTap a role to turn it on ✅ or off ❌. "
  "A role turned off here won't appear at any table or in any group.",
  "🎭 <b>Դերերը բոտի բոլոր խաղերի համար</b>\n\nՍեղմիր դերի վրա՝ միացնելու ✅ կամ անջատելու ❌։")
T("rc_head_table", "🎭 <b>Роли за столом #{id}</b>\n\nВключи ✅ или выключи ❌ роли. 🔒 — выключено админом бота.\n"
  "Мирных жителей и мафию выключить нельзя. Выключенная роль города становится мирным жителем.",
  "🎭 <b>Roles at table #{id}</b>\n\nTurn roles on ✅ or off ❌. 🔒 — turned off by the bot admin.\n"
  "Civilians and mafia can't be turned off. A disabled town role becomes a civilian.",
  "🎭 <b>Դերերը #{id} սեղանի շուրջ</b>\n\nՄիացրու ✅ կամ անջատիր ❌ դերերը։ 🔒 — անջատված է բոտի ադմինի կողմից։")
T("rc_head_group", "🎭 <b>Роли в играх этой группы</b>\n\nВключи ✅ или выключи ❌ роли (только админы чата). "
  "🔒 — выключено админом бота.",
  "🎭 <b>Roles in this group's games</b>\n\nTurn roles on ✅ or off ❌ (chat admins only). "
  "🔒 — turned off by the bot admin.",
  "🎭 <b>Դերերը այս խմբի խաղերում</b>\n\nՄիացրու ✅ կամ անջատիր ❌ դերերը (միայն չատի ադմինները)։")
T("rc_preview", "Состав на {n} игроков: {roles}", "Line-up for {n} players: {roles}", "Կազմը {n} խաղացողի համար՝ {roles}")
T("rc_locked", "🔒 Эту роль выключил админ бота", "🔒 The bot admin turned this role off", "🔒 Այս դերը անջատել է բոտի ադմինը")
T("rc_btn", "🎭 Роли в игре", "🎭 Roles in play", "🎭 Դերերը խաղում")
T("rc_back", "⬅️ Назад", "⬅️ Back", "⬅️ Հետ")
T("rc_done", "✅ Готово", "✅ Done", "✅ Պատրաստ է")
T("rc_new", "🆕", "🆕", "🆕")
T("rc_only_admin", "Менять роли могут только админы чата.", "Only chat admins can change roles.",
  "Դերերը կարող են փոխել միայն չատի ադմինները։")


# ================================================================ логика новых ролей в ночи
# Обе версии игры (в личке — game.py, в группах — group.py) вызывают эти функции.
# o — объект партии (Table или GGame): нужны o.roles, o.alive, o.award, o.tr, o.lucky_used.

def lawyer_cover(ch: dict, role: dict, active) -> dict[int, list[int]]:
    """Кого защищают адвокаты этой ночью: цель -> [адвокаты]."""
    cover: dict[int, list[int]] = {}
    for u, tg in ch.items():
        if role.get(u) == "lawyer" and active(u):
            cover.setdefault(tg, []).append(u)
    return cover


def sheriff_sees_mafia(o, tg: int, cover: dict) -> bool:
    """Комиссар видит мафию: мафия и адвокат (дон — чистый). Защита адвоката делает цель чистой."""
    r = o.roles.get(tg)
    if r not in ("mafia", "lawyer"):
        return False
    if tg in cover:
        for lw in cover[tg]:
            o.award(lw, "guard")
        return False
    return True


def lucky_saves(o, victim: int) -> bool:
    """Счастливчик переживает первое нападение за партию."""
    if o.roles.get(victim) == "lucky" and victim not in o.lucky_used:
        o.lucky_used.add(victim)
        return True
    return False


def bomber_takes(o, victim: int, killers: list[int], dead: set[int]) -> int | None:
    """Убитый подрывник забирает с собой одного из живых нападавших."""
    if o.roles.get(victim) != "bomber":
        return None
    pool = [k for k in killers if k in o.alive and k not in dead and k != victim]
    if not pool:
        return None
    k = random.choice(pool)
    if o.roles.get(k) in ("mafia", "don", "lawyer", "maniac"):
        o.award(victim, "kill")
    return k


async def info_roles(app, o, ch: dict, role: dict, active, dead: set[int], name) -> None:
    """Бомж и сыщик получают утром свои сведения. name(uid) -> отображаемое имя."""
    for u, tg in ch.items():
        if u in dead or not active(u):
            continue
        r = role.get(u)
        if r == "hobo":
            visitors = [x for x, t2 in ch.items() if t2 == tg and x != u and active(x)]
            if visitors:
                await safe_send(app, u, o.tr("hobo_saw", target=name(tg), names=", ".join(name(x) for x in visitors)))
                if any(role.get(x) in ("mafia", "don", "maniac") for x in visitors):
                    o.award(u, "find")
            else:
                await safe_send(app, u, o.tr("hobo_nobody", target=name(tg)))
        elif r == "tracker":
            if tg in ch and active(tg) and tg != u:
                await safe_send(app, u, o.tr("tracker_saw", target=name(tg), name=name(ch[tg])))
                if role.get(tg) in ("mafia", "don", "maniac"):
                    o.award(u, "find")
            else:
                await safe_send(app, u, o.tr("tracker_nobody", target=name(tg)))


# ================================================================ экран настроек ролей

def _set_bot_off(s: set[str]):
    db.SETTINGS["roles_off"] = sorted(s)
    db.mark_dirty()


def roles_kb(lang: str, scope: str, key, off: set[str], locked: set[str], back: str | None):
    """scope: b — весь бот, t — стол, g — группа."""
    btns = []
    for r in TOGGLE_ROLES:
        if r in locked:
            mark = "🔒"
        else:
            mark = "❌" if r in off else "✅"
        label = f"{mark} {tr(lang, 'role_' + r)}" + (" 🆕" if r in NEW_ROLES else "")
        btns.append(Btn(label[:40], callback_data=f"rc:{scope}:{key}:{r}"))
    rows = [btns[i:i + 2] for i in range(0, len(btns), 2)]
    if back:
        rows.append([Btn(tr(lang, "rc_back"), callback_data=back)])
    else:
        rows.append([Btn(tr(lang, "rc_done"), callback_data=f"rcx:{scope}:{key}")])
    return Kb(rows)


def preview(lang: str, n: int, mode: str, off: set[str]) -> str:
    roles = make_roles(max(n, C.MIN_PLAYERS), mode, off)
    comp = " · ".join(tr(lang, "role_" + r) + (f" ×{k}" if k > 1 else "") for r, k in composition(roles))
    return tr(lang, "rc_preview", n=max(n, C.MIN_PLAYERS), roles=comp)


def bot_view(lang: str):
    off = bot_roles_off()
    text = tr(lang, "rc_head_bot") + "\n\n" + preview(lang, 12, "classic", off) + "\n" + preview(lang, 20, "classic", off)
    return text, roles_kb(lang, "b", 0, off, set(), None)


def table_view_roles(t, lang: str):
    locked = bot_roles_off()
    off = set(t.roles_off) | locked
    text = tr(lang, "rc_head_table", id=t.id) + "\n\n" + preview(lang, len(t.players), t.mode, off)
    return text, roles_kb(lang, "t", t.id, off, locked, f"rcb:t:{t.id}")


def group_off(chat_id: int) -> set[str]:
    from .group import ginfo
    return set((ginfo(chat_id) or {}).get("roles_off", []))


def group_view(chat_id: int, lang: str):
    locked = bot_roles_off()
    off = group_off(chat_id) | locked
    text = tr(lang, "rc_head_group") + "\n\n" + preview(lang, 12, "classic", off) + "\n" + preview(lang, 20, "classic", off)
    return text, roles_kb(lang, "g", chat_id, off, locked, None)


def _lang(uid: int) -> str:
    return (db.get(uid) or {}).get("lang", "ru")


async def cmd_roles_setup(update: Update, ctx: ContextTypes.DEFAULT_TYPE):
    """/roles_setup — админ бота: какие роли участвуют во всех играх."""
    uid = update.effective_user.id
    if uid not in C.ADMIN_IDS:
        return
    text, kb = bot_view(_lang(uid))
    await update.message.reply_text(text, reply_markup=kb, parse_mode="HTML")


async def cmd_group_roles(update: Update, ctx: ContextTypes.DEFAULT_TYPE):
    """/roles в группе — админы чата выбирают роли."""
    from .group import chat_lang, groups, is_chat_admin
    chat = update.effective_chat
    if chat.type not in (ChatType.GROUP, ChatType.SUPERGROUP):
        return
    lang = chat_lang(chat.id)
    if not await is_chat_admin(ctx.application, chat.id, update.effective_user.id):
        await update.message.reply_text(tr(lang, "rc_only_admin"))
        return
    groups().setdefault(str(chat.id), {"lang": lang, "games": 0})
    text, kb = group_view(chat.id, lang)
    await update.message.reply_text(text, reply_markup=kb, parse_mode="HTML")


async def rc_cb(update: Update, ctx: ContextTypes.DEFAULT_TYPE):
    """rco:t:<tid> — открыть; rc:<scope>:<key>:<role> — переключить; rcb:t:<tid> — назад; rcx — закрыть."""
    q = update.callback_query
    uid = q.from_user.id
    parts = q.data.split(":")
    kind = parts[0]
    scope = parts[1] if len(parts) > 1 else ""
    try:
        key = int(parts[2]) if len(parts) > 2 else 0
    except ValueError:
        await qa(q)
        return
    role = parts[3] if len(parts) > 3 else ""
    lang = _lang(uid)

    if scope == "b":
        if uid not in C.ADMIN_IDS:
            await qa(q)
            return
        if kind == "rcx":
            await qa(q, "✅")
            await edit_q(q, tr(lang, "rc_head_bot").split("\n\n")[0] + " ✅")
            return
        if kind == "rc" and role in TOGGLE_ROLES:
            off = bot_roles_off()
            off.symmetric_difference_update({role})
            _set_bot_off(off)
            await db.flush()
        await qa(q, "✅")
        text, kb = bot_view(lang)
        await edit_q(q, text, kb)
        return

    if scope == "t":
        t = TABLES.get(key)
        if not t or t.phase != "lobby":
            await qa(q, tr(lang, "already_started"), True)
            return
        if uid != t.host_id:
            await qa(q, tr(lang, "tset_only_host"), True)
            return
        if kind == "rcb":
            from .lobby import table_view
            await qa(q)
            t.lobby_msgs[uid] = q.message.message_id
            text, kb = table_view(t, uid)
            await edit_q(q, text, kb)
            return
        if kind == "rc" and role in TOGGLE_ROLES:
            if role in bot_roles_off():
                await qa(q, tr(lang, "rc_locked"), True)
                return
            t.roles_off.symmetric_difference_update({role})
            u = db.get(uid)
            if u is not None:
                prefs = u.setdefault("table_prefs", {})
                prefs["off"] = sorted(t.roles_off)
                db.mark_dirty()
            t.touch()
            from .lobby import refresh_table
            await refresh_table(ctx.application, t, skip=uid)
        await qa(q, "✅" if kind == "rc" else None)
        text, kb = table_view_roles(t, lang)
        await edit_q(q, text, kb)
        return

    if scope == "g":
        from .group import chat_lang, groups, is_chat_admin
        glang = chat_lang(key)
        if not await is_chat_admin(ctx.application, key, uid):
            await qa(q, tr(glang, "rc_only_admin"), True)
            return
        if kind == "rcx":
            await qa(q, "✅")
            text, _ = group_view(key, glang)
            await edit_q(q, text)
            return
        if kind == "rc" and role in TOGGLE_ROLES:
            if role in bot_roles_off():
                await qa(q, tr(glang, "rc_locked"), True)
                return
            gi = groups().setdefault(str(key), {"lang": glang, "games": 0})
            off = set(gi.get("roles_off", []))
            off.symmetric_difference_update({role})
            gi["roles_off"] = sorted(off)
            db.mark_dirty()
            await db.flush()
        await qa(q, "✅")
        text, kb = group_view(key, glang)
        await edit_q(q, text, kb)
        return
    await qa(q)
