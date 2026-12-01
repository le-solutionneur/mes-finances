"""Génère les icônes de l'application (Pillow). Usage : python tools/make_icons.py"""
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'public' / 'icons'
TOP = (15, 118, 110)      # #0f766e
BOTTOM = (17, 94, 89)     # #115e59
COIN = (255, 255, 255)
FONT_CANDIDATES = [r'C:\Windows\Fonts\segoeuib.ttf', r'C:\Windows\Fonts\arialbd.ttf']


def font(size):
    for path in FONT_CANDIDATES:
        if Path(path).exists():
            return ImageFont.truetype(path, size)
    return ImageFont.load_default()


def draw_icon(size, coin_ratio):
    scale = 4  # supersampling for smooth edges
    s = size * scale
    img = Image.new('RGB', (s, s), TOP)
    px = ImageDraw.Draw(img)
    for y in range(s):  # vertical gradient
        t = y / (s - 1)
        px.line([(0, y), (s, y)], fill=tuple(round(a + (b - a) * t) for a, b in zip(TOP, BOTTOM)))
    d = ImageDraw.Draw(img)
    r = s * coin_ratio / 2
    c = s / 2
    d.ellipse([c - r, c - r, c + r, c + r], fill=COIN)
    d.ellipse([c - r * 0.86, c - r * 0.86, c + r * 0.86, c + r * 0.86], outline=TOP, width=max(2, round(r * 0.05)))
    f = font(round(r * 1.15))
    d.text((c, c + r * 0.04), 'F', font=f, fill=TOP, anchor='mm')
    return img.resize((size, size), Image.LANCZOS)


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    draw_icon(180, 0.62).save(OUT / 'icon-180.png')
    draw_icon(192, 0.62).save(OUT / 'icon-192.png')
    draw_icon(512, 0.62).save(OUT / 'icon-512.png')
    draw_icon(512, 0.52).save(OUT / 'icon-maskable-512.png')  # content inside the 80 % safe zone
    print('Icônes écrites dans', OUT)


if __name__ == '__main__':
    main()
