"""Общее состояние столов и чистая игровая логика."""
import asyncio
import html
import time
from collections import Counter

from . import db
from .i18n import tr

RUNNING = {"starting", "night", "day", "vote"}


class Table:
    def __init__(self, tid: int, host_id: int, host_name: str, host_deco: str, lang: str, paid: str,
                 private: bool = False):
        self.id = tid
        self.private = private      # приватный стол: не виден в лобби, вход по коду/ссылке
        self.code = new_code(tid)   # код для входа и ссылки-приглашения
        self.watchers: set[int] = set()   # админы, наблюдающие за этим столом
        self.reveal_night = True    # открывать роль убитого ночью
        self.reveal_vote = True     # открывать роль казнённого голосованием
        self.mode = "classic"       # состав ролей: classic / hardcore / nomaniac
        self.sheriff_shoot = False  # комиссар может стрелять (со 2-й ночи) вместо проверки
        self.sh_mode: dict[int, str] = {}   # выбор комиссара этой ночью: "check" / "shoot"
        self.last_word: dict[int, float] = {}   # выбывшие, которые ещё могут сказать последнее слово: uid -> дедлайн
        self.lw_event: asyncio.Event | None = None
        self.host_id = host_id
        self.players: dict[int, str] = {host_id: host_name}
        self.deco: dict[int, str] = {host_id: host_deco}
        self.lang = lang
        self.paid = paid            # как оплачен стол: admin / vip / trial / ticket
        self.paid_by = host_id
        self.roles: dict[int, str] = {}
        self.alive: set[int] = set()
        self.phase = "lobby"        # lobby / starting / night / day / vote / ended
        self.open = False
        self.touched = time.time()
        self.lobby_msgs: dict[int, int] = {}
        self.event: asyncio.Event | None = None
        self.cur: dict | None = None
        self.task: asyncio.Task | None = None
        self.round = 0
        self.idle = 0
        self.night_actors: set[int] = set()
        self.acted: set[int] = set()
        self.choice: dict[int, int] = {}
        self.skip: set[int] = set()
        self.votes: dict[int, int] = {}
        self.tasks: dict[int, Counter] = {}
        self.fx: dict[int, dict] = {}          # эффекты коллекционных карт игроков (на момент старта)
        self.armor_used: set[int] = set()       # кто уже потратил «бронь» в этой партии

    def can_shoot(self, uid: int) -> bool:
        return self.sheriff_shoot and self.round >= 2 and self.roles.get(uid) == "sheriff"

    def has(self, uid: int, effect: str) -> bool:
        return bool(self.fx.get(uid, {}).get(effect))

    def tr(self, key: str, **kw) -> str:
        return tr(self.lang, key, **kw)

    def name(self, uid: int) -> str:
        return html.escape(self.deco.get(uid, "") + self.players.get(uid, "?"))

    def label(self, uid: int) -> str:
        return (self.deco.get(uid, "") + self.players.get(uid, "?"))[:30]

    def role_name(self, role: str) -> str:
        return tr(self.lang, f"role_{role}")

    def alive_with(self, role: str) -> list[int]:
        return [u for u in self.players if u in self.alive and self.roles.get(u) == role]

    def mafia_alive(self) -> list[int]:
        return self.alive_with("mafia")

    def award(self, uid: int, task: str):
        self.tasks.setdefault(uid, Counter())[task] += 1

    def touch(self):
        self.touched = time.time()


TABLES: dict[int, Table] = {}
USER_TABLE: dict[int, int] = {}
CODES: dict[str, int] = {}          # код стола -> id стола
WATCH_ALL: set[int] = set()         # админы, которые смотрят все игры сразу
_next_id = 0
_CODE_ABC = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"


def new_code(tid: int) -> str:
    import secrets
    for k in list(CODES):
        if CODES[k] not in TABLES:
            del CODES[k]
    while True:
        code = "".join(secrets.choice(_CODE_ABC) for _ in range(6))
        if code not in CODES:
            CODES[code] = tid
            return code


def find_by_code(code: str) -> "Table | None":
    code = (code or "").strip().upper().replace(" ", "")
    if code.startswith("T_"):
        code = code[2:]
    t = TABLES.get(CODES.get(code, -1))
    return t if t is not None and t.code == code else None


def spectators(t: "Table") -> set[int]:
    return (t.watchers | WATCH_ALL) - set(t.players)


def new_table_id() -> int:
    global _next_id
    _next_id += 1
    return _next_id


def running_games() -> int:
    return sum(1 for t in TABLES.values() if t.phase in RUNNING)


def running_players() -> int:
    return sum(len(t.players) for t in TABLES.values() if t.phase in RUNNING)


def drop_table(t: Table):
    for u in list(t.players):
        if USER_TABLE.get(u) == t.id:
            USER_TABLE.pop(u, None)
    TABLES.pop(t.id, None)
    CODES.pop(t.code, None)


def refund_if_unstarted(t: Table):
    """Билет возвращается, если стол закрылся, так и не начав игру."""
    if t.paid == "ticket" and t.phase == "lobby":
        u = db.get(t.paid_by)
        if u is not None:
            u["tickets"] += 1
            db.mark_dirty()
        t.paid = ""


def team_of(role: str) -> str:
    return role if role in ("mafia", "maniac") else "town"


def check_win(t: Table) -> str | None:
    total = len(t.alive)
    if total == 0:
        return "draw"
    m = len(t.alive_with("mafia"))
    k = len(t.alive_with("maniac"))
    if m == 0 and k == 0:
        return "town"
    if m == 0:
        return "maniac" if total <= 2 else None
    if k == 0 and m >= total - m:
        return "mafia"
    return None


# Сбалансированный состав: игроков -> (мафий, маньяков, роли города)
BALANCE = {
    4: (1, 0, ["sheriff"]),
    5: (1, 0, ["sheriff", "doctor"]),
    6: (2, 0, ["sheriff", "doctor"]),
    7: (2, 0, ["sheriff", "doctor"]),
    8: (2, 0, ["sheriff", "doctor", "courtesan"]),
    9: (3, 0, ["sheriff", "doctor", "courtesan"]),
    10: (3, 1, ["sheriff", "doctor", "courtesan"]),
    11: (3, 1, ["sheriff", "doctor", "courtesan", "bodyguard"]),
    12: (4, 1, ["sheriff", "doctor", "courtesan", "bodyguard"]),
}
MODES = ("classic", "hardcore", "nomaniac")


def make_roles(n: int, mode: str = "classic") -> list[str]:
    """classic — таблица BALANCE; hardcore — мафия сильнее; nomaniac — без маньяка."""
    key = max(min(n, max(BALANCE)), min(BALANCE))
    mafia, maniac, town = BALANCE[key]
    town = list(town)
    if mode == "hardcore":
        # +1 мафия, если она не побеждает уже после первой ночи; иначе город теряет доктора
        if 2 * (mafia + 1) < n - 1 - maniac:
            mafia += 1
        elif "doctor" in town:
            town.remove("doctor")
    if mode == "nomaniac":
        maniac = 0
    roles = ["mafia"] * mafia + ["maniac"] * maniac + town
    roles += ["civilian"] * (n - len(roles))
    return roles[:n]


def composition(roles: list[str]) -> list[tuple[str, int]]:
    order = ("mafia", "maniac", "sheriff", "doctor", "courtesan", "bodyguard", "civilian")
    c = Counter(roles)
    return [(r, c[r]) for r in order if c[r]]
