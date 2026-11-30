from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

out = Path(__file__).resolve().parent / "caption_frames"
out.mkdir(exist_ok=True)
background = Image.new("RGB", (1920, 80), "#0a0b10")
font = ImageFont.truetype("C:/Windows/Fonts/NotoSansKR-VF.ttf", 42)
font.set_variation_by_axes([500])

def caption(message):
    image = background.copy()
    ImageDraw.Draw(image).text((960, 52), message, fill="#ebe9e3", font=font, anchor="ms")
    return image

first = caption("두 번 뒤집어 마지막 면을 아래로 보냅니다.")
last = caption("마지막 한 수로 큐브가 완성됩니다.")
for frame in range(161):
    if frame < 95:
        opacity = min((frame + 1) / 5, (95 - frame) / 5, 1)
        image = first
    else:
        opacity = min((frame - 94) / 5, 1)
        image = last
    Image.blend(background, image, opacity).save(out / f"f{frame:03}.png", compress_level=1)
