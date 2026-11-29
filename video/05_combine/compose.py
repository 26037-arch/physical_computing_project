"""Combine the two V5H ending videos into one < 60 s clip with rewritten subtitles.

Timeline (source frames @30 fps):
  A  : 3D      0..139   (title)
  B1 : ending  144..428 (CFOP, brute-force start)      cut 429..440 (static)
  B2 : ending  441..578 (brute-force count)            cut 579..593 (static)
  B3 : ending  594..1115 (IDA*, 5,797)                 cut 1116.. (static hold)
  C  : 3D      1153..END (5,797 collapse -> assembly -> cup/hood/lifter -> credits)
Crossfades: A->B1 10 frames, B3->C 12 frames. Burned-in subtitles are erased
(threshold mask + normalized-convolution fill) and redrawn with connecting words.
"""
import subprocess, sys, numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter

ROOT = 'C:/program code/physical_computing_project/'
SRC = {'3d': ROOT + 'cube_robot_v5h_final_ending_3d.mp4', 'en': ROOT + 'cube_robot_v5h_final_ending.mp4'}
OUT = sys.argv[1] if len(sys.argv) > 1 else ROOT + 'cube_robot_v5h_final_combined.mp4'
PREVIEW = sys.argv[2:]  # optional list of output frame numbers -> png only
W, H, FPS = 1920, 1080, 30
END_3D = 1874

SEGS = [('3d', 0, 132), ('en', 147, 428), ('en', 441, 578), ('en', 594, 1115), ('3d', 1153, END_3D)]
XFADE = {3: 12}
DIP = ('3d', 118, 132)  # 3D title fades to black, then the 2D clip fades in by itself  # overlap (frames) between seg i and seg i+1
FADE_OUT = 15

# burned-in subtitle intervals per source: (first frame, last frame, sample frame)
SUBS_SRC = {
    '3d': [(0, 142, 90), (1028, 1162, 1151), (1164, 1320, 1240), (1328, 1460, 1400), (1465, 1556, 1500),
           (1553, 1675, 1620), (1743, 1810, 1780), (1815, 1895, 1860)],
    'en': [(140, 277, 200), (276, 414, 350), (417, 605, 500), (606, 1021, 800), (1028, 1162, 1100)],
}

# new subtitles: (start s, end s, lines)
SUBS = [
    (0.25, 3.95, ['이 로봇은 Arduino 하나로 큐브를 섞고, 풀고, 다시 맞춥니다.']),
    (4.45, 8.70, ['먼저, 풀이는 사람이 쓰는 CFOP 방식입니다.', '십자, 두 층, 윗면 방향, 윗면 위치. 이렇게 4단계로 나눠 풉니다.']),
    (8.85, 13.30, ['예를 들어 이 큐브는 십자 7수, 두 층 21수, 마지막 공식 2번.', '겹치는 수를 합쳐 모두 53수입니다.']),
    (13.55, 18.70, ['그중 가장 어려운 건 십자 맞추기입니다.', '7수 안의 경우를 전부 보면 무려 111,207,591가지입니다.']),
    (18.95, 32.50, ['하지만 IDA*는 지금까지 쓴 수에 남은 수의 하한을 더해,', '한도를 넘는 가지는 즉시 가지치기(pruning)합니다.']),
    (33.00, 35.85, ['그래서 실제로 방문한 노드는 단 5,797개뿐입니다.']),
    (36.00, 40.85, ['이제 기구를 살펴보면, 돌리는 모터는 단 1개입니다.', '기울어진 컵이 큐브 전체를 돌리고,']),
    (41.40, 45.55, ['그리고 후드가 위 2개 층을 잡아 고정하고,']),
    (45.95, 48.75, ['마지막으로 리프터가 큐브를 넘겨 다음 면을 아래로 보냅니다.']),
    (48.90, 52.70, ['이때 끝에 붙어 있는 경사면은', '뒤집으면서 생긴 오차가 누적되지 않도록 합니다.']),
    (55.25, 57.25, ['이것으로 피지컬 컴퓨팅 프로젝트 소개를 마치겠습니다.']),
    (57.65, 99.00, ['지금까지 시청해 주셔서 감사합니다.']),
]

BAND_Y0, BAND_Y1 = 922, 1052


class Reader:
    def __init__(self, path):
        self.path, self.p, self.next = path, None, None

    def _open(self, n):
        if self.p: self.p.kill()
        t = max(0.0, (n - 0.5) / FPS)
        self.p = subprocess.Popen(['ffmpeg', '-v', 'error', '-ss', f'{t:.4f}', '-i', self.path, '-f', 'rawvideo',
                                   '-pix_fmt', 'rgb24', '-'], stdout=subprocess.PIPE, bufsize=W * H * 3 * 4)
        self.next = n

    def get(self, n):
        if self.p is None or n < self.next or n > self.next + 90:
            self._open(n)
        while self.next <= n:
            b = self.p.stdout.read(W * H * 3)
            if len(b) < W * H * 3:
                raise EOFError(f'{self.path} frame {n}')
            self.next += 1
        return np.frombuffer(b, np.uint8).reshape(H, W, 3).copy()


readers = {k: Reader(v) for k, v in SRC.items()}


def box(a, r):
    """box blur (2D) via cumulative sums, same size output"""
    for ax in (0, 1):
        a = np.swapaxes(a, 0, ax)
        c = np.cumsum(np.pad(a, ((r + 1, r), (0, 0))), axis=0)
        a = (c[2 * r + 1:] - c[:-2 * r - 1]) / (2 * r + 1)
        a = np.swapaxes(a, 0, ax)
    return a


def dilate(m, r):
    out = m.copy()
    for dy in range(-r, r + 1):
        for dx in range(-r, r + 1):
            if dy * dy + dx * dx > r * r: continue
            out |= np.roll(np.roll(m, dy, 0), dx, 1)
    return out


# ---- bounding boxes of burned-in subtitles (from a full-opacity sample frame)
BBOX = {}
for src, lst in SUBS_SRC.items():
    for (a, b, s) in lst:
        g = readers[src].get(s).astype(np.int16).mean(2)[BAND_Y0:BAND_Y1]
        ys, xs = np.nonzero(g > 150)
        # text clusters near the horizontal centre; ignore stray bright pixels far away
        x0, x1 = np.percentile(xs, 0.2), np.percentile(xs, 99.8)
        BBOX[(src, a)] = (int(max(0, x0 - 14)), int(min(W, x1 + 14)),
                          int(BAND_Y0 + max(0, ys.min() - 12)), int(min(H, BAND_Y0 + ys.max() + 12)))
        print('bbox', src, a, BBOX[(src, a)], file=sys.stderr)

# fixed per-subtitle text mask (strokes at full opacity, dilated) -> also removes the faint fade frames
TEMPL = {}
for src, lst in SUBS_SRC.items():
    for (a, b, s) in lst:
        bx0, bx1, by0, by1 = BBOX[(src, a)]
        g = readers[src].get(s).astype(np.float32).mean(2)[by0:by1, bx0:bx1]
        bg = np.median(g); peak = np.percentile(g, 99.7)
        TEMPL[(src, a)] = dilate(g > bg + 0.38 * (peak - bg), 4)


def erase(img, src, n):
    boxes = [BBOX[(src, a)] for (a, b, s) in SUBS_SRC[src] if a <= n <= b]
    if not boxes: return img
    x0 = min(b[0] for b in boxes); x1 = max(b[1] for b in boxes)
    y0 = min(b[2] for b in boxes); y1 = max(b[3] for b in boxes)
    P = 24
    X0, X1, Y0, Y1 = max(0, x0 - P), min(W, x1 + P), max(0, y0 - P), min(H, y1 + P)
    reg = img[Y0:Y1, X0:X1].astype(np.float32)
    g = reg.mean(2)
    inbox = np.zeros(g.shape, bool)
    for (bx0, bx1, by0, by1) in boxes:
        inbox[by0 - Y0:by1 - Y0, bx0 - X0:bx1 - X0] = True
    # local background level (median of the box) -> text = clearly brighter than it
    bg = np.median(g[inbox])
    peak = np.percentile(g[inbox], 99.7)
    thr = bg + max(12.0, 0.38 * (peak - bg))  # text is far brighter than the glass/grid behind it
    m = (g > thr) & inbox
    m = dilate(m, 4) & inbox
    for (a, b, s_) in SUBS_SRC[src]:
        if a <= n <= b:
            bx0, bx1, by0, by1 = BBOX[(src, a)]
            m[by0 - Y0:by1 - Y0, bx0 - X0:bx1 - X0] |= TEMPL[(src, a)]
    if not m.any(): return img
    known = (~m).astype(np.float32)
    fill = np.zeros_like(reg)
    left = m.copy()
    for r in (4, 8, 16, 32):
        kb = box(known, r)
        for c in range(3):
            v = box(reg[:, :, c] * known, r)
            fc = np.where(kb > 1e-3, v / np.maximum(kb, 1e-3), 0)
            fill[:, :, c] = np.where(left, fc, fill[:, :, c])
        left &= ~(kb > 1e-3)
        if not left.any(): break
    soft = box(m.astype(np.float32), 1)[:, :, None]
    soft = np.clip(soft * 1.6, 0, 1)
    reg = reg * (1 - soft) + fill * soft
    img[Y0:Y1, X0:X1] = np.clip(reg + 0.5, 0, 255).astype(np.uint8)
    return img


# ---- timeline
timeline = []  # list of lists of (src, n, weight)
for i, (src, a, b) in enumerate(SEGS):
    frames = [(src, n) for n in range(a, b + 1)]
    ov = XFADE.get(i - 1, 0)
    if ov:
        for k in range(ov):
            w = (k + 1) / (ov + 1)
            prev = timeline[-ov + k]
            timeline[-ov + k] = [(s, n, wt * (1 - w)) for (s, n, wt) in prev] + [(src, frames[k][1], w)]
        frames = frames[ov:]
    timeline += [[(src, n, (max(0.0, (DIP[2] - n) / (DIP[2] - DIP[1])) ** 1.3 if (src == DIP[0] and DIP[1] <= n <= DIP[2] and i == 0) else 1.0))] for (src, n) in frames]
N = len(timeline)
print('total frames', N, 'duration', N / FPS, file=sys.stderr)

# ---- subtitle renderer
FONT = ImageFont.truetype('C:/Windows/Fonts/NotoSansKR-VF.ttf', 42)
FONT.set_variation_by_axes([600])
BASE_Y, PITCH = 1027, 55


def render_sub(lines):
    layer = Image.new('L', (W, H), 0)
    d = ImageDraw.Draw(layer)
    for i, t in enumerate(lines):
        y = BASE_Y - PITCH * (len(lines) - 1 - i)
        d.text((W // 2, y), t, font=FONT, fill=255, anchor='ms')
    a = np.asarray(layer, np.float32) / 255
    sh = np.asarray(layer.filter(ImageFilter.GaussianBlur(5)), np.float32) / 255
    return a, np.clip(sh * 1.4, 0, 1)


SUB_IMG = [render_sub(l) for (_, _, l) in SUBS]
TEXT_RGB = np.array([246, 246, 246], np.float32)


def draw_subs(img, t):
    out = img.astype(np.float32)
    for (s, e, _), (a, sh) in zip(SUBS, SUB_IMG):
        if not (s <= t <= e + 0.2): continue
        al = min(1.0, (t - s) / 0.17, max(0.0, (e - t) / 0.17) if e < 90 else 1.0)
        if al <= 0: continue
        y0 = BAND_Y0 - 40
        o = out[y0:]
        o *= (1 - 0.55 * al * sh[y0:, :, None])
        o[:] = o * (1 - al * a[y0:, :, None]) + TEXT_RGB * al * a[y0:, :, None]
    return out


def frame(i):
    acc = np.zeros((H, W, 3), np.float32)
    for (src, n, w) in timeline[i]:
        acc += erase(readers[src].get(n), src, n).astype(np.float32) * w
    out = draw_subs(acc, i / FPS)
    if i >= N - FADE_OUT:
        out *= (N - 1 - i) / FADE_OUT
    return np.clip(out + 0.5, 0, 255).astype(np.uint8)


if PREVIEW:
    for s in PREVIEW:
        i = int(s)
        Image.fromarray(frame(i)).save(OUT.replace('.mp4', f'_{i:04d}.png'))
    sys.exit()

enc = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS),
                        '-i', '-', '-c:v', 'libx264', '-preset', 'slow', '-crf', '18', '-pix_fmt', 'yuv420p',
                        '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709',
                        '-movflags', '+faststart', '-f', 'mp4', OUT + '.part'], stdin=subprocess.PIPE)
for i in range(N):
    enc.stdin.write(frame(i).tobytes())
    if i % 150 == 0: print('frame', i, file=sys.stderr, flush=True)
enc.stdin.close(); enc.wait()
import os
assert enc.returncode == 0, 'encode failed'
os.replace(OUT + '.part', OUT)
print('done', OUT, file=sys.stderr)
