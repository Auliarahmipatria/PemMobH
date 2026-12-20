"""Generate the Bidly launcher and splash artwork. Requires Pillow."""

from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter


ASSETS = Path(__file__).resolve().parents[1] / "assets" / "images"
SIZE = 2048
SCALE = SIZE / 1024


def box(coords):
    return tuple(round(value * SCALE) for value in coords)


def make_mark():
    mask = Image.new("L", (SIZE, SIZE), 0)
    draw = ImageDraw.Draw(mask)
    draw.rounded_rectangle(box((323, 252, 462, 728)), radius=32 * SCALE, fill=255)
    draw.rounded_rectangle(box((405, 252, 691, 507)), radius=107 * SCALE, fill=255)
    draw.rounded_rectangle(box((405, 476, 718, 728)), radius=110 * SCALE, fill=255)
    draw.rounded_rectangle(box((465, 335, 598, 426)), radius=42 * SCALE, fill=0)
    draw.rounded_rectangle(box((465, 552, 619, 647)), radius=44 * SCALE, fill=0)
    draw.rounded_rectangle(box((320, 757, 720, 790)), radius=16 * SCALE, fill=255)
    return mask


def colored_mark(mask, color):
    image = Image.new("RGBA", mask.size, color)
    image.putalpha(mask)
    return image


def save(image, name, size=1024):
    image.resize((size, size), Image.Resampling.LANCZOS).save(ASSETS / name)


ASSETS.mkdir(parents=True, exist_ok=True)
mark = make_mark()
background = Image.new("RGBA", (SIZE, SIZE))
draw = ImageDraw.Draw(background)
for y in range(SIZE):
    ratio = y / (SIZE - 1)
    draw.line((0, y, SIZE, y), fill=(255, round(130 - 42 * ratio), 0, 255))
shadow = Image.new("L", (SIZE, SIZE), 0)
shadow.paste(mark.filter(ImageFilter.GaussianBlur(18 * SCALE)), (0, round(15 * SCALE)))
shadow = shadow.point(lambda value: round(value * 0.28))
background.alpha_composite(colored_mark(shadow, (113, 39, 0, 255)))
background.alpha_composite(colored_mark(mark, (255, 255, 255, 255)))
save(background.convert("RGB"), "bidly-icon.png")
save(colored_mark(mark, (255, 255, 255, 255)), "bidly-adaptive.png")
save(colored_mark(mark, (255, 255, 255, 255)), "bidly-monochrome.png")
save(colored_mark(mark, (255, 107, 0, 255)), "bidly-splash.png")
save(background.convert("RGB"), "bidly-favicon.png", 48)
