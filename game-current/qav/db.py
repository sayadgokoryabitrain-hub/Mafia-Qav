"""Хранилище: игроки, монеты, VIP, рефералы, промокоды, дневной/недельный топ.

Всё держится в памяти и раз в DB_FLUSH_SECONDS сбрасывается на диск одним файлом
(атомарно, запись — в отдельном потоке, чтобы не тормозить игры).
Старый файл mafia_qav_stats.json автоматически импортируется при первом запуске.
"""
import asyncio
import json
import logging
import math
import os
import random
import string
import time
from datetime import datetime, timedelta

from . import config as C

log = logging.getLogger("mafia_qav.db")

USERS: dict[str, dict] = {}
PROMO: dict[str, dict] = {}
PERIODS: dict[str, dict] = {k: {"key": "", "pts": {}} for k in ("day", "week", "month")}
SETTINGS: dict = {}     # channel (id канала), outbox (неотправленные посты), minted (выпущено карт)
INVOICES: dict[str, dict] = {}   # счета Crypto Pay: invoice_id -> {...}
RAFFLE: dict = {}       # еженедельный розыгрыш: билеты текущей недели, история
CLANS: dict[str, dict] = {}   # кланы: id -> {name, emblem, owner, members, code, trophies, created}
EVENT: dict = {}        # новогодний ивент: done (итоги подведены)
PERIOD_KINDS = ("day", "week", "month")
_dirty = False
_lb_cache: tuple[float, list] = (0.0, [])


def mark_dirty():
    global _dirty
    _dirty = True


# ---------------------------------------------------------------- загрузка / сохранение

def _import_old() -> dict:
    try:
        with open(C.OLD_STATS_FILE, encoding="utf-8") as f:
            data = json.load(f)
    except (OSError, ValueError):
        return {}
    if not isinstance(data, dict):
        return {}
    users = {}
    for k, v in data.items():
        if str(k).isdigit() and isinstance(v, dict):
            users[str(k)] = {
                "name": str(v.get("name", "")), "points": int(v.get("points", 0)),
                "games": int(v.get("games", 0)), "wins": int(v.get("wins", 0)),
                "tasks": dict(v.get("tasks", {})),
            }
    log.info("Импортировано игроков из старого файла рейтинга: %d", len(users))
    return users


BACKUP_DIR = os.path.join(os.path.dirname(os.path.abspath(C.DB_FILE)), "backups")
BACKUP_EVERY = getattr(C, "DB_BACKUP_MINUTES", 30) * 60   # как часто делать резервную копию
BACKUP_KEEP = getattr(C, "DB_BACKUP_KEEP", 100)           # сколько копий хранить
STATE = {"last_save": 0.0, "last_backup": 0.0, "error": "", "loaded_from": ""}


def _read_json(path: str):
    try:
        with open(path, encoding="utf-8") as f:
            data = json.load(f)
        return data if isinstance(data, dict) else None
    except FileNotFoundError:
        return None
    except Exception:
        log.exception("Не удалось прочитать %s", path)
        return None


def _backups() -> list[str]:
    try:
        names = sorted(n for n in os.listdir(BACKUP_DIR) if n.endswith(".json"))
    except OSError:
        return []
    return [os.path.join(BACKUP_DIR, n) for n in reversed(names)]   # новые — первыми


def load():
    """Загружает базу. Никогда не начинает с нуля, если есть хоть одна целая копия:
    основной файл → mafia_qav_data.json.tmp → резервные копии из папки backups/."""
    global USERS, PROMO, PERIODS, SETTINGS, INVOICES, RAFFLE, CLANS, EVENT
    data = None
    candidates = [C.DB_FILE, C.DB_FILE + ".tmp"] + _backups()
    main_exists = os.path.exists(C.DB_FILE)
    for path in candidates:
        d = _read_json(path)
        if d is not None and d.get("users") is not None:
            data = d
            STATE["loaded_from"] = path
            break
    if data is not None and STATE["loaded_from"] != C.DB_FILE:
        log.warning("Основной файл базы %s, загружаю копию: %s",
                    "повреждён" if main_exists else "не найден", STATE["loaded_from"])
        if main_exists:
            try:
                os.replace(C.DB_FILE, C.DB_FILE + f".bad-{int(time.time())}")
            except OSError:
                pass
        mark_dirty()
    if data is None:
        data = {"users": _import_old()}
        STATE["loaded_from"] = "новая база"
        mark_dirty()
    USERS = data.get("users", {})
    PROMO = data.get("promo", {})
    PERIODS = data.get("periods") or {}
    for kind in PERIOD_KINDS:
        PERIODS.setdefault(kind, {"key": "", "pts": {}})
    SETTINGS = data.get("settings") or {}
    SETTINGS.setdefault("channel", None)
    SETTINGS.setdefault("outbox", [])
    SETTINGS.setdefault("minted", {})
    SETTINGS.setdefault("alltime_posted", "")
    INVOICES = data.get("invoices") or {}
    RAFFLE = data.get("raffle") or {}
    RAFFLE.setdefault("next", 1)          # номер следующего билета
    RAFFLE.setdefault("tickets", [])      # [[номер, uid], ...]
    RAFFLE.setdefault("last_slot", "")    # какой розыгрыш уже проведён
    RAFFLE.setdefault("history", [])
    CLANS = data.get("clans") or {}
    EVENT = data.get("event") or {}
    EVENT.setdefault("done", False)


def _write(raw: str):
    """Атомарная запись с проверкой. На Windows файл иногда занят антивирусом/OneDrive —
    тогда несколько попыток, а в крайнем случае запись напрямую."""
    tmp = C.DB_FILE + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        f.write(raw)
        f.flush()
        os.fsync(f.fileno())
    for attempt in range(10):
        try:
            os.replace(tmp, C.DB_FILE)
            break
        except PermissionError:
            time.sleep(0.2)
    else:
        with open(C.DB_FILE, "w", encoding="utf-8") as f:
            f.write(raw)
            f.flush()
            os.fsync(f.fileno())
    STATE["last_save"] = time.time()
    if time.time() - STATE["last_backup"] >= BACKUP_EVERY:
        _backup(raw)


def _backup(raw: str):
    try:
        os.makedirs(BACKUP_DIR, exist_ok=True)
        name = datetime.now(C.TZ).strftime("db_%Y-%m-%d_%H-%M.json")
        with open(os.path.join(BACKUP_DIR, name), "w", encoding="utf-8") as f:
            f.write(raw)
        STATE["last_backup"] = time.time()
        for old in _backups()[BACKUP_KEEP:]:
            try:
                os.remove(old)
            except OSError:
                pass
    except OSError as e:
        log.warning("Не удалось сделать резервную копию: %s", e)


def save_now_sync():
    """Синхронное сохранение — при выходе (Ctrl+C, закрытие окна)."""
    global _dirty
    try:
        _write(_dump())
        _dirty = False
        log.info("База сохранена при выходе (%d игроков)", len(USERS))
    except Exception:
        log.exception("Не удалось сохранить базу при выходе")


def _dump() -> str:
    return json.dumps({
        "version": 3, "users": USERS, "promo": PROMO, "periods": PERIODS,
        "settings": SETTINGS, "invoices": INVOICES, "raffle": RAFFLE,
        "clans": CLANS, "event": EVENT,
    }, ensure_ascii=False)


async def flush():
    global _dirty
    if not _dirty:
        return
    _dirty = False
    try:
        raw = _dump()  # сериализуем в основном потоке — данные не меняются во время дампа
        await asyncio.to_thread(_write, raw)
        STATE["error"] = ""
    except Exception as e:
        _dirty = True
        STATE["error"] = repr(e)
        log.exception("Не удалось сохранить базу! Проверь свободное место на диске и права на папку")


async def flusher():
    while True:
        await asyncio.sleep(min(C.DB_FLUSH_SECONDS, 5))
        try:
            await flush()
        except Exception:
            log.exception("Ошибка сохранения базы")


# ---------------------------------------------------------------- время

def now() -> float:
    return time.time()


def day_key() -> str:
    return datetime.now(C.TZ).strftime("%Y-%m-%d")


def week_key() -> str:
    y, w, _ = datetime.now(C.TZ).isocalendar()
    return f"{y}-W{w:02d}"


def month_key() -> str:
    return datetime.now(C.TZ).strftime("%Y-%m")


def reset_in(kind: str) -> int:
    """Секунд до сброса дневного/недельного/месячного топа."""
    n = datetime.now(C.TZ)
    midnight = (n + timedelta(days=1)).replace(hour=0, minute=0, second=0, microsecond=0)
    if kind == "week":
        midnight = (n + timedelta(days=7 - n.weekday())).replace(hour=0, minute=0, second=0, microsecond=0)
    elif kind == "month":
        first = n.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
        midnight = (first + timedelta(days=32)).replace(day=1)
    return max(0, int((midnight - n).total_seconds()))


# ---------------------------------------------------------------- игроки

def _defaults(name: str) -> dict:
    return {
        "name": name, "points": 0, "games": 0, "wins": 0, "tasks": {},
        "coins": 0, "coins_total": 0, "lang": "ru", "lang_set": False, "joined": now(),
        "tickets": 0, "vip_until": 0.0, "boost_games": 0, "title": "", "titles": [],
        "ref_by": 0, "ref_pending": False, "refs_in": 0, "refs": 0,
        "daily_last": "", "streak": 0, "promos": [], "cday": "", "cday_coins": 0,
        "gems": 0, "gems_total": 0, "cards": {}, "paid_usd": 0.0,
        "snow": 0, "snow_total": 0, "quests": {}, "mg": {}, "clan": "",
    }


def get(uid: int) -> dict | None:
    u = USERS.get(str(uid))
    if u is not None and u.get("v") != 4:
        for k, v in _defaults(u.get("name", "")).items():
            u.setdefault(k, v)
        u["v"] = 4
        mark_dirty()
    return u


def register(uid: int, name: str, lang_guess: str, ref: int = 0) -> tuple[dict, bool, bool]:
    """Регистрация по /start. Возвращает (игрок, новый_ли, начался_ли_триал)."""
    u = get(uid)
    is_new = u is None
    if is_new:
        u = _defaults(name)
        u["lang"] = lang_guess
        u["v"] = 4
        USERS[str(uid)] = u
    u["name"] = name or u["name"]
    trial_started = False
    if "trial_until" not in u:
        u["trial_until"] = now() + C.TRIAL_DAYS * 86400
        trial_started = True
    if is_new and ref and ref != uid:
        r = get(ref)
        if r is not None:
            u["ref_by"] = ref
            u["ref_pending"] = True
            r["refs_in"] += 1
            u["coins"] += C.REF_WELCOME_COINS
            u["coins_total"] += C.REF_WELCOME_COINS
    mark_dirty()
    return u, is_new, trial_started


def ensure(uid: int, name: str) -> dict:
    u = get(uid)
    if u is None:
        u, _, _ = register(uid, name, "ru")
    return u


def fx(u: dict | None) -> dict:
    """Суммарные эффекты коллекционных карт игрока."""
    res = {"pts": 0.0, "coins": 0.0, "vip": False, "armor": False, "vote2": False, "eye": False, "daily": 0}
    if not u:
        return res
    for cid in u.get("cards", {}):
        card = C.COLLECTIBLES.get(cid)
        if not card:
            continue
        for k, v in card["fx"].items():
            if isinstance(v, bool):
                res[k] = res[k] or v
            else:
                res[k] += v
    return res


def is_vip(u: dict) -> bool:
    return u.get("vip_until", 0) > now() or fx(u)["vip"]


def vip_days_left(u: dict) -> int:
    if fx(u)["vip"]:
        return 9999
    return max(0, math.ceil((u.get("vip_until", 0) - now()) / 86400))


def trial_days_left(u: dict) -> int:
    return max(0, math.ceil((u.get("trial_until", 0) - now()) / 86400))


def add_vip_days(u: dict, days: int):
    u["vip_until"] = max(now(), u.get("vip_until", 0)) + days * 86400
    mark_dirty()


def can_create(uid: int) -> str:
    """Чем игрок платит за стол: admin / vip / trial / ticket. Пустая строка — нечем."""
    u = get(uid)
    if uid in C.ADMIN_IDS:
        return "admin"
    if u is None:
        return ""
    if is_vip(u):
        return "vip"
    if trial_days_left(u) > 0:
        return "trial"
    if u["tickets"] > 0:
        return "ticket"
    return ""


def deco(u: dict | None) -> str:
    if not u:
        return ""
    s = "⭐" if is_vip(u) else ""
    clan = CLANS.get(u.get("clan") or "")
    if clan:
        s = clan["emblem"] + s
    best = best_card(u)
    if best:
        s += C.COLLECTIBLES[best]["emoji"]
    t = C.TITLES.get(u.get("title", ""))
    if t:
        s += t[0]
    return s + " " if s else ""


def rank_key(points: int) -> str:
    key = C.RANKS[0][1]
    for need, k in C.RANKS:
        if points >= need:
            key = k
    return key


def apply_reward(u: dict, kind: str, value) -> None:
    if kind == "coins":
        u["coins"] += int(value)
        u["coins_total"] += int(value)
    elif kind == "vip":
        add_vip_days(u, int(value))
    elif kind == "tickets":
        u["tickets"] += int(value)
    elif kind == "boost":
        u["boost_games"] += int(value)
    elif kind == "title":
        if value not in u["titles"]:
            u["titles"].append(value)
    elif kind == "gems":
        u["gems"] += int(value)
        u["gems_total"] += int(value)
    elif kind == "card":
        mint_card(u, str(value))
    elif kind == "snow":
        u["snow"] = u.get("snow", 0) + int(value)
        if int(value) > 0:
            u["snow_total"] = u.get("snow_total", 0) + int(value)
    elif kind == "raffle":
        uid = next((int(k) for k, v in USERS.items() if v is u), 0)
        if uid:
            raffle_issue(uid, int(value))
    mark_dirty()


# ---------------------------------------------------------------- топы

def leaderboard_all() -> list[tuple[str, dict]]:
    global _lb_cache
    ts, board = _lb_cache
    if time.time() - ts > 15:
        board = sorted(USERS.items(), key=lambda kv: (-kv[1]["points"], -kv[1]["wins"], kv[1]["games"]))
        _lb_cache = (time.time(), board)
    return board


def leaderboard_period(kind: str) -> list[tuple[str, int]]:
    return sorted(PERIODS[kind]["pts"].items(), key=lambda kv: -kv[1])


def roll_periods() -> list[dict]:
    """Закрывает прошедшие день/неделю, выдаёт призы. Возвращает события для рассылки."""
    events = []
    vip_days = {"week": C.WEEK_WINNER_VIP_DAYS, "month": C.MONTH_WINNER_VIP_DAYS}
    for kind, keyf, prizes in (
        ("day", day_key, C.PRIZES_DAY), ("week", week_key, C.PRIZES_WEEK), ("month", month_key, C.PRIZES_MONTH),
    ):
        p = PERIODS[kind]
        cur = keyf()
        if p["key"] == cur:
            continue
        old_key, old_pts = p["key"], p["pts"]
        p["key"], p["pts"] = cur, {}
        mark_dirty()
        if not old_key or not old_pts:
            continue
        ranked = sorted(old_pts.items(), key=lambda kv: -kv[1])
        clan_scores = {}
        if kind == "week":
            for k, p in old_pts.items():
                cid = USERS.get(k, {}).get("clan")
                if cid and cid in CLANS:
                    clan_scores[cid] = clan_scores.get(cid, 0) + p
        board = [
            {"uid": int(k), "pts": p, "name": USERS.get(k, {}).get("name", "?")}
            for k, p in ranked[: C.CHANNEL_TOP_SIZE]
        ]
        winners = []
        for i, (uid, pts) in enumerate(ranked[: len(prizes)]):
            u = get(int(uid))
            if not u:
                continue
            vip = vip_days.get(kind, 0) if i == 0 else 0
            apply_reward(u, "coins", prizes[i])
            if vip:
                add_vip_days(u, vip)
            winners.append({"uid": int(uid), "place": i + 1, "pts": pts, "coins": prizes[i], "vip": vip, "name": u["name"]})
        events.append({"kind": kind, "key": old_key, "winners": winners, "board": board, "players": len(old_pts),
                       "clans": clan_scores})
    return events


# ---------------------------------------------------------------- итоги партии

def record_player(uid: int, name: str, pts: int, coin_base: int, won: bool, tasks, raffle_win: int = 0) -> dict:
    """Начисляет очки и монеты за партию. Возвращает {'pts','coins','ref'}."""
    u = ensure(uid, name)
    roll_periods_quiet()
    f = fx(u)
    pts = round(pts * (1 + f["pts"]))
    mult = 1.0 + f["coins"]
    if is_vip(u):
        mult += C.VIP_COIN_BONUS
    if u["boost_games"] > 0:
        mult += C.BOOST_COIN_BONUS
        u["boost_games"] -= 1
    coins = round(coin_base * mult)
    today = day_key()
    if u["cday"] != today:
        u["cday"], u["cday_coins"] = today, 0
    cap = int(C.DAILY_COIN_CAP * (1.5 if is_vip(u) else 1))
    coins = max(0, min(coins, cap - u["cday_coins"]))
    u["cday_coins"] += coins
    u["coins"] += coins
    u["coins_total"] += coins

    u["name"] = name
    u["points"] += pts
    u["games"] += 1
    u["wins"] += 1 if won else 0
    for k, n in tasks.items():
        u["tasks"][k] = u["tasks"].get(k, 0) + n
    for kind in PERIOD_KINDS:
        d = PERIODS[kind]["pts"]
        d[str(uid)] = d.get(str(uid), 0) + pts

    ref_event = None
    if u["ref_pending"] and u["ref_by"]:
        u["ref_pending"] = False
        r = get(u["ref_by"])
        if r is not None:
            r["refs"] += 1
            apply_reward(r, "tickets", C.REF_TICKETS)
            apply_reward(r, "coins", C.REF_COINS)
            ref_event = {
                "referrer": u["ref_by"], "name": name, "tickets": C.REF_TICKETS,
                "coins": C.REF_COINS, "total": r["refs"],
                "milestone": C.REF_MILESTONES.get(r["refs"]),
            }
            if ref_event["milestone"]:
                apply_reward(r, *ref_event["milestone"])
    raffle = raffle_issue(uid, raffle_win) if (won and raffle_win > 0) else []
    mark_dirty()
    return {"pts": pts, "coins": coins, "ref": ref_event, "raffle": raffle}


def roll_periods_quiet():
    """Если сутки сменились прямо во время партии — не теряем очки (призы разошлёт janitor)."""
    global _pending_events
    ev = roll_periods()
    if ev:
        _pending_events.extend(ev)


_pending_events: list[dict] = []


def take_events() -> list[dict]:
    global _pending_events
    ev, _pending_events = _pending_events + roll_periods(), []
    return ev


# ---------------------------------------------------------------- бонус дня

def claim_daily(uid: int) -> dict | None:
    u = get(uid)
    today = day_key()
    if u["daily_last"] == today:
        return None
    yesterday = (datetime.now(C.TZ) - timedelta(days=1)).strftime("%Y-%m-%d")
    u["streak"] = u["streak"] + 1 if u["daily_last"] == yesterday else 1
    u["daily_last"] = today
    coins = C.DAILY_COINS[min(u["streak"], len(C.DAILY_COINS)) - 1] * (2 if is_vip(u) else 1)
    ticket = 1 if u["streak"] % 7 == 0 else 0
    apply_reward(u, "coins", coins)
    if ticket:
        apply_reward(u, "tickets", ticket)
    gems = fx(u)["daily"]
    if gems:
        apply_reward(u, "gems", gems)
    return {"coins": coins, "streak": u["streak"], "ticket": ticket, "gems": gems}


# ---------------------------------------------------------------- промокоды
PROMO_KINDS = ("coins", "vip", "tickets", "boost", "title", "raffle")
GIVE_KINDS = PROMO_KINDS + ("gems", "card", "snow")   # кристаллы и карты — только через /give, не промокодами


def promo_create(code: str, kind: str, value, max_uses: int, days_valid: int, admin: int) -> str:
    code = code.upper()
    PROMO[code] = {
        "kind": kind, "value": value, "max_uses": max_uses, "used": 0, "users": [],
        "expires": now() + days_valid * 86400 if days_valid > 0 else 0,
        "by": admin, "created": now(),
    }
    mark_dirty()
    return code


def random_code(n: int = 8) -> str:
    alphabet = string.ascii_uppercase.replace("O", "").replace("I", "") + "23456789"
    while True:
        code = "".join(random.choice(alphabet) for _ in range(n))
        if code not in PROMO:
            return code


def promo_redeem(uid: int, code: str) -> tuple[str, dict | None]:
    p = PROMO.get(code.strip().upper())
    if not p:
        return "unknown", None
    if p["expires"] and now() > p["expires"]:
        return "expired", None
    if p["max_uses"] and p["used"] >= p["max_uses"]:
        return "used_up", None
    if uid in p["users"]:
        return "already", None
    u = get(uid)
    p["used"] += 1
    p["users"].append(uid)
    u["promos"].append(code.strip().upper())
    apply_reward(u, p["kind"], p["value"])
    return "ok", p


def stats_summary() -> dict:
    t = now()
    return {
        "users": len(USERS),
        "vip": sum(1 for u in USERS.values() if u.get("vip_until", 0) > t),
        "active_today": len(PERIODS["day"]["pts"]),
        "coins": sum(u.get("coins", 0) for u in USERS.values()),
        "promos": len(PROMO),
        "gems": sum(u.get("gems", 0) for u in USERS.values()),
        "paid_usd": round(sum(u.get("paid_usd", 0) for u in USERS.values()), 2),
        "cards": sum(len(u.get("cards", {})) for u in USERS.values()),
    }


# ---------------------------------------------------------------- коллекционные карты

def minted(cid: str) -> int:
    return int(SETTINGS["minted"].get(cid, 0))


def left_of(cid: str) -> int:
    return max(0, C.COLLECTIBLES[cid]["supply"] - minted(cid))


def best_card(u: dict | None) -> str:
    cards = (u or {}).get("cards", {})
    for rarity in C.RARITY_ORDER:
        for cid, card in C.COLLECTIBLES.items():
            if cid in cards and card["rarity"] == rarity:
                return cid
    return ""


def mint_card(u: dict, cid: str) -> int:
    """Выпускает следующую копию карты игроку. Возвращает номер копии или 0 (нет в наличии / уже есть)."""
    if cid not in C.COLLECTIBLES or cid in u["cards"] or left_of(cid) <= 0:
        return 0
    serial = minted(cid) + 1
    SETTINGS["minted"][cid] = serial
    u["cards"][cid] = serial
    mark_dirty()
    return serial


def buy_card(uid: int, cid: str) -> tuple[str, int]:
    """Покупка за кристаллы. Всё синхронно — двойной тап не спишет дважды."""
    u = get(uid)
    card = C.COLLECTIBLES.get(cid)
    if not u or not card:
        return "unknown", 0
    if cid in u["cards"]:
        return "owned", 0
    if left_of(cid) <= 0:
        return "sold_out", 0
    if u["gems"] < card["price"]:
        return "no_gems", 0
    u["gems"] -= card["price"]
    return "ok", mint_card(u, cid)


def owners_of(cid: str) -> list[tuple[int, str, int]]:
    res = [(int(k), u.get("name", "?"), u["cards"][cid]) for k, u in USERS.items() if cid in u.get("cards", {})]
    return sorted(res, key=lambda x: x[2])


# ---------------------------------------------------------------- счета Crypto Pay

def invoice_add(inv_id: int, uid: int, pack: str, gems: int, amount: str, url: str):
    INVOICES[str(inv_id)] = {
        "uid": uid, "pack": pack, "gems": gems, "amount": amount, "url": url,
        "status": "active", "created": now(), "credited": False,
    }
    mark_dirty()


def invoices_active() -> list[str]:
    t = now()
    out = []
    for k, inv in INVOICES.items():
        if inv["status"] == "active" and t - inv["created"] < C.CRYPTO_INVOICE_TTL + 600:
            out.append(k)
        elif inv["status"] == "active":
            inv["status"] = "expired"
            mark_dirty()
    return out


def invoice_paid(inv_id: str) -> dict | None:
    """Зачисляет кристаллы ровно один раз. Возвращает счёт, если зачисление произошло сейчас."""
    inv = INVOICES.get(str(inv_id))
    if not inv or inv["credited"]:
        return None
    inv["status"] = "paid"
    inv["credited"] = True
    inv["paid"] = now()
    u = get(inv["uid"])
    if u is not None:
        apply_reward(u, "gems", inv["gems"])
        try:
            u["paid_usd"] = round(u.get("paid_usd", 0) + float(inv["amount"]), 2)
        except ValueError:
            pass
    mark_dirty()
    return inv


def user_active_invoices(uid: int) -> list[str]:
    return [k for k, inv in INVOICES.items() if inv["uid"] == uid and inv["status"] == "active"]


# ---------------------------------------------------------------- еженедельный розыгрыш

def raffle_issue(uid: int, n: int) -> list[int]:
    """Выдаёт n билетов розыгрыша. Возвращает их номера."""
    nums = []
    for _ in range(max(0, n)):
        num = RAFFLE["next"]
        RAFFLE["next"] += 1
        RAFFLE["tickets"].append([num, uid])
        nums.append(num)
    if nums:
        mark_dirty()
    return nums


def raffle_user_tickets(uid: int) -> list[int]:
    return [num for num, u in RAFFLE["tickets"] if u == uid]


def raffle_draw(prize_count: int, slot: str) -> dict:
    """Честный случайный выбор (secrets). Один игрок — не больше одного приза.
    Билеты после розыгрыша сгорают, нумерация начинается заново."""
    import secrets
    rng = secrets.SystemRandom()
    tickets = list(RAFFLE["tickets"])
    pool = list(tickets)
    winners = []
    for place in range(prize_count):
        if not pool:
            break
        num, uid = rng.choice(pool)
        winners.append({"place": place, "num": num, "uid": uid, "name": USERS.get(str(uid), {}).get("name", "?")})
        pool = [t for t in pool if t[1] != uid]
    res = {
        "slot": slot, "ts": now(), "total": len(tickets),
        "players": len({u for _, u in tickets}), "winners": winners,
    }
    RAFFLE["tickets"] = []
    RAFFLE["next"] = 1
    RAFFLE["last_slot"] = slot
    RAFFLE["history"] = (RAFFLE["history"] + [res])[-30:]
    for w in winners:
        u = get(w["uid"])
        if u is not None:
            u["raffle_wins"] = u.get("raffle_wins", 0) + 1
    mark_dirty()
    return res


# ---------------------------------------------------------------- защита от двух копий бота и сохранение при выходе
_lock_file = None


def acquire_lock() -> bool:
    """Не даёт запустить бота второй раз из той же папки: две копии перезаписывали бы базу друг друга."""
    global _lock_file
    path = os.path.join(os.path.dirname(os.path.abspath(C.DB_FILE)), "bot.lock")
    try:
        _lock_file = open(path, "a+")
        if os.name == "nt":
            import msvcrt
            _lock_file.seek(0)
            msvcrt.locking(_lock_file.fileno(), msvcrt.LK_NBLCK, 1)
        else:
            import fcntl
            fcntl.flock(_lock_file.fileno(), fcntl.LOCK_EX | fcntl.LOCK_NB)
        return True
    except OSError:
        return False


def install_exit_save():
    """Сохраняет базу при любом нормальном выходе и при закрытии окна консоли Windows."""
    import atexit
    atexit.register(save_now_sync)
    if os.name == "nt":
        try:
            import ctypes
            handler_type = ctypes.WINFUNCTYPE(ctypes.c_int, ctypes.c_uint)

            def _handler(event):
                if event in (0, 1, 2, 5, 6):   # Ctrl+C, Ctrl+Break, закрытие окна, выход из системы, выключение
                    save_now_sync()
                return 0

            install_exit_save._h = handler_type(_handler)   # держим ссылку, иначе её съест сборщик мусора
            ctypes.windll.kernel32.SetConsoleCtrlHandler(install_exit_save._h, True)
        except Exception:
            log.debug("SetConsoleCtrlHandler недоступен")
