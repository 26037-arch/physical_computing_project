from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont

root = Path(__file__).resolve().parent
font_file = "C:/Windows/Fonts/NotoSansKR-VF.ttf"
background = np.array([9, 10, 15])
color = (231, 230, 228)
x0, y0, width, height = 142, 968, 1636, 78
bg = Image.new("RGB", (width, height), tuple(background))


def make_cfop():
    source = Image.open(root / "sub9.png").convert("RGB")
    patched = bg.copy()
    # Keep the rasterized Korean text. Move the two halves equally to fit CFOP.
    patched.paste(source.crop((168, y0, 505, y0 + height)), (168 - 15 - x0, 0))
    patched.paste(source.crop((590, y0, 1754, y0 + height)), (590 + 15 - x0, 0))
    font = ImageFont.truetype(font_file, 42)
    font.set_variation_by_axes([525])
    ImageDraw.Draw(patched).text((548 - x0, 1024 - y0), "CFOP", font=font, fill=color, anchor="ms")
    return patched


def make_cup():
    new = bg.copy()
    font = ImageFont.truetype(font_file, 42)
    font.set_variation_by_axes([500])
    ImageDraw.Draw(new).text((960 - x0, 1024 - y0),
        "돌리는 모터는 단 하나. 기울어진 컵이 큐브 전체를 돌리고,",
        font=font, fill=color, anchor="ms")
    return new


original = np.fromfile(root / "sub.raw", np.uint8).reshape(-1, 22, 480).astype(np.float32)
for name, start, end, stable, image in [
    ("cfop", 152, 381, 270, make_cfop()),
    ("cup", 1149, 1312, 1190, make_cup()),
]:
    dest = root / name
    dest.mkdir(exist_ok=True)
    weight = (original[stable] - 8).clip(0)
    weight = np.where(weight > 70, weight, 0)
    denominator = np.sum(weight * (original[stable] - 8))
    for frame in range(start, end):
        alpha = np.clip(np.sum(weight * (original[frame] - 8)) / denominator, 0, 1)
        if alpha < 0.02:
            alpha = 0
        if alpha > 0.97:
            alpha = 1
        Image.blend(bg, image, alpha).save(dest / f"f{frame}.png", compress_level=1)
