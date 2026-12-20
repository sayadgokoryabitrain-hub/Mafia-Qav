"""Картинки коллекционных карт.

Базовые картинки лежат в assets/cards/<id>.png (нарисованы скриптом tools/make_cards.py).
Если установлен Pillow — при выдаче карты бот печатает на ней номер копии и имя владельца
(assets/cards/minted/<id>_<номер>.png). Без Pillow отправляется базовая картинка.
"""
import logging
import os

from . import config as C

log = logging.getLogger("mafia_qav.cards")

ASSETS = os.path.join(C.BASE_DIR, "assets")
CARDS_DIR = os.path.join(ASSETS, "cards")
MINTED_DIR = os.path.join(CARDS_DIR, "minted")
FONT_BOLD = os.path.join(ASSETS, "fonts", "DejaVuSans-Bold.ttf")
FONT = os.path.join(ASSETS, "fonts", "DejaVuSans.ttf")


def base_image(cid: str) -> str | None:
    p = os.path.join(CARDS_DIR, f"{cid}.png")
    return p if os.path.exists(p) else None


def minted_image(cid: str, serial: int, owner: str) -> str | None:
    """Карта с номером копии и владельцем. Возвращает путь к файлу (или базовую картинку)."""
    base = base_image(cid)
    if not base or not serial:
        return base
    out = os.path.join(MINTED_DIR, f"{cid}_{serial}.png")
    if os.path.exists(out):
        return out
    try:
        from PIL import Image, ImageDraw, ImageFont
    except ImportError:
        return base
    try:
        os.makedirs(MINTED_DIR, exist_ok=True)
        img = Image.open(base).convert("RGB")
        d = ImageDraw.Draw(img)
        w, h = img.size
        supply = C.COLLECTIBLES[cid]["supply"]
        f1 = ImageFont.truetype(FONT_BOLD, 44)
        f2 = ImageFont.truetype(FONT, 30)
        num = f"#{serial:03d} / {supply}"
        d.text((w // 2, h - 150), num, font=f1, fill=(255, 255, 255), anchor="mm")
        d.text((w // 2, h - 100), owner[:28], font=f2, fill=(230, 230, 230), anchor="mm")
        img.save(out, "PNG")
        return out
    except Exception:
        log.exception("Не удалось нарисовать карту %s #%s", cid, serial)
        return base
