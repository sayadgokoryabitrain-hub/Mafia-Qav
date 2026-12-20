"""Рисует базовые картинки коллекционных карт в assets/cards/.
Запуск (нужен Pillow):  python tools/make_cards.py"""
import math
import os
import sys

from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "assets", "cards")
FB = os.path.join(ROOT, "assets", "fonts", "DejaVuSans-Bold.ttf")
FR = os.path.join(ROOT, "assets", "fonts", "DejaVuSans.ttf")
W, H = 720, 1000
CX, CY = W // 2, 470

RAR = {
    "legendary": ((255, 196, 64), (90, 50, 0), "LEGENDARY"),
    "epic": ((178, 102, 255), (45, 10, 80), "EPIC"),
    "rare": ((70, 160, 255), (5, 35, 80), "RARE"),
}
CARDS = {
    "godfather": ("GODFATHER", "legendary"),
    "phoenix": ("PHOENIX", "legendary"),
    "crown": ("THE CROWN", "epic"),
    "eye": ("ALL-SEEING EYE", "epic"),
    "vest": ("BULLETPROOF VEST", "rare"),
    "gavel": ("JUDGE'S GAVEL", "rare"),
    "ace": ("ACE IN THE SLEEVE", "rare"),
    "snowstar": ("NEW YEAR STAR", "legendary"),
}


def font(path, size):
    return ImageFont.truetype(path, size)


def background(color, dark):
    img = Image.new("RGB", (W, H), (12, 12, 18))
    px = img.load()
    for y in range(H):
        for x in range(W):
            dx, dy = (x - CX) / W, (y - CY) / H
            r = math.sqrt(dx * dx * 1.6 + dy * dy)
            k = max(0.0, 1 - r * 1.9)
            px[x, y] = tuple(int(12 + (dark[i] - 12) * 0.5 + (color[i] - 12) * 0.35 * k) for i in range(3))
    return img


def glow(img, draw_fn, color, radius=18):
    layer = Image.new("RGBA", img.size, (0, 0, 0, 0))
    draw_fn(ImageDraw.Draw(layer), color + (255,))
    blur = layer.filter(ImageFilter.GaussianBlur(radius))
    img.paste(blur, (0, 0), blur)
    img.paste(layer, (0, 0), layer)


def frame(img, color):
    d = ImageDraw.Draw(img)
    def fr(dd, c):
        dd.rounded_rectangle((22, 22, W - 22, H - 22), 36, outline=c, width=6)
    glow(img, fr, color, 10)
    d.rounded_rectangle((40, 40, W - 40, H - 40), 26, outline=tuple(int(c * 0.55) for c in color), width=2)
    for x, y in ((60, 60), (W - 60, 60), (60, H - 60), (W - 60, H - 60)):
        d.regular_polygon((x, y, 10), 4, rotation=45, fill=color)


# ---------------------------------------------------------------- рисунки
def draw_godfather(d, c):
    # шляпа-федора
    d.ellipse((CX - 210, CY + 40, CX + 210, CY + 120), fill=(25, 25, 30), outline=c, width=5)
    d.polygon([(CX - 130, CY + 70), (CX - 110, CY - 90), (CX - 40, CY - 130), (CX, CY - 100),
               (CX + 40, CY - 130), (CX + 110, CY - 90), (CX + 130, CY + 70)], fill=(30, 30, 36), outline=c)
    d.rectangle((CX - 128, CY + 15, CX + 128, CY + 55), fill=c)
    d.ellipse((CX + 60, CY + 20, CX + 100, CY + 50), fill=(160, 20, 30))   # роза на ленте
    # усы-трость: две свечи-сигары
    d.rounded_rectangle((CX - 60, CY + 170, CX + 120, CY + 190), 8, fill=(120, 70, 30))
    d.rectangle((CX + 120, CY + 170, CX + 140, CY + 190), fill=(255, 120, 40))


def draw_phoenix(d, c):
    fire = [(255, 80, 20), (255, 140, 30), (255, 210, 80)]
    for i, col in enumerate(fire):
        s = 1 - i * 0.28
        pts = []
        for a in range(0, 361, 6):
            t = math.radians(a)
            r = 150 * s * (1 - 0.55 * math.sin(t) ** 2 * (1 if math.cos(t) < 0 else 0.3))
            x = CX + r * math.sin(t) * 0.75
            y = CY + 60 - r * (1 - math.cos(t)) * 0.95 + 40 * s
            pts.append((x, y))
        d.polygon(pts, fill=col)
    for side in (-1, 1):   # крылья
        wing = [(CX + side * 40, CY + 20)]
        for k in range(6):
            wing.append((CX + side * (90 + k * 30), CY - 140 + k * 35))
            wing.append((CX + side * (70 + k * 30), CY - 100 + k * 35))
        wing.append((CX + side * 60, CY + 80))
        d.polygon(wing, fill=c)


def draw_crown(d, c):
    pts = [(CX - 190, CY + 110), (CX - 210, CY - 120), (CX - 110, CY - 10), (CX, CY - 170),
           (CX + 110, CY - 10), (CX + 210, CY - 120), (CX + 190, CY + 110)]
    d.polygon(pts, fill=c)
    d.rectangle((CX - 190, CY + 90, CX + 190, CY + 150), fill=tuple(int(x * 0.8) for x in c))
    for x, y, col in ((CX - 210, CY - 120, (255, 60, 80)), (CX, CY - 170, (90, 200, 255)),
                      (CX + 210, CY - 120, (80, 255, 140))):
        d.ellipse((x - 22, y - 22, x + 22, y + 22), fill=col, outline=(255, 255, 255), width=3)
    for i, col in enumerate(((255, 60, 80), (90, 200, 255), (80, 255, 140))):
        x = CX - 110 + i * 110
        d.regular_polygon((x, CY + 120, 18), 4, rotation=45, fill=col)


def draw_eye(d, c):
    for a in range(0, 360, 15):   # лучи
        t = math.radians(a)
        d.line((CX + 170 * math.cos(t), CY + 170 * math.sin(t), CX + 230 * math.cos(t), CY + 230 * math.sin(t)),
               fill=c, width=5)
    pts = []
    for i in range(61):
        x = CX - 200 + i * 400 / 60
        y = CY - 110 * math.sin(math.pi * i / 60)
        pts.append((x, y))
    for i in range(61):
        x = CX + 200 - i * 400 / 60
        y = CY + 110 * math.sin(math.pi * i / 60)
        pts.append((x, y))
    d.polygon(pts, fill=(240, 240, 250), outline=c)
    d.ellipse((CX - 85, CY - 85, CX + 85, CY + 85), fill=c)
    d.ellipse((CX - 40, CY - 40, CX + 40, CY + 40), fill=(10, 10, 15))
    d.ellipse((CX - 60, CY - 60, CX - 30, CY - 30), fill=(255, 255, 255))


def draw_vest(d, c):
    pts = [(CX, CY - 190), (CX + 170, CY - 130), (CX + 150, CY + 60), (CX, CY + 200),
           (CX - 150, CY + 60), (CX - 170, CY - 130)]
    d.polygon(pts, fill=(40, 60, 90), outline=c)
    inner = [(CX, CY - 150), (CX + 130, CY - 105), (CX + 115, CY + 45), (CX, CY + 155),
             (CX - 115, CY + 45), (CX - 130, CY - 105)]
    d.polygon(inner, fill=c)
    d.regular_polygon((CX, CY, 70), 5, rotation=0, fill=(255, 255, 255))
    for x, y in ((CX - 60, CY - 70), (CX + 55, CY + 60)):   # следы пуль
        d.ellipse((x - 10, y - 10, x + 10, y + 10), fill=(60, 60, 60), outline=(200, 200, 200), width=2)


def draw_gavel(d, c):
    def rot(pts, ang, ox, oy):
        a = math.radians(ang)
        return [(ox + (x - ox) * math.cos(a) - (y - oy) * math.sin(a),
                 oy + (x - ox) * math.sin(a) + (y - oy) * math.cos(a)) for x, y in pts]
    d.rounded_rectangle((CX - 180, CY + 130, CX + 180, CY + 185), 12, fill=(110, 65, 30), outline=c, width=4)
    handle = [(CX - 15, CY - 60), (CX + 15, CY - 60), (CX + 15, CY + 200), (CX - 15, CY + 200)]
    d.polygon(rot(handle, -40, CX, CY - 60), fill=(150, 90, 40))
    head = [(CX - 120, CY - 110), (CX + 120, CY - 110), (CX + 120, CY - 10), (CX - 120, CY - 10)]
    d.polygon(rot(head, -40, CX, CY - 60), fill=(130, 75, 35), outline=c)
    for off in (-95, 95):
        band = [(CX + off - 10, CY - 112), (CX + off + 10, CY - 112), (CX + off + 10, CY - 8), (CX + off - 10, CY - 8)]
        d.polygon(rot(band, -40, CX, CY - 60), fill=c)


def draw_ace(d, c):
    for i, ang in enumerate((-14, 0)):
        card = Image.new("RGBA", (260, 360), (0, 0, 0, 0))
        cd = ImageDraw.Draw(card)
        cd.rounded_rectangle((0, 0, 259, 359), 22, fill=(245, 245, 245), outline=c, width=6)
        cd.text((30, 20), "A", font=font(FB, 64), fill=(15, 15, 15))
        cd.text((130, 180), "♠", font=font(FB, 190), fill=(15, 15, 15), anchor="mm")
        card = card.rotate(ang, expand=True, resample=Image.BICUBIC)
        d._image.paste(card, (CX - card.width // 2 - 40 + i * 70, CY - card.height // 2), card)


def draw_snowstar(d, c):
    # снежинки на фоне
    for k in range(6):
        a = math.radians(k * 60)
        d.line((CX + 60 * math.cos(a), CY + 60 * math.sin(a), CX + 230 * math.cos(a), CY + 230 * math.sin(a)),
               fill=(200, 230, 255), width=6)
        for r in (120, 180):
            for side in (-1, 1):
                b = a + side * math.radians(35)
                x0, y0 = CX + r * math.cos(a), CY + r * math.sin(a)
                d.line((x0, y0, x0 + 40 * math.cos(b), y0 + 40 * math.sin(b)), fill=(200, 230, 255), width=5)
    # звезда
    pts = []
    for k in range(10):
        r = 150 if k % 2 == 0 else 62
        a = math.radians(-90 + k * 36)
        pts.append((CX + r * math.cos(a), CY + r * math.sin(a)))
    d.polygon(pts, fill=c, outline=(255, 255, 255))
    d.ellipse((CX - 26, CY - 26, CX + 26, CY + 26), fill=(255, 255, 255))
    for x, y in ((CX - 200, CY - 170), (CX + 190, CY - 150), (CX - 170, CY + 170), (CX + 180, CY + 160)):
        d.ellipse((x - 8, y - 8, x + 8, y + 8), fill=(255, 255, 255))


DRAW = {
    "snowstar": draw_snowstar,"godfather": draw_godfather, "phoenix": draw_phoenix, "crown": draw_crown, "eye": draw_eye,
        "vest": draw_vest, "gavel": draw_gavel, "ace": draw_ace}


def make(cid):
    title, rarity = CARDS[cid]
    color, dark, rlabel = RAR[rarity]
    img = background(color, dark)
    frame(img, color)
    d = ImageDraw.Draw(img)
    d.text((CX, 95), "MAFIA QAV · COLLECTION", font=font(FR, 24), fill=(200, 200, 210), anchor="mm")
    def ttl(dd, c):
        dd.text((CX, 160), title, font=font(FB, 52 if len(title) < 14 else 40), fill=c, anchor="mm")
    glow(img, ttl, color, 8)
    layer = Image.new("RGBA", img.size, (0, 0, 0, 0))
    ld = ImageDraw.Draw(layer)
    DRAW[cid](ld, color)
    shadow = layer.filter(ImageFilter.GaussianBlur(22))
    img.paste(shadow, (0, 0), shadow)
    img.paste(layer, (0, 0), layer)
    d = ImageDraw.Draw(img)
    d.line((120, H - 205, W - 120, H - 205), fill=tuple(int(c * 0.6) for c in color), width=2)
    d.rounded_rectangle((CX - 130, H - 72, CX + 130, H - 30), 20, fill=color)
    d.text((CX, H - 51), rlabel, font=font(FB, 26), fill=(15, 15, 15), anchor="mm")
    img.save(os.path.join(OUT, f"{cid}.png"), "PNG", optimize=True)


if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    for cid in (sys.argv[1:] or CARDS):
        make(cid)
        print("ok", cid)
