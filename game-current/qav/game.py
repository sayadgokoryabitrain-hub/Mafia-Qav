"""Ход партии: ночь, день, голосование, итоги. Каждая партия — своя asyncio-задача,
поэтому игры за разными столами не мешают друг другу."""
import asyncio
import logging
import math
import random
from collections import Counter

from telegram import InlineKeyboardButton, InlineKeyboardMarkup
from telegram import InlineKeyboardButton as Btn, InlineKeyboardMarkup as Kb
from telegram.ext import ContextTypes

from . import config as C, db
from .core import (
    KILLERS, MAFIA_TEAM, TABLES, Table, check_win, drop_table, is_bad, running_players, spectators, team_of,
)
from . import roles_extra as RX
from .i18n import LANGS, tr
from .net import broadcast, edit_q, post_news, qa, safe_edit, safe_send

log = logging.getLogger("mafia_qav.game")

NIGHT_ROLES = {"mafia", "don", "maniac", "doctor", "sheriff", "courtesan", "bodyguard", "lawyer", "hobo", "tracker"}
TASK_ICONS = {"kill": "🔪", "save": "💉", "find": "🕵️", "guard": "🛡", "block": "💋", "vote": "🗳"}


async def spect(app, t: Table, text: str, kb=None):
    """Копия события для админов-наблюдателей."""
    watchers = spectators(t)
    if watchers:
        await broadcast(app, watchers, f"👁 <b>#{t.id}</b> · {text}", kb)


def roles_overview(t: Table) -> str:
    return "\n".join(
        f"{t.role_name(t.roles[u])} — {t.name(u)}" + ("" if u in t.alive else " ☠️")
        for u in t.players if u in t.roles
    )


LAST_WORD_SECONDS = getattr(C, "LAST_WORD_SECONDS", 20)   # время на последнее слово


async def last_words(app, t: Table, victims):
    """Выбывшие получают LAST_WORD_SECONDS секунд на одно сообщение или голосовое.
    Игра ждёт, пока все скажут или выйдет время."""
    victims = [v for v in victims if v in t.players]
    if not victims or LAST_WORD_SECONDS <= 0:
        return
    import time as _time
    deadline = _time.time() + LAST_WORD_SECONDS
    t.last_word = {v: deadline for v in victims}
    t.lw_event = asyncio.Event()
    await asyncio.gather(*(safe_send(app, v, t.tr("lw_prompt", s=LAST_WORD_SECONDS)) for v in victims))
    others = [u for u in t.players if u not in victims]
    names = ", ".join(t.name(v) for v in victims)
    await broadcast(app, others, t.tr("lw_wait", names=names, s=LAST_WORD_SECONDS))
    try:
        await asyncio.wait_for(t.lw_event.wait(), timeout=LAST_WORD_SECONDS)
    except asyncio.TimeoutError:
        pass
    silent = list(t.last_word)
    t.last_word = {}
    t.lw_event = None
    for v in silent:
        await safe_send(app, v, t.tr("lw_timeout"), low=True)


def current_tick() -> int:
    """Чем больше людей играет, тем реже обновляем таймеры (экономим запросы к Telegram)."""
    n = running_players()
    return 5 if n <= 80 else 10 if n <= 250 else 20


def target_kb(t: Table, prefix: str, exclude=(), skip: bool = False) -> InlineKeyboardMarkup:
    btns = [
        InlineKeyboardButton(t.label(u), callback_data=f"{prefix}:{u}")
        for u in t.players if u in t.alive and u not in exclude
    ]
    cols = 2 if len(btns) > 10 else 1   # большой стол — две колонки, чтобы список не был бесконечным
    rows = [btns[i:i + cols] for i in range(0, len(btns), cols)]
    if skip:
        rows.append([InlineKeyboardButton(t.tr("btn_nobody"), callback_data=f"{prefix}:0")])
    return InlineKeyboardMarkup(rows)


# ================================================================ таймер-сообщение

def timer_line(t: Table, rem: int) -> str:
    return t.tr("timer", s=rem) if rem > 0 else t.tr("timer_done")


async def refresh_one(app, t: Table, uid: int, low: bool = False):
    cur = t.cur
    if not cur or not cur["msgs"].get(uid):
        return
    rem = max(0, math.ceil(cur["end"] - asyncio.get_running_loop().time()))
    kb = cur["kb_fn"](uid) if (cur["kb_fn"] and rem > 0) else None
    await safe_edit(app, uid, cur["msgs"][uid], cur["text_fn"](uid, rem), kb, low=low)


async def countdown(app, t: Table, seconds: int, text_fn, kb_fn=None):
    """Каждому игроку — одно сообщение, в нём периодически обновляется таймер.
    Этап заканчивается по таймеру или раньше, если кто-то вызвал t.event.set()."""
    loop = asyncio.get_running_loop()
    t.event = asyncio.Event()
    cur = {"msgs": {}, "text_fn": text_fn, "kb_fn": kb_fn, "end": loop.time() + seconds}
    t.cur = cur
    t.open = True

    async def first(uid: int):
        kb = kb_fn(uid) if kb_fn else None
        cur["msgs"][uid] = await safe_send(app, uid, text_fn(uid, seconds), kb)

    await asyncio.gather(*(first(u) for u in t.players))
    cur["end"] = loop.time() + seconds   # время считаем с момента, когда всем доставлено
    while True:
        remaining = cur["end"] - loop.time()
        if remaining <= 0:
            break
        try:
            await asyncio.wait_for(t.event.wait(), timeout=min(current_tick(), remaining))
            break
        except asyncio.TimeoutError:
            await asyncio.gather(*(refresh_one(app, t, u, low=True) for u in t.players))
    t.open = False
    cur["end"] = loop.time()
    await asyncio.gather(*(refresh_one(app, t, u, low=True) for u in t.players))
    t.cur = None


# ================================================================ ночь

def night_exclude(t: Table, uid: int) -> set[int]:
    role = t.roles[uid]
    if role in KILLERS:
        return set(t.mafia_alive())
    if role == "doctor":
        return set()
    return {uid}


def night_text(t: Table, uid: int, rem: int) -> str:
    lines = [t.tr("night_head")]
    if uid not in t.alive:
        lines.append(t.tr("you_out_watch"))
    else:
        role = t.roles[uid]
        if role not in NIGHT_ROLES:
            lines.append(t.tr("sleeping"))
        elif uid in t.acted:
            shot = t.sh_mode.get(uid) == "shoot"
            lines.append(t.tr("shot_made" if shot else "choice_made", name=t.name(t.choice[uid])))
        elif t.can_shoot(uid):
            mode = t.sh_mode.get(uid, "check")
            lines.append(t.tr("prompt_sheriff_shoot") + "\n" + t.tr("sh_mode_now", v=t.tr("sh_" + mode)))
        else:
            lines.append(t.tr(f"prompt_{role}"))
        if role in MAFIA_TEAM:
            mates = ", ".join(t.name(u) for u in t.mafia_alive())
            lines.append(t.tr("mafia_mates", mates=mates))
    lines.append(timer_line(t, rem))
    return "\n".join(lines)


def night_kb(t: Table, uid: int):
    if uid not in t.night_actors or uid in t.acted:
        return None
    kb = target_kb(t, f"n:{t.id}", exclude=night_exclude(t, uid))
    if t.can_shoot(uid) and kb is not None:
        mode = t.sh_mode.get(uid, "check")
        row = [Btn(("✅ " if mode == m else "") + t.tr("sh_" + m), callback_data=f"nm:{t.id}:{m}") for m in ("check", "shoot")]
        kb = Kb([row] + list(kb.inline_keyboard))
    return kb


async def sheriff_mode_cb(update, ctx: ContextTypes.DEFAULT_TYPE):
    """Комиссар переключает: проверить или выстрелить."""
    q = update.callback_query
    uid = q.from_user.id
    try:
        _, tid, mode = q.data.split(":")
        t = TABLES.get(int(tid))
    except ValueError:
        await qa(q)
        return
    if not t or t.phase != "night" or uid in t.acted or not t.can_shoot(uid) or mode not in ("check", "shoot"):
        await qa(q)
        return
    t.sh_mode[uid] = mode
    await qa(q, t.tr("sh_" + mode))
    await refresh_one(ctx.application, t, uid)


def scaled(base: int, t: Table, per_player: int, cap: int) -> int:
    """Чем больше живых за столом, тем больше времени на этап (с 13 игроков)."""
    extra = max(0, len(t.alive) - 12) * per_player
    return min(base + extra, max(base, cap))


async def promote_sergeant(app, t: Table):
    """Если живых комиссаров не осталось — сержант занимает его место."""
    if t.alive_with("sheriff"):
        return
    sg = t.alive_with("sergeant")
    if not sg:
        return
    u = sg[0]
    t.roles[u] = "sheriff"
    t.promoted.add(u)
    await safe_send(app, u, t.tr("sergeant_promoted"))


async def night(app, t: Table) -> bool:
    t.phase = "night"
    t.acted = set()
    t.choice = {}
    t.sh_mode = {}
    t.night_actors = {u for u in t.alive if t.roles[u] in NIGHT_ROLES}
    await countdown(app, t, scaled(C.NIGHT_SECONDS, t, 1, 75), lambda u, r: night_text(t, u, r), lambda u: night_kb(t, u))
    return await resolve_night(app, t)


async def resolve_night(app, t: Table) -> bool:
    ch, role = t.choice, t.roles
    if spectators(t):
        acts = [f"{t.role_name(role[u])} {t.name(u)} {'🔫' if t.sh_mode.get(u) == 'shoot' else '→'} {t.name(tg)}"
                for u, tg in ch.items()]
        await spect(app, t, t.tr("night_head") + "\n" + ("\n".join(acts) or "—"))

    # 1. Любовница: цель теряет ночное действие
    blocked: set[int] = set()
    for u, tg in ch.items():
        if role[u] == "courtesan":
            blocked.add(tg)
            if tg in ch:
                t.award(u, "block")
    for tg in blocked:
        if tg in t.alive and role[tg] in NIGHT_ROLES:
            await safe_send(app, tg, t.tr("blocked_msg"))

    def active(u: int) -> bool:
        return u not in blocked

    # 2. Нападения: мафия (большинством) и маньяк
    attacks: list[tuple[int, list[int]]] = []
    voters = {u: tg for u, tg in ch.items() if role[u] in KILLERS and active(u)}
    if voters:
        # голос дона весит вдвое — он решает спорные ситуации внутри мафии
        weights = Counter()
        for u, tg in voters.items():
            weights[tg] += 2 if role[u] == "don" else 1
        counts = weights.most_common()
        victim = random.choice([x for x, c in counts if c == counts[0][1]])
        attacks.append((victim, [u for u, tg in voters.items() if tg == victim]))
    for u, tg in ch.items():
        if role[u] == "maniac" and active(u):
            attacks.append((tg, [u]))
    shooters = {u for u, tg in ch.items() if role[u] == "sheriff" and t.sh_mode.get(u) == "shoot"}
    for u in shooters:
        if active(u):
            attacks.append((ch[u], [u]))

    # 3. Защита
    healed: dict[int, list[int]] = {}
    for u, tg in ch.items():
        if role[u] == "doctor" and active(u):
            healed.setdefault(tg, []).append(u)
    guards = {u: tg for u, tg in ch.items() if role[u] == "bodyguard" and active(u)}

    dead: set[int] = set()
    guard_dead: set[int] = set()
    booms: list[tuple[int, int]] = []       # (подрывник, кого забрал)
    foiled = False
    rewarded_saves: set[int] = set()
    for victim, killers in attacks:
        if victim in dead:
            continue
        bg = next((b for b, tg in guards.items() if tg == victim and b != victim and b not in dead), None)
        if bg is not None:
            del guards[bg]
            t.award(bg, "guard")
            foiled = True
            if bg in healed:
                if bg not in rewarded_saves:
                    rewarded_saves.add(bg)
                    for d in healed[bg]:
                        t.award(d, "save")
            else:
                dead.add(bg)
                guard_dead.add(bg)
            continue
        if victim in healed:
            foiled = True
            if victim not in rewarded_saves:
                rewarded_saves.add(victim)
                for d in healed[victim]:
                    t.award(d, "save")
            continue
        if t.has(victim, "armor") and victim not in t.armor_used:
            # коллекционная карта: переживает первое нападение за партию
            t.armor_used.add(victim)
            foiled = True
            await safe_send(app, victim, t.tr("armor_saved"))
            continue
        if RX.lucky_saves(t, victim):
            foiled = True
            await safe_send(app, victim, t.tr("lucky_saved"))
            continue
        dead.add(victim)
        boom = RX.bomber_takes(t, victim, killers, dead)
        if boom is not None:
            dead.add(boom)
            booms.append((victim, boom))
        for k in killers:
            if k in shooters:
                if role[victim] in MAFIA_TEAM:
                    t.award(k, "find")
            else:
                t.award(k, "kill")

    # 4. Комиссар (дон выглядит чистым; цель под защитой адвоката — тоже)
    cover = RX.lawyer_cover(ch, role, active)
    for u, tg in ch.items():
        if role[u] == "sheriff" and active(u) and u not in shooters:
            is_mafia = RX.sheriff_sees_mafia(t, tg, cover)
            if is_mafia:
                t.award(u, "find")
            verdict = t.tr("verdict_mafia") if is_mafia else t.tr("verdict_clean")
            msg = t.tr("check_result", name=t.name(tg), verdict=verdict)
            await safe_send(app, u, msg)
            for sg in t.alive_with("sergeant"):   # сержант узнаёт результаты проверок
                if sg not in dead:
                    await safe_send(app, sg, t.tr("sergeant_info", sheriff=t.name(u)) + "\n" + msg)

    # 5. Бомж и сыщик
    await RX.info_roles(app, t, ch, role, active, dead, t.name)

    t.alive -= dead
    await promote_sergeant(app, t)

    lines = [t.tr("morning")]
    for v in sorted(dead, key=lambda x: list(t.players).index(x)):
        hidden = "" if t.reveal_night else "_hidden"
        if v in guard_dead:
            lines.append(t.tr("guard_died" + hidden, name=t.name(v), role=t.role_name(role[v])))
        else:
            lines.append(t.tr("killed" + hidden, name=t.name(v), role=t.role_name(role[v])))
    for b, k in booms:
        lines.append(t.tr("bomber_boom", name=t.name(b), killer=t.name(k)))
    if not dead:
        lines.append(t.tr("foiled_all") if foiled else t.tr("quiet_night"))
    elif foiled:
        lines.append(t.tr("foiled_more"))
    await broadcast(app, t.players, "\n".join(lines))
    if not t.reveal_night and dead:
        lines.append("(" + ", ".join(f"{t.name(v)}: {t.role_name(role[v])}" for v in dead) + ")")
    await spect(app, t, "\n".join(lines))
    await last_words(app, t, sorted(dead, key=lambda x: list(t.players).index(x)))
    return bool(dead)


async def night_cb(update, ctx: ContextTypes.DEFAULT_TYPE):
    q = update.callback_query
    uid = q.from_user.id
    try:
        _, tid, target = q.data.split(":")
        t = TABLES.get(int(tid))
        target = int(target)
    except ValueError:
        await qa(q)
        return
    if not t or t.phase != "night" or not t.open or uid not in t.night_actors or uid in t.acted:
        await qa(q, tr(t.lang, "time_over") if t else None)
        return
    if target not in t.alive or target in night_exclude(t, uid):
        await qa(q, t.tr("cant_pick"))
        return
    # фиксируем выбор до любых await, чтобы двойной тап не сработал дважды
    t.acted.add(uid)
    t.choice[uid] = target
    app = ctx.application
    await qa(q, t.tr("choice_accepted"))
    if t.roles[uid] in MAFIA_TEAM:
        key = "lawyer_info" if t.roles[uid] == "lawyer" else "mate_chose"
        for m in t.mafia_alive():
            if m != uid:
                await safe_send(app, m, t.tr(key, who=t.name(uid), target=t.name(target), name=t.name(target)))
    await refresh_one(app, t, uid)
    if t.night_actors <= t.acted and t.event:
        t.event.set()


# ================================================================ день

def day_text(t: Table, uid: int, rem: int) -> str:
    alive = "\n".join(f"• {t.name(u)}" for u in t.players if u in t.alive)
    lines = [t.tr("day_head", n=t.round), t.tr("alive_list", alive=alive), ""]
    if uid not in t.alive:
        lines.append(t.tr("you_out_watch"))
    else:
        lines.append(t.tr("write_hint"))
        if uid in t.skip:
            lines.append(t.tr("you_ready"))
        lines.append(t.tr("ready_count", a=len(t.skip & t.alive), b=len(t.alive)))
    lines.append(timer_line(t, rem))
    return "\n".join(lines)


def day_kb(t: Table, uid: int):
    if uid not in t.alive or uid in t.skip:
        return None
    return InlineKeyboardMarkup([[InlineKeyboardButton(t.tr("btn_skip"), callback_data=f"skip:{t.id}")]])


async def day(app, t: Table):
    t.phase = "day"
    t.skip = set()
    await countdown(app, t, scaled(C.DAY_SECONDS, t, 5, 180), lambda u, r: day_text(t, u, r), lambda u: day_kb(t, u))


async def skip_cb(update, ctx: ContextTypes.DEFAULT_TYPE):
    q = update.callback_query
    uid = q.from_user.id
    try:
        t = TABLES.get(int(q.data.split(":")[1]))
    except ValueError:
        t = None
    if not t or t.phase != "day" or not t.open or uid not in t.alive:
        await qa(q, t.tr("unavailable") if t else None)
        return
    t.skip.add(uid)
    await qa(q, t.tr("accepted"))
    await refresh_one(ctx.application, t, uid)
    if t.alive <= t.skip and t.event:
        t.event.set()


# ================================================================ голосование

def vote_text(t: Table, uid: int, rem: int) -> str:
    lines = [t.tr("vote_head")]
    if uid not in t.alive:
        lines.append(t.tr("you_out_watch"))
    elif uid in t.votes:
        v = t.votes[uid]
        who = t.tr("nobody") if v == 0 else t.name(v)
        lines.append(t.tr("your_vote", who=who))
    lines.append(t.tr("voted_count", a=len(t.votes), b=len(t.alive)))
    lines.append(timer_line(t, rem))
    return "\n".join(lines)


def vote_kb(t: Table, uid: int):
    if uid not in t.alive:
        return None
    return target_kb(t, f"v:{t.id}", exclude={uid}, skip=True)


async def vote(app, t: Table) -> bool:
    t.phase = "vote"
    t.votes = {}
    await countdown(app, t, scaled(C.VOTE_SECONDS, t, 1, 75), lambda u, r: vote_text(t, u, r), lambda u: vote_kb(t, u))

    nobody = t.tr("nobody")
    # мэр голосует вдвое; коллекционная карта «двойной голос» добавляет ещё один
    weight = {v: 1 + (t.roles.get(v) == "mayor") + bool(t.has(v, "vote2")) for v in t.votes}
    detail = "\n".join(
        f"{t.name(v)} → {nobody if tg == 0 else t.name(tg)}" + (f" (×{weight[v]})" if weight[v] > 1 else "")
        for v, tg in t.votes.items()
    )
    tally = Counter()
    for v, tg in t.votes.items():
        tally[tg] += weight[v]
    top = tally.most_common()
    executed = False
    if not top or top[0][0] == 0 or (len(top) > 1 and top[0][1] == top[1][1]):
        text = t.tr("vote_split")
    else:
        victim = top[0][0]
        t.alive.discard(victim)
        executed = True
        text = t.tr("executed" if t.reveal_vote else "executed_hidden",
                    name=t.name(victim), role=t.role_name(t.roles[victim]))
        if is_bad(t.roles[victim]):
            for voter, tg in t.votes.items():
                if tg == victim and team_of(t.roles[voter]) == "town":
                    t.award(voter, "vote")
        if t.roles[victim] == "jester":
            # шут добился своего: его казнили — личная победа, игра продолжается
            t.solo_won.add(victim)
            text += "\n" + t.tr("jester_won", name=t.name(victim))
    if detail:
        text += "\n\n" + t.tr("votes_hdr") + "\n" + detail
    await broadcast(app, t.players, text)
    await spect(app, t, text)
    if executed:
        await promote_sergeant(app, t)
        await last_words(app, t, [victim])
    return executed


async def vote_cb(update, ctx: ContextTypes.DEFAULT_TYPE):
    q = update.callback_query
    uid = q.from_user.id
    try:
        _, tid, target = q.data.split(":")
        t = TABLES.get(int(tid))
        target = int(target)
    except ValueError:
        await qa(q)
        return
    if not t or t.phase != "vote" or not t.open:
        await qa(q, t.tr("vote_closed") if t else None)
        return
    if uid not in t.alive:
        await qa(q, t.tr("out_no_vote"), True)
        return
    if target != 0 and (target not in t.alive or target == uid):
        await qa(q, t.tr("cant_vote_him"))
        return
    t.votes[uid] = target
    await qa(q, t.tr("vote_accepted"))
    await refresh_one(ctx.application, t, uid)
    if len(t.votes) >= len(t.alive) and t.event:
        t.event.set()


# ================================================================ итоги и цикл

def task_summary(c: Counter) -> str:
    return " ".join(f"{TASK_ICONS[k]}×{n}" for k, n in c.items())


async def finish(app, t: Table, winner: str, reason: str = ""):
    t.phase = "ended"
    t.open = False
    results: dict[int, dict] = {}
    def has_won(u: int) -> bool:
        return u in t.solo_won or (winner != "draw" and team_of(t.roles[u]) == winner)

    for u in t.players:
        won = has_won(u)
        tasks = t.tasks.get(u, Counter())
        pts = C.PLAY_PTS + sum(C.PTS[k] * n for k, n in tasks.items()) + (C.WIN_PTS if won else 0)
        coin_base = C.COIN_PLAY + (C.COIN_WIN if won else 0) + C.COIN_TASK * sum(tasks.values())
        from .raffle import TICKETS_PER_WIN
        results[u] = db.record_player(u, t.players[u], pts, coin_base, won, tasks, TICKETS_PER_WIN)
    drop_table(t)
    # статистика баланса: кто побеждает при каком размере стола и режиме
    bal = db.SETTINGS.setdefault("balance", {}).setdefault(t.mode, {}).setdefault(str(len(t.players)), {})
    bal[winner] = bal.get(winner, 0) + 1
    db.mark_dirty()
    await db.flush()   # итоги партии — сразу на диск

    roles = "\n".join(
        f"{t.role_name(t.roles[u])}" + (f" ({t.role_name('sergeant')})" if u in t.promoted else "")
        + f" — {t.name(u)}" + ("" if u in t.alive else " ☠️")
        for u in t.players
    )
    order = sorted(t.players, key=lambda u: -results[u]["pts"])
    lines = []
    for u in order:
        r = results[u]
        mark = "🏆 " if has_won(u) else "• "
        lines.append(
            f"{mark}{t.name(u)}: <b>+{r['pts']}</b> ⭐ <b>+{r['coins']}</b> 🪙"
            + (f" <b>+{len(r['raffle'])}</b> 🎟" if r.get("raffle") else "")
            + f" {task_summary(t.tasks.get(u, Counter()))}".rstrip()
        )
    text = (
        t.tr(f"win_{winner}") + (f" {reason}" if reason else "")
        + f"\n\n{t.tr('roles_hdr')}\n{roles}\n\n{t.tr('points_hdr')}\n" + "\n".join(lines)
    )
    if C.powered_line(t.lang):
        text += "\n\n" + C.powered_line(t.lang)
    kb = InlineKeyboardMarkup([
        [InlineKeyboardButton(t.tr("btn_to_lobby"), callback_data="lobby")],
        [
            InlineKeyboardButton(t.tr("btn_top"), callback_data="top:all"),
            InlineKeyboardButton(t.tr("btn_me"), callback_data="me"),
        ],
    ])
    await broadcast(app, t.players, text, kb)
    await spect(app, t, text)

    # новогодние квесты
    from .xmas import progress_and_notify
    for u in t.players:
        team = team_of(t.roles[u]) if u in t.roles else ""
        ev = {"games": 1, "wins": 1 if has_won(u) else 0,
              "win_mafia": 1 if (winner == team == "mafia") else 0,
              "win_town": 1 if (winner == team == "town") else 0}
        ev.update(t.tasks.get(u, {}))
        await progress_and_notify(app, u, ev)

    # личное сообщение победителям: номера билетов розыгрыша
    for u, r in results.items():
        if r.get("raffle"):
            lang = (db.get(u) or {}).get("lang", t.lang)
            nums = ", ".join(f"№{n}" for n in r["raffle"])
            await safe_send(app, u, tr(lang, "raffle_got", n=len(r["raffle"]), nums=nums), low=True)

    # уведомления пригласившим
    for r in results.values():
        ev = r["ref"]
        if not ev:
            continue
        ref_u = db.get(ev["referrer"])
        if not ref_u:
            continue
        msg = tr(ref_u["lang"], "ref_done", name=html_name(ev["name"]), tickets=ev["tickets"], coins=ev["coins"])
        if ev["milestone"]:
            msg += "\n" + tr(ref_u["lang"], "ref_milestone", total=ev["total"], reward=reward_text(ref_u["lang"], *ev["milestone"]))
        await safe_send(app, ev["referrer"], msg, low=True)

    mvp = order[0]
    news = (
        f"🎭 <b>{C.BOT_NAME}</b> · #{t.id}\n{t.tr(f'win_{winner}')}\n"
        + t.tr("news_stats", n=len(t.players), r=t.round)
        + "\n" + t.tr("news_mvp", name=t.name(mvp), pts=results[mvp]["pts"])
    )
    if C.POST_GAME_RESULTS:
        await post_news(app, news, t.lang)

    # предложить продолжить за этим же столом
    from .rematch import offer
    await offer(app, t)


def html_name(s: str) -> str:
    import html
    return html.escape(s)


def reward_text(lang: str, kind: str, value) -> str:
    if kind == "card":
        card = C.COLLECTIBLES.get(str(value), {"emoji": "🃏"})
        return tr(lang, "rw_card", v=f"{card['emoji']} {tr(lang, 'cn_' + str(value)) if str(value) in C.COLLECTIBLES else value}")
    if kind == "title":
        emoji = C.TITLES.get(value, ("🏷",))[0]
        return tr(lang, "rw_title", v=f"{emoji} {tr(lang, 'tn_' + str(value))}")
    return tr(lang, f"rw_{kind}", v=value)


async def game_loop(app, t: Table):
    try:
        winner, reason = None, ""
        while winner is None:
            t.round += 1
            died = await night(app, t)
            winner = check_win(t)
            if winner:
                break
            await day(app, t)
            executed = await vote(app, t)
            winner = check_win(t)
            if winner:
                break
            t.idle = 0 if (died or executed) else t.idle + 1
            if t.idle >= C.MAX_IDLE_ROUNDS:
                winner, reason = "draw", t.tr("reason_idle")
            elif t.round >= C.MAX_ROUNDS:
                winner, reason = "draw", t.tr("reason_rounds")
        await finish(app, t, winner, reason)
    except asyncio.CancelledError:
        raise
    except Exception:
        log.exception("Ошибка в игре за столом %s", t.id)
        t.phase = "ended"
        t.open = False
        try:
            await broadcast(app, t.players, t.tr("game_error"))
        finally:
            drop_table(t)
