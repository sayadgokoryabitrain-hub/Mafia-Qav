"""Mafia QAV — мафия с видеокамерами (Telegram Mini App + сайт).

Как игрок попадает в игру:
  • в личке с ботом: команда /cup, кнопка «🏆 Mafia QAV» в главном меню и кнопка слева от поля ввода;
  • в группе: команда /cup — бот присылает кнопку, которая открывает стол ЭТОГО чата;
  • в любом чате: набрать @имя_бота и выбрать карточку Mafia QAV (inline-режим, включается в BotFather → /setinline).

Игра (папка mafia_cup рядом с ботом) запускается ВМЕСТЕ с ботом: сервер на Node.js
и, если нет своего домена, бесплатный туннель Cloudflare с https-адресом (tools/cloudflared.exe).
Если сайт не поднялся, бот на /cup отвечает анонсом «скоро».
"""
import asyncio
import hashlib
import json
import logging
import os
import re
import shutil
import socket
import subprocess
import sys
import threading
import urllib.request
from uuid import uuid4

from telegram import (
    InlineKeyboardButton as Btn, InlineKeyboardMarkup as Kb, InlineQueryResultArticle, InputTextMessageContent,
    MenuButtonWebApp, Update, WebAppInfo,
)
from telegram.constants import ParseMode
from telegram.error import TelegramError
from telegram.ext import ContextTypes

from . import config as C, db

log = logging.getLogger("mafia_qav.cup")
BOT = {"username": ""}
STATE = {"tunnel": False, "procs": [], "stopping": False}

T = {
    "ru": {
        "login_ok": "✅ <b>Вход выполнен!</b> Вернись в браузер — игра уже открылась. Или играй прямо здесь 👇",
        "login_fail": "⌛ Ссылка для входа устарела. Нажми «Войти через Telegram» на сайте ещё раз.",
        "login_banned": "⛔ Аккаунт заблокирован модератором.",
        "open_hint": "Жми кнопку — игра откроется прямо здесь, в Telegram 👇",
        "title": "🏆 <b>Mafia QAV</b> — мафия с видеокамерами",
        "about": "Видишь и слышишь всех игроков, ищешь мафию по глазам.\nБалаган, речи по очереди, голосование, ночь — классика.\n🎄 Кубок недели, кланы, Premium.",
        "soon": "🚀 <b>Скоро!</b> Mafia QAV почти готов — следи за новостями в канале.",
        "btn": "🏆 Играть в Mafia QAV",
        "btn_menu": "🏆 Mafia QAV — с камерами",
        "btn_group": "🎥 Сесть за стол этого чата",
        "btn_share": "📨 Позвать друзей",
        "group": "Стол этого чата открыт! Жми кнопку — игра откроется прямо в Telegram. Нужно минимум 4 игрока.",
        "share_text": "Играем в мафию с камерами — заходи!",
        "inline_desc": "Мафия с видеокамерами прямо в Telegram",
        "inline_text": "🏆 <b>Mafia QAV</b> — мафия с видеокамерами!\nЖми кнопку и садись за стол 👇",
    },
    "en": {
        "login_ok": "✅ <b>Logged in!</b> Go back to the browser — the game is open. Or play right here 👇",
        "login_fail": "⌛ The login link has expired. Tap «Log in with Telegram» on the site again.",
        "login_banned": "⛔ The account is banned by a moderator.",
        "open_hint": "Tap the button — the game opens right here in Telegram 👇",
        "title": "🏆 <b>Mafia QAV</b> — Mafia with video cameras",
        "about": "See and hear every player, read the mafia by their eyes.\nFree talk, speeches in turn, voting, night — the classic.\n🎄 Weekly Cup, clans, Premium.",
        "soon": "🚀 <b>Coming soon!</b> Mafia QAV is almost ready — follow the channel.",
        "btn": "🏆 Play Mafia QAV",
        "btn_menu": "🏆 Mafia QAV — with cameras",
        "btn_group": "🎥 Join this chat's table",
        "btn_share": "📨 Invite friends",
        "group": "This chat's table is open! Tap the button — the game opens right in Telegram. At least 4 players.",
        "share_text": "Playing Mafia with cameras — join!",
        "inline_desc": "Mafia with video cameras right in Telegram",
        "inline_text": "🏆 <b>Mafia QAV</b> — Mafia with video cameras!\nTap the button to take a seat 👇",
    },
    "hy": {
        "login_ok": "✅ <b>Մուտքը կատարված է։</b> Վերադարձիր բրաուզեր, խաղն արդեն բացված է։ Կամ խաղա հենց այստեղ 👇",
        "login_fail": "⌛ Մուտքի հղումը հնացել է։ Կայքում կրկին սեղմիր «Մուտք Telegram-ով»։",
        "login_banned": "⛔ Հաշիվը արգելափակված է մոդերատորի կողմից։",
        "open_hint": "Սեղմիր կոճակը, և խաղը կբացվի հենց այստեղ՝ Telegram-ում 👇",
        "title": "🏆 <b>Mafia QAV</b>՝ մաֆիա տեսախցիկներով",
        "about": "Տեսնում և լսում ես բոլոր խաղացողներին, մաֆիային գտնում ես աչքերից։\nԱզատ քննարկում, ելույթներ հերթով, քվեարկություն, գիշեր՝ դասական խաղ։\n🎄 Շաբաթվա գավաթ, կլաններ, Premium։",
        "soon": "🚀 <b>Շուտով։</b> Mafia QAV-ը գրեթե պատրաստ է, հետևեք ալիքի նորություններին։",
        "btn": "🏆 Խաղալ Mafia QAV",
        "btn_menu": "🏆 Mafia QAV՝ տեսախցիկներով",
        "btn_group": "🎥 Նստել այս չատի սեղանի շուրջ",
        "btn_share": "📨 Կանչել ընկերներին",
        "group": "Այս չատի սեղանը բաց է։ Սեղմիր կոճակը, և խաղը կբացվի հենց Telegram-ում։ Պետք է առնվազն 4 խաղացող։",
        "share_text": "Խաղում ենք մաֆիա տեսախցիկներով, միացի՛ր",
        "inline_desc": "Մաֆիա տեսախցիկներով՝ հենց Telegram-ում",
        "inline_text": "🏆 <b>Mafia QAV</b>՝ մաֆիա տեսախցիկներով։\nՍեղմիր կոճակը և նստիր սեղանի շուրջ 👇",
    },
}


def t(lang: str, key: str) -> str:
    return T.get(lang, T["ru"]).get(key) or T["ru"][key]


def lang_of(uid: int, fallback: str = "ru") -> str:
    u = db.get(uid)
    return u["lang"] if u else fallback


def enabled() -> bool:
    return bool(C.CUP_URL) and not C.CHILD_MODE


def direct_app() -> bool:
    """Можно ли открывать Mini App прямой ссылкой t.me/бот?startapp (нужен постоянный домен и
    включённая Main Mini App в BotFather). Иначе ведём через личку с ботом — работает всегда."""
    return C.CUP_MAIN_APP and not STATE["tunnel"]


def link(start: str = "") -> str:
    """Ссылка, открывающая игру из любого чата, в том числе из групп.
    start: "" — просто игра, "g<id>" — стол группы, "t_<id>" — конкретный стол."""
    u = BOT["username"]
    if not direct_app():
        return f"https://t.me/{u}?start=cup{start}"
    if C.CUP_APP_NAME:
        base = f"https://t.me/{u}/{C.CUP_APP_NAME}"
        return f"{base}?startapp={start}" if start else base
    return f"https://t.me/{u}?startapp={start or 'play'}"


def app_url(start: str = "") -> str:
    """Адрес Mini App для web_app-кнопки (в личке) с нужным столом."""
    if start.startswith("g"):
        return f"{C.CUP_URL}/?g={start[1:]}"
    if start.startswith("t_"):
        return f"{C.CUP_URL}/?t={start[2:]}"
    if start.startswith("r_"):   # реферальная ссылка конкурса приглашений
        return f"{C.CUP_URL}/?r={start[2:]}"
    return C.CUP_URL


async def start_payload(update: Update, ctx: ContextTypes.DEFAULT_TYPE, start: str):
    """/start cup..., пришёл по кнопке из группы или по приглашению — даём кнопку, открывающую игру."""
    tg = update.effective_user
    db.ensure(tg.id, tg.full_name)
    lang = lang_of(tg.id)
    if start.startswith("login_"):
        await confirm_web_login(update, start[6:], lang)
        return
    if not enabled():
        await update.effective_message.reply_text(t(lang, "title") + "\n\n" + t(lang, "soon"), parse_mode=ParseMode.HTML)
        return
    kb = Kb([[Btn(t(lang, "btn_group") if start.startswith("g") else t(lang, "btn"), web_app=WebAppInfo(url=app_url(start)))]])
    await update.effective_message.reply_text(t(lang, "title") + "\n\n" + t(lang, "open_hint"),
                                              parse_mode=ParseMode.HTML, reply_markup=kb)


def share_url(lang: str) -> str:
    from urllib.parse import quote
    return f"https://t.me/share/url?url={quote(link('play'))}&text={quote(t(lang, 'share_text'))}"


def menu_row(lang: str):
    """Ряд для главного меню бота (в личке). None — если игра ещё не запущена."""
    if not enabled():
        return None
    return [Btn(t(lang, "btn_menu"), web_app=WebAppInfo(url=C.CUP_URL))]


async def cmd_cup(update: Update, ctx: ContextTypes.DEFAULT_TYPE):
    chat, user = update.effective_chat, update.effective_user
    lang = lang_of(user.id, "ru") if user else "ru"
    text = t(lang, "title") + "\n\n" + t(lang, "about")
    if not enabled():
        await update.effective_message.reply_text(text + "\n\n" + t(lang, "soon"), parse_mode=ParseMode.HTML)
        return
    if chat.type == "private":
        kb = Kb([[Btn(t(lang, "btn"), web_app=WebAppInfo(url=C.CUP_URL))],
                 [Btn(t(lang, "btn_share"), url=share_url(lang))]])
    else:
        # web_app-кнопки в группах не работают — используем ссылку на Mini App со столом этого чата
        text += "\n\n" + t(lang, "group")
        kb = Kb([[Btn(t(lang, "btn_group"), url=link(f"g{abs(chat.id)}"))]])
    await update.effective_message.reply_text(text, parse_mode=ParseMode.HTML, reply_markup=kb)


async def inline_query(update: Update, ctx: ContextTypes.DEFAULT_TYPE):
    q = update.inline_query
    lang = lang_of(q.from_user.id, "ru")
    if enabled():
        content = InputTextMessageContent(t(lang, "inline_text"), parse_mode=ParseMode.HTML)
        kb = Kb([[Btn(t(lang, "btn"), url=link("play"))]])
    else:
        content = InputTextMessageContent(t(lang, "title") + "\n\n" + t(lang, "soon"), parse_mode=ParseMode.HTML)
        kb = None
    result = InlineQueryResultArticle(
        id=str(uuid4()), title="🏆 Mafia QAV", description=t(lang, "inline_desc"),
        input_message_content=content, reply_markup=kb,
    )
    try:
        await q.answer([result], cache_time=60, is_personal=True)
    except TelegramError as e:
        log.warning("inline Mafia QAV: %s", e)


# ---------------------------------------------------------------- вход на сайте через бота
def _post_login(payload: dict) -> dict:
    secret = hashlib.sha256(("mafiacup:" + C.BOT_TOKEN).encode()).hexdigest()
    req = urllib.request.Request(
        f"http://127.0.0.1:{C.CUP_PORT}/api/tg-login", data=json.dumps(payload).encode(),
        headers={"Content-Type": "application/json", "X-Bot-Secret": secret}, method="POST")
    try:
        with urllib.request.urlopen(req, timeout=10) as r:
            return json.loads(r.read().decode() or "{}")
    except urllib.error.HTTPError as e:
        try:
            return json.loads(e.read().decode() or "{}")
        except Exception:
            return {"ok": False, "error": f"http {e.code}"}
    except Exception as e:
        return {"ok": False, "error": str(e)}


async def confirm_web_login(update: Update, code: str, lang: str):
    """/start cuplogin_<код>: игрок нажал «Войти через Telegram» на сайте — подтверждаем его вход."""
    tg = update.effective_user
    res = await asyncio.get_running_loop().run_in_executor(None, _post_login, {
        "code": code, "id": tg.id, "first_name": tg.first_name or "", "last_name": tg.last_name or "",
        "username": tg.username or "",
    })
    if res.get("ok"):
        text = t(lang, "login_ok")
    elif res.get("error") == "banned":
        text = t(lang, "login_banned")
    else:
        text = t(lang, "login_fail")
        log.warning("Mafia QAV: вход на сайте не подтверждён: %s", res)
    kb = Kb([[Btn(t(lang, "btn"), web_app=WebAppInfo(url=C.CUP_URL))]]) if enabled() else None
    await update.effective_message.reply_text(text, parse_mode=ParseMode.HTML, reply_markup=kb)


# ---------------------------------------------------------------- автозапуск игры вместе с ботом
def _creation_flags():
    return subprocess.CREATE_NO_WINDOW if sys.platform == "win32" else 0


def _find_cloudflared() -> str | None:
    for cand in (C.CUP_CLOUDFLARED, os.path.join(C.BASE_DIR, "tools", "cloudflared.exe"),
                 os.path.join(C.BASE_DIR, "tools", "cloudflared")):
        if cand and os.path.isfile(cand):
            return cand
    return shutil.which("cloudflared")


async def _start_tunnel(port: int) -> str | None:
    exe = _find_cloudflared()
    if not exe:
        log.warning("Mafia QAV: нет https-адреса. Положи cloudflared.exe в папку tools "
                    "(скачать: github.com/cloudflare/cloudflared/releases → cloudflared-windows-amd64.exe) "
                    "или впиши свой домен в CUP_URL")
        return None
    p = subprocess.Popen([exe, "tunnel", "--no-autoupdate", "--url", f"http://localhost:{port}"],
                         stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, encoding="utf-8",
                         errors="replace", creationflags=_creation_flags())
    STATE["procs"].append(p)
    found, ev = {}, threading.Event()

    def reader():
        for line in p.stdout:
            m = re.search(r"https://[a-z0-9-]+\.trycloudflare\.com", line)
            if m and "url" not in found:
                found["url"] = m.group(0)
                ev.set()
    threading.Thread(target=reader, daemon=True).start()
    await asyncio.get_running_loop().run_in_executor(None, ev.wait, 45)
    return found.get("url")


def _start_named_tunnel() -> bool:
    """Постоянный туннель Cloudflare на свой домен (токен из cup_tunnel_token.txt)."""
    exe = _find_cloudflared()
    if not exe:
        log.warning("Mafia QAV: нет tools/cloudflared.exe — постоянный адрес не запущен")
        return False
    raw = C.CUP_TUNNEL_TOKEN
    m = re.search(r"eyJ[A-Za-z0-9_\-=]+", raw)   # можно вставить всю команду из Cloudflare — токен найдём сами
    token = m.group(0) if m else raw.split()[-1]
    p = subprocess.Popen([exe, "tunnel", "--no-autoupdate", "run", "--token", token],
                         stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, creationflags=_creation_flags())
    STATE["procs"].append(p)
    return True


def _start_server(port: int, public_url: str) -> bool:
    server = os.path.join(C.BASE_DIR, "mafia_cup", "server", "server.js")
    if not os.path.isfile(server):
        log.warning("Mafia QAV: не найдена папка mafia_cup рядом с ботом")
        return False
    node = shutil.which("node")
    if not node:
        for cand in (os.path.join(C.BASE_DIR, "tools", "node", "node.exe"),
                     os.path.join(os.environ.get("ProgramFiles", r"C:\Program Files"), "nodejs", "node.exe")):
            if os.path.isfile(cand):
                node = cand
                break
    if not node:
        log.warning("Mafia QAV: не установлен Node.js — скачай с nodejs.org (LTS) и перезапусти бота")
        return False
    env = os.environ.copy()
    env.update({
        "BOT_TOKEN": C.BOT_TOKEN, "PORT": str(port), "PUBLIC_URL": public_url or "",
        "APP_LINK_MODE": "direct" if direct_app() else "deeplink", "APP_SHORT_NAME": C.CUP_APP_NAME,
        "ADMIN_TG_IDS": ",".join(str(x) for x in C.ADMIN_IDS),
        # автообновление: заметив новый код в server/, сервер дожидается конца партий и выходит с кодом 75 —
        # сторож ниже сразу запускает его заново, уже с новым кодом
        "AUTO_RESTART": "1",
    })
    if C.CRYPTO_PAY_TOKEN:   # оплата коинов через тот же Crypto Pay, тестовая оплата выключена
        env["CRYPTO_BOT_TOKEN"] = C.CRYPTO_PAY_TOKEN
        env["DEV_PAYMENTS"] = "0"
        if C.CRYPTO_PAY_TESTNET:
            env["CRYPTO_BOT_API"] = "https://testnet-pay.crypt.bot/api"
    def run():
        p = subprocess.Popen([node, server], cwd=os.path.dirname(server), env=env)
        STATE["procs"].append(p)
        return p

    def watch(p):   # сторож: сервер вышел сам (обновление или сбой) — поднимаем заново
        import time as _t
        fails = 0
        while True:
            code = p.wait()
            try:
                STATE["procs"].remove(p)
            except ValueError:
                pass
            if STATE["stopping"]:
                return
            if code == 75:
                log.info("Mafia QAV: сервер перезапускается для обновления")
                fails = 0
            else:
                fails += 1
                log.warning("Mafia QAV: сервер остановился (код %s) — запускаю снова", code)
                _t.sleep(min(30, 2 * fails))   # если падает раз за разом — пауза побольше
            _free_port(port)
            p = run()

    threading.Thread(target=watch, args=(run(),), daemon=True, name="cup-server-watch").start()
    return True


def shutdown():
    STATE["stopping"] = True   # сторож не должен поднимать сервер, когда бот выключается
    for p in list(STATE["procs"]):
        try:
            p.terminate()
        except Exception:
            pass
    STATE["procs"].clear()


def _free_port(port: int):
    """Закрыть программу, которая держит порт игры (старый сервер Mafia QAV)."""
    try:
        if sys.platform == "win32":
            subprocess.run(["powershell", "-NoProfile", "-Command",
                            f"Get-NetTCPConnection -LocalPort {port} -State Listen -ErrorAction SilentlyContinue | "
                            f"ForEach-Object {{ Stop-Process -Id $_.OwningProcess -Force -ErrorAction SilentlyContinue }}"],
                           timeout=20, creationflags=_creation_flags(), capture_output=True)
        else:
            subprocess.run(["fuser", "-k", f"{port}/tcp"], timeout=10, capture_output=True)
    except Exception as e:
        log.warning("Mafia QAV: не удалось освободить порт: %s", e)
    import time as _t
    for _ in range(20):
        if not _port_busy(port):
            return
        _t.sleep(0.25)


def _port_busy(port: int) -> bool:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.settimeout(0.5)
        return s.connect_ex(("127.0.0.1", port)) == 0


async def setup(app):
    """Вызывается при запуске бота: поднимает игру и ставит кнопку «Mafia QAV» в личке."""
    BOT["username"] = app.bot.username
    if C.CHILD_MODE:
        return
    if C.CUP_AUTOSTART and _port_busy(C.CUP_PORT):
        # обычно это старая копия игры, оставшаяся после прошлого запуска бота — закрываем её
        log.warning("Mafia QAV: порт %s занят (старая копия игры?) — закрываю её", C.CUP_PORT)
        await asyncio.get_running_loop().run_in_executor(None, _free_port, C.CUP_PORT)
        if _port_busy(C.CUP_PORT):
            log.error("Mafia QAV: порт %s занят другой программой. Поменяй CUP_PORT в qav/config.py", C.CUP_PORT)
            return
    if C.CUP_AUTOSTART:
        url = C.CUP_URL
        if not url and C.CUP_TUNNEL_TOKEN and C.CUP_DOMAIN and _start_named_tunnel():
            url = C.CUP_URL = f"https://{C.CUP_DOMAIN}"   # постоянный адрес
        if not url:
            url = await _start_tunnel(C.CUP_PORT)
            if url:
                C.CUP_URL = url
                STATE["tunnel"] = True
        _start_server(C.CUP_PORT, url or "")
    if not enabled():
        log.info("Mafia QAV: нет https-адреса — /cup показывает анонс «скоро»")
        return
    if C.CUP_MENU_BUTTON:
        try:
            await app.bot.set_chat_menu_button(menu_button=MenuButtonWebApp(text="Mafia QAV", web_app=WebAppInfo(url=C.CUP_URL)))
        except TelegramError as e:
            log.warning("Mafia QAV: не удалось поставить кнопку меню: %s", e)
    log.info("Mafia QAV запущен: %s%s", C.CUP_URL, " (временный адрес туннеля)" if STATE["tunnel"] else "")
