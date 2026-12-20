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
        self.solo_won: set[int] = set()         # одиночки, уже добившиеся своей цели (шут)
        self.promoted: set[int] = set()         # сержанты, ставшие комиссарами
        self.lucky_used: set[int] = set()       # счастливчики, уже пережившие нападение
        self.roles_off: set[str] = set()        # роли, отключённые ведущим стола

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
        """Вся живая команда мафии (мафия + дон)."""
        return [u for u in self.players if u in self.alive and self.roles.get(u) in MAFIA_TEAM]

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


# ---------------------------------------------------------------- роли и команды
MAFIA_TEAM = {"mafia", "don", "lawyer"}       # команда мафии (адвокат — тоже мафия)
KILLERS = {"mafia", "don"}                    # кто ночью голосует за жертву
SOLO_ROLES = {"maniac", "jester"}             # одиночки: играют сами за себя
# порядок вывода состава / описания ролей
ROLE_ORDER = ("civilian", "mafia", "don", "lawyer", "sheriff", "sergeant", "doctor", "courtesan",
              "bodyguard", "mayor", "hobo", "tracker", "lucky", "bomber", "maniac", "jester")
# роли, которые можно включать/выключать (мирных и мафию выключить нельзя)
TOGGLE_ROLES = ("don", "lawyer", "sheriff", "sergeant", "doctor", "courtesan", "bodyguard", "mayor",
                "hobo", "tracker", "lucky", "bomber", "maniac", "jester")
NEW_ROLES = {"lawyer", "hobo", "tracker", "lucky", "bomber"}


def team_of(role: str) -> str:
    if role in MAFIA_TEAM:
        return "mafia"
    if role in SOLO_ROLES:
        return role
    return "town"


def is_bad(role: str) -> bool:
    """За верный голос против этих ролей город получает очки."""
    return role in MAFIA_TEAM or role == "maniac"


def check_win(t: Table) -> str | None:
    total = len(t.alive)
    if total == 0:
        return "draw"
    m = len(t.mafia_alive())
    k = len(t.alive_with("maniac"))
    if m == 0 and k == 0:
        return "town"
    if m == 0:
        return "maniac" if total <= 2 else None
    if k == 0 and m >= total - m:
        return "mafia"
    return None


# Сбалансированный состав: игроков -> (команда мафии, одиночки, роли города).
# Команда мафии ≈ 27–33% стола (с 13 игроков один из мафии — дон).
# Одиночки: маньяк с 10, шут с 14. Город получает новые роли по мере роста стола,
# мирных жителей всегда не меньше трёх (с 13 игроков), чтобы активные роли могли прятаться.
_T4 = ["sheriff", "doctor", "courtesan", "bodyguard"]
_T13 = _T4 + ["mayor"]
_T15 = _T13 + ["sergeant"]
_T21 = _T15 + ["doctor"]
_T24 = _T21 + ["bodyguard"]
_T27 = _T24 + ["sheriff"]
BALANCE = {
    4: (1, [], ["sheriff"]),
    5: (1, [], ["sheriff", "doctor"]),
    6: (2, [], ["sheriff", "doctor"]),
    7: (2, [], ["sheriff", "doctor"]),
    8: (2, [], ["sheriff", "doctor", "courtesan"]),
    9: (3, [], ["sheriff", "doctor", "courtesan"]),
    10: (3, ["maniac"], ["sheriff", "doctor", "courtesan"]),
    11: (3, ["maniac"], _T4),
    12: (4, ["maniac"], _T4),
    13: (4, ["maniac"], _T13),
    14: (4, ["maniac", "jester"], _T13),
    15: (4, ["maniac", "jester"], _T15),
    16: (5, ["maniac", "jester"], _T15),
    17: (5, ["maniac", "jester"], _T15),
    18: (5, ["maniac", "jester"], _T15),
    19: (6, ["maniac", "jester"], _T15),
    20: (6, ["maniac", "jester"], _T15),
    21: (6, ["maniac", "jester"], _T21),
    22: (7, ["maniac", "jester"], _T21),
    23: (7, ["maniac", "jester"], _T21),
    24: (7, ["maniac", "jester"], _T24),
    25: (8, ["maniac", "jester"], _T24),
    26: (8, ["maniac", "jester"], _T24),
    27: (8, ["maniac", "jester"], _T27),
    28: (9, ["maniac", "jester"], _T27),
    29: (9, ["maniac", "jester"], _T27),
    30: (9, ["maniac", "jester"], _T27),
}
DON_FROM = 13          # с этого размера один из мафии становится доном
MODES = ("classic", "hardcore", "nomaniac")


# Новые роли города: (роль, с какого размера стола). Они занимают места мирных жителей,
# но мирных всегда остаётся не меньше max(2, игроков // 6).
EXTRA_TOWN = (("hobo", 9), ("bomber", 11), ("lucky", 12), ("tracker", 18))
LAWYER_FROM = 16       # с этого размера один из мафии становится адвокатом


def make_roles(n: int, mode: str = "classic", off=()) -> list[str]:
    """classic — таблица BALANCE; hardcore — мафия сильнее; nomaniac — без маньяка (шут остаётся).
    off — отключённые роли: роль города превращается в мирного, дон/адвокат — в обычную мафию."""
    off = set(off or ())
    key = max(min(n, max(BALANCE)), min(BALANCE))
    mafia, solos, town = BALANCE[key]
    solos, town = list(solos), list(town)
    if mode == "hardcore":
        # +1 мафия, если она не побеждает уже после первой ночи; иначе город теряет доктора
        if 2 * (mafia + 1) < n - 1 - len(solos):
            mafia += 1
        elif "doctor" in town:
            town.remove("doctor")
    if mode == "nomaniac":
        solos = [r for r in solos if r != "maniac"]
    team = ["mafia"] * mafia
    if n >= DON_FROM and team and "don" not in off:
        team[0] = "don"
    if n >= LAWYER_FROM and len(team) >= 5 and "lawyer" not in off:
        team[-1] = "lawyer"
    solos = [r for r in solos if r not in off]
    if "sheriff" in off:
        off.add("sergeant")          # без комиссара сержант не нужен
    town = [r for r in town if r not in off]
    civ_min = max(2, n // 6)
    for role, frm in EXTRA_TOWN:
        if role not in off and n >= frm and len(team) + len(solos) + len(town) + 1 <= n - civ_min:
            town.append(role)
    roles = team + solos + town
    roles += ["civilian"] * (n - len(roles))
    return roles[:n]


def first_at(role: str) -> int | None:
    """С какого размера стола роль появляется в классике."""
    for n in sorted(BALANCE):
        if role in make_roles(n):
            return n
    return None


def composition(roles: list[str]) -> list[tuple[str, int]]:
    order = ("mafia", "don", "lawyer", "maniac", "jester", "sheriff", "sergeant", "doctor", "courtesan",
             "bodyguard", "mayor", "hobo", "tracker", "lucky", "bomber", "civilian")
    c = Counter(roles)
    return [(r, c[r]) for r in order if c[r]]


def bot_roles_off() -> set[str]:
    """Роли, отключённые админом бота для всех игр."""
    return set(db.SETTINGS.get("roles_off", []))


def effective_off(local=()) -> set[str]:
    return bot_roles_off() | set(local or ())


from . import roles_extra  # noqa: E402,F401  (тексты и логика новых ролей)
