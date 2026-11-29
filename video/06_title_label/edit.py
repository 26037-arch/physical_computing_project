"""cube_robot_v5h_final_combined.mp4 수정:
 - 0..132 프레임: 제목 영역을 'CFOP 큐브 풀이 로봇' 으로 다시 그린 3D 페이지 화면으로 교체 (원래 어둡게 사라지는 가중치 유지)
 - 모든 프레임: 왼쪽 위 'V5H / xx' 구간 표시를 지우고 'xx ...' 를 32px(기존 22px) 로 다시 그림
   3D 구간은 페이지가 그린 표시(해독 효과·투명도 포함), 2D 구간은 원래 표시의 밝기로 투명도를 맞춘다."""
import subprocess, sys, os, numpy as np
from PIL import Image
SP, SRC, OUT = sys.argv[1], sys.argv[2], sys.argv[3]
PREVIEW = [int(x) for x in sys.argv[4:]]
W, H, FPS, N = 1920, 1080, 30, 1785

def box(a, r):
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
            if dy * dy + dx * dx <= r * r: out |= np.roll(np.roll(m, dy, 0), dx, 1)
    return out

def load(p): return np.asarray(Image.open(p).convert('RGB'), np.float32)

# ---- 원래 구간 표시 지우기: 상자 전체를 주변 배경으로 부드럽게 메운다 (흐린 잔상·번짐 없이)
LX0, LX1, LY0, LY1 = 56, 300, 40, 80
_P = 28
_m = np.zeros((LY1 - LY0 + 2 * _P, LX1 - LX0 + 2 * _P), bool); _m[_P:-_P, _P:-_P] = True
_known = (~_m).astype(np.float32)
_soft = np.clip(box(box(_m.astype(np.float32), 2), 2) * 1.0, 0, 1)
_soft = np.maximum(_soft, _m)[:, :, None]
_kb = {r: box(_known, r) for r in (6, 12, 24)}
def erase_label(img):
    X0, X1, Y0, Y1 = LX0 - _P, LX1 + _P, LY0 - _P, LY1 + _P
    reg = img[Y0:Y1, X0:X1]
    fill = np.zeros_like(reg); left = _m.copy()
    for r in (6, 12, 24):
        kb = _kb[r]
        ok = left & (kb > 0.02)
        for c in range(3):
            v = box(reg[:, :, c] * _known, r) / np.maximum(kb, 1e-3)
            fill[:, :, c] = np.where(ok, v, fill[:, :, c])
        left &= ~ok
    # 경계를 지나 이어지는 평균(가장 큰 반경)으로 한 번 더 고르게
    sm = np.stack([box(fill[:, :, c] * _m + reg[:, :, c] * ~_m, 4) for c in range(3)], 2)
    img[Y0:Y1, X0:X1] = reg * (1 - _soft) + sm * _soft

# ---- 새 구간 표시
SW, SH = 640, 130
def add_label(img, spr, alpha):
    if alpha <= 0.002 or spr.max() < 2: return
    a = np.clip(spr.max(2) / 163.0, 0, 1)[:, :, None]
    o = img[:SH, :SW]
    img[:SH, :SW] = o * (1 - alpha * a) + alpha * spr

# 2D 구간 투명도 (원래 표시 밝기 / 평소 밝기)
strip = np.fromfile(SP + '/strip.raw', np.uint8).reshape(-1, 70, 400, 3).astype(np.float32).mean(3)
bgs = np.median(strip.reshape(N, -1), 1)
sig = np.clip(strip - bgs[:, None, None] - 12, 0, None).sum((1, 2))
def a2d(i): return float(np.clip(sig[i] / (0.95 * 66400), 0, 1))
T_CFOP, T_IDA = load(SP + '/lab/t_cfop.png'), load(SP + '/lab/t_ida.png')

def dip(n): return ((132 - n) / 14) ** 1.3 if 118 <= n <= 132 else 1.0

# 제목 영역 붙이기 마스크
TX0, TX1, TY0, TY1 = 40, 1190, 280, 520

def process(i, img):
    img = img.astype(np.float32)
    if i <= 132:
        d = (load(f"{SP}/full/f{i:04d}.png") - load(f"{SP}/full_old/f{i:04d}.png"))[TY0:TY1, TX0:TX1] * dip(i)
        img[TY0:TY1, TX0:TX1] = np.clip(img[TY0:TY1, TX0:TX1] + d, 0, 255)
    erase_label(img)
    if i <= 132:
        add_label(img, load(f'{SP}/lab/l{i:04d}.png'), dip(i))
    elif i <= 1062:
        add_label(img, T_CFOP if i <= 403 else T_IDA, a2d(i))
    else:
        add_label(img, load(f'{SP}/lab/l{i:04d}.png'), 1.0)
    return np.clip(img + 0.5, 0, 255).astype(np.uint8)

dec = subprocess.Popen(['ffmpeg', '-v', 'error', '-i', SRC, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], stdout=subprocess.PIPE, bufsize=W * H * 3 * 4)
enc = None
if not PREVIEW:
    enc = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS),
                            '-i', '-', '-c:v', 'libx264', '-preset', 'slow', '-crf', '18', '-pix_fmt', 'yuv420p',
                            '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709',
                            '-movflags', '+faststart', '-f', 'mp4', OUT + '.part'], stdin=subprocess.PIPE)
for i in range(N):
    b = dec.stdout.read(W * H * 3)
    if len(b) < W * H * 3: raise EOFError(i)
    if PREVIEW:
        if i in PREVIEW: Image.fromarray(process(i, np.frombuffer(b, np.uint8).reshape(H, W, 3))).save(f'{SP}/pv_{i:04d}.png')
        if i >= max(PREVIEW): break
        continue
    enc.stdin.write(process(i, np.frombuffer(b, np.uint8).reshape(H, W, 3)).tobytes())
    if i % 150 == 0: print('frame', i, file=sys.stderr, flush=True)
dec.kill()
if enc:
    enc.stdin.close(); enc.wait(); assert enc.returncode == 0
    os.replace(OUT + '.part', OUT); print('done', OUT, file=sys.stderr)
