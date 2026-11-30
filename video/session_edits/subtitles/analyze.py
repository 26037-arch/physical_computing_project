from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont

root = Path(__file__).resolve().parent
frames = np.memmap(root / '.caption_gray.bin', dtype='uint8', mode='r').reshape(-1, 170, 1920)
samples = [2, 6, 10, 16, 24, 36, 41, 46, 50, 56, 59]
labels = []
scores = []
windows = [(0, 145), (140, 278), (274, 417), (415, 605), (601, 1020), (1015, 1162), (1158, 1325), (1317, 1474), (1470, 1634), (1627, 1734), (1725, 1796)]
for seconds, (lo, hi) in zip(samples, windows):
    frame = frames[seconds * 30]
    clip = frame[74:128, 100:1820]
    mask = (clip > 150)[::2, ::2]
    y, x = np.nonzero(mask)
    y = y * 2 + 74
    x = x * 2 + 100
    background = np.median(frame[74:128, :154], axis=1)
    signal = np.array(frames[:, y, x], dtype='float32') - background[y - 74]
    ref = frame[y, x] - background[y - 74]
    score = np.median(signal / ref, axis=1)
    scores.append(score)
    indices = lo + np.flatnonzero(score[lo:hi] > 0.09)
    print(seconds, 'start end', int(indices[0]), int(indices[-1]), 'ramps', np.round(score[indices[0]-1:indices[0]+6], 2), np.round(score[indices[-1]-5:indices[-1]+2], 2))
    for top, bottom in ((15, 74), (74, 131)):
        yy, xx = np.nonzero(frame[top:bottom] > 100)
        if xx.size:
            print('bounds', (xx.min(), yy.min() + 910 + top, xx.max(), yy.max() + 910 + top), 'peak', np.percentile(frame[top:bottom][frame[top:bottom] > 100], [50, 95, 99]))

for i, seconds in enumerate(samples):
    Image.fromarray(frames[seconds * 30]).save(root / f'.caption_sample_{i}.png')

sentence = '가장 어려운 건 십자입니다. 일곱 수 안의 경우를 전부 보면 1억 1천만 가지.'
orig = frames[16 * 30][68:130, :] > 90
arr = Image.new('L', (1920, 62))
nw = []
for fontname in ('NotoSansKR-VF.ttf', 'malgun.ttf', 'malgunbd.ttf', 'NanumBarunGothic.ttf', 'NanumBarunGothicBold.ttf'):
    for size in range(36, 47):
        font = ImageFont.truetype(f'C:/Windows/Fonts/{fontname}', size)
        weights = range(400, 651, 50) if fontname == 'NotoSansKR-VF.ttf' else [0]
        for weight in weights:
            if weight:
                font.set_variation_by_axes([weight])
            for y in range(9, 16):
                dd = ImageDraw.Draw(arr)
                dd.rectangle((0, 0, 1919, 61), fill=0)
                dd.text((960, y), sentence, font=font, fill=235, anchor='mt')
                glyph = np.array(arr) > 80
                score = (orig & glyph).sum() / (orig | glyph).sum()
                nw.append((score, fontname, size, weight, y, font.getlength(sentence)))
print(*sorted(nw, reverse=True)[:20], sep='\n')
