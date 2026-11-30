from pathlib import Path
from subprocess import PIPE, Popen

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont


WIDTH = 1920
HEIGHT = 1080
TOP = 910
BAND = 170
PIXELS = WIDTH * HEIGHT

CUES = [
    (1, 139, 2, False, ('Arduino 하나로 큐브를 섞고, 풀고, 다시 맞춥니다.',)),
    (146, 273, 6, False, ('풀이는 사람이 쓰는 CFOP 방식입니다. 십자, 두 층, 윗면 방향, 윗면 위치. 4단계로 나눠 풉니다.',)),
    (278, 411, 10, True, ('이 큐브는 십자 7수, 두 층 21수, 마지막 공식 2번.', '겹치는 수를 합쳐 모두 53수입니다.')),
    (421, 601, 16, False, ('가장 어려운 건 십자입니다. 7수 안의 경우를 전부 보면 111,207,591가지.',)),
    (608, 1016, 24, True, ('IDA*는 지금까지 쓴 수에 남은 수의 하한을 더해,', '한도를 넘는 가지를 바로 잘라 냅니다.')),
    (1030, 1157, 36, False, ('그래서 실제로 열어 본 건 단 5,797개.',)),
    (1165, 1318, 41, False, ('돌리는 모터는 단 1개. 기울어진 컵이 큐브 전체를 돌리고,',)),
    (1328, 1466, 46, False, ('후드가 위 2개 층을 잡아 고정하고,',)),
    (1635, 1729, 56, False, ('2번 뒤집어 마지막 면을 아래로 보냅니다.',)),
    (1730, 1794, 59, False, ('마지막 1수로 큐브가 완성됩니다.',)),
]


def replacement_glyphs(lines):
    scale = 3
    font = ImageFont.truetype('C:/Windows/Fonts/NotoSansKR-VF.ttf', 42 * scale)
    font.set_variation_by_axes([500])
    mask = Image.new('L', (WIDTH * scale, BAND * scale))
    draw = ImageDraw.Draw(mask)
    rows = (989,) if len(lines) == 1 else (939, 989)
    for line, row in zip(lines, rows, strict=True):
        _, top, _, _ = font.getbbox('가장', anchor='mt')
        draw.text((WIDTH * scale // 2, (row - TOP) * scale - top), line, font=font, fill=255, anchor='mt')
    return np.array(mask.resize((WIDTH, BAND), Image.Resampling.LANCZOS))


def interpolation(mask):
    y, x = np.nonzero(mask)
    left_boundary = np.maximum.accumulate(np.where(mask, -1, np.arange(mask.shape[1])), axis=1)
    right_boundary = np.minimum.accumulate(np.where(mask, mask.shape[1], np.arange(mask.shape[1]))[:, ::-1], axis=1)[:, ::-1]
    left = left_boundary[y, x]
    right = right_boundary[y, x]
    weight = (x - left) / (right - left)
    return y, x, left, right, weight.astype(np.float32)


def restore(plane, indices):
    y, x, left, right, weight = indices
    left_values = plane[y, left].astype(np.float32)
    right_values = plane[y, right].astype(np.float32)
    plane[y, x] = np.rint(left_values + weight * (right_values - left_values)).astype(np.uint8)


def overlay(plane, foreground, points, opacity):
    y, x, coverage = points
    background = plane[y, x].astype(np.float32)
    plane[y, x] = np.rint(background + coverage * opacity * (foreground - background)).astype(np.uint8)


def positions(mask):
    y, x = np.nonzero(mask)
    return y, x, mask[y, x].astype(np.float32) / 255


def mean_chroma(mask):
    return mask.astype(np.uint16).reshape(BAND // 2, 2, WIDTH // 2, 2).sum(axis=(1, 3)) // 4


def prepare_cue(start, end, seconds, two_lines, lines, original):
    ref = np.median(original[seconds * 30:seconds * 30 + 4], axis=0)
    initial_mask = np.zeros(ref.shape, dtype=np.uint8)
    if two_lines:
        initial_mask[25:73, 170:1750] = (ref[25:73, 170:1750] > 30) * 255
        initial_mask[78:125, 850:1070] = (ref[78:125, 850:1070] > 30) * 255
        row, col = np.nonzero((ref[78:125, 850:1070] > 165)[::2, ::2])
        row, col = row * 2 + 78, col * 2 + 850
    else:
        initial_mask[75:126, 130:1790] = (ref[75:126, 130:1790] > 30) * 255
        row, col = np.nonzero((ref[75:126, 130:1790] > 165)[::2, ::2])
        row, col = row * 2 + 75, col * 2 + 130

    mask = np.array(Image.fromarray(initial_mask).filter(ImageFilter.MaxFilter(13))) > 0
    chroma_mask = mask.reshape(BAND // 2, 2, WIDTH // 2, 2).any(axis=(1, 3))
    glyphs = replacement_glyphs(lines)
    alpha = positions(glyphs)
    chroma_alpha = positions(mean_chroma(glyphs))
    bg = np.median(original[start:end + 1, :, :130:4], axis=2)[:, row]
    levels = np.median((original[start:end + 1, row, col] - bg) / (ref[row, col] - bg), axis=1)
    levels = np.where(levels >= 0.96, 1.0, np.maximum(0, levels))
    return (interpolation(mask), interpolation(chroma_mask), alpha, chroma_alpha, levels)


def process(output):
    gray = np.memmap(Path(__file__).with_name('.caption_gray.bin'), dtype=np.uint8, mode='r').reshape(-1, BAND, WIDTH)
    cues = [(cue[0], cue[1], prepare_cue(*cue, original=gray)) for cue in CUES]
    source = Popen([
        'ffmpeg', '-hide_banner', '-loglevel', 'error', '-i', 'cube_robot_v5h_final.mp4',
        '-map', '0:v:0', '-pix_fmt', 'yuv420p', '-f', 'rawvideo', '-',
    ], stdout=PIPE)
    encoder = Popen([
        'ffmpeg', '-hide_banner', '-loglevel', 'error', '-n', '-f', 'rawvideo', '-pix_fmt', 'yuv420p',
        '-s', '1920x1080', '-r', '30', '-i', '-', '-c:v', 'libx264', '-preset', 'medium', '-crf', '15',
        '-color_range', 'tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709',
        '-movflags', '+faststart', str(output),
    ], stdin=PIPE)

    frame_size = PIXELS * 3 // 2
    frame = bytearray(frame_size)
    y_plane = np.frombuffer(frame, dtype=np.uint8, count=PIXELS).reshape(HEIGHT, WIDTH)[TOP:]
    u_plane = np.frombuffer(frame, dtype=np.uint8, count=PIXELS // 4, offset=PIXELS).reshape(HEIGHT // 2, WIDTH // 2)[TOP // 2:]
    v_plane = np.frombuffer(frame, dtype=np.uint8, count=PIXELS // 4, offset=PIXELS * 5 // 4).reshape(HEIGHT // 2, WIDTH // 2)[TOP // 2:]

    with source.stdout, encoder.stdin:
        for index in range(len(gray)):
            if source.stdout.readinto(frame) != frame_size:
                raise RuntimeError(f'Could not read source frame {index}')
            for start, end, (restore_y, restore_uv, new_y, new_uv, levels) in cues:
                if start <= index <= end:
                    opacity = levels[index - start]
                    for plane, repair, glyph, foreground in [(y_plane, restore_y, new_y, 216), (u_plane, restore_uv, new_uv, 128), (v_plane, restore_uv, new_uv, 127)]:
                        restore(plane, repair)
                        overlay(plane, foreground, glyph, opacity)
                    break
            encoder.stdin.write(frame)

    assert source.wait() == 0 and encoder.wait() == 0


if __name__ == '__main__':
    process(Path('cube_robot_v5h_final_subtitles_fixed.mp4'))
